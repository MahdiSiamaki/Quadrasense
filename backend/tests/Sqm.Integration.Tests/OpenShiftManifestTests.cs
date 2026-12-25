using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using YamlDotNet.Core;
using YamlDotNet.Core.Events;
using YamlDotNet.Serialization;

namespace Sqm.Integration.Tests;

/// <summary>
/// The OpenShift manifests (deploy/openshift, ADR-042) against MCI's red lines, and against the compose stack they
/// are made from.
/// </summary>
/// <remarks>
/// Needs no cluster and no database: it reads the files. What it holds is what nobody would see in a review of one
/// changed line - a container without a limit, a connection opened at one end only, a setting or a grants file that
/// reached the department's server and never the cluster.
/// </remarks>
public sealed class OpenShiftManifestTests
{
    private static readonly string Root = RepositoryRoot();
    private static readonly string Manifests = Path.Combine(Root, "deploy", "openshift");
    private static readonly List<Yaml> Objects = [.. Directory
        .EnumerateFiles(Path.Combine(Manifests, "base"), "*.yaml").Order(StringComparer.Ordinal)
        .Where(f => Path.GetFileName(f) != "kustomization.yaml").SelectMany(Read)];

    private static readonly Yaml Compose =
        Read(Path.Combine(Root, "deploy", "compose", "compose.yaml")).Single();

    /// <summary>Every pod the manifests describe, by the name its containers and policies go by.</summary>
    private static readonly List<(string Name, string Kind, Yaml Pod)> Pods = [.. Objects
        .Select(o => (Kind: o["kind"].Text!, Template: o["kind"].Text switch
        {
            "Deployment" or "StatefulSet" or "Job" => o["spec"]["template"],
            "CronJob" => o["spec"]["jobTemplate"]["spec"]["template"],
            _ => null,
        }))
        .Where(o => o.Template is not null)
        .Select(o => (o.Template!["metadata"]["labels"]["app.kubernetes.io/name"].Text!, o.Kind, o.Template!["spec"]))];

    private static IEnumerable<(string Pod, string Kind, Yaml Container)> Containers =>
        Pods.SelectMany(p => p.Pod["containers"].Items.Select(c => (p.Name, p.Kind, c)));

    [Fact]
    public void Every_part_of_the_system_is_there()
    {
        Assert.Equal(["api", "backup", "clickhouse", "grants", "maintenance", "migrate", "postgres", "web", "worker"],
            Pods.Select(p => p.Name).Order(StringComparer.Ordinal));

        // The policies go by the pods' name and the runbooks by the object's: `cronjob/maintenance`.
        Assert.All(Pods, pod => Assert.True(
            Objects.Any(o => o["kind"].Text == pod.Kind && o["metadata"]["name"].Text == pod.Name), $"{pod.Name}: its {pod.Kind}'s name"));

        // Kustomize makes what its list names, and says nothing of a file beside it.
        Assert.Equal(
            Directory.EnumerateFiles(Path.Combine(Manifests, "base"), "*.yaml").Select(f => Path.GetFileName(f))
                .Where(f => f != "kustomization.yaml").Order(StringComparer.Ordinal),
            Read(Path.Combine(Manifests, "base", "kustomization.yaml")).Single()["resources"].Items.Select(r => r.Text!)
                .Where(r => !r.StartsWith("..", StringComparison.Ordinal)).Order(StringComparer.Ordinal));
    }

    [Fact]
    public void No_pod_asks_for_more_than_the_restricted_profile_gives()
    {
        foreach (var (name, _, pod) in Pods)
        {
            Assert.True(pod["serviceAccountName"].Text == "quadrasense", $"{name}: its service account");
            Assert.True(pod["automountServiceAccountToken"].Text == "false", $"{name}: it carries a cluster token");
            Assert.True(pod["securityContext"]["runAsNonRoot"].Text == "true", $"{name}: runAsNonRoot");
            Assert.True(pod["securityContext"]["seccompProfile"]["type"].Text == "RuntimeDefault", $"{name}: seccomp");

            // The namespace gives the user and the group; a number of ours would be refused.
            foreach (var asked in new[] { "runAsUser", "runAsGroup", "fsGroup", "supplementalGroups" })
            {
                Assert.True(pod["securityContext"][asked].IsMissing, $"{name}: asks for a {asked}");
            }

            foreach (var asked in new[] { "hostNetwork", "hostPID", "hostIPC", "initContainers" })
            {
                Assert.True(pod[asked].IsMissing, $"{name}: {asked}");
            }

            foreach (var volume in pod["volumes"].Items)
            {
                Assert.True(volume["hostPath"].IsMissing, $"{name}: a directory of the node");

                if (!volume["emptyDir"].IsMissing)
                {
                    Assert.True(volume["emptyDir"]["medium"].Text == "Memory" && !volume["emptyDir"]["sizeLimit"].IsMissing,
                        $"{name}: {volume["name"].Text} has no bound");
                }
            }
        }

        foreach (var (name, _, container) in Containers)
        {
            var security = container["securityContext"];
            Assert.True(security["allowPrivilegeEscalation"].Text == "false", $"{name}: privilege escalation");
            Assert.True(security["readOnlyRootFilesystem"].Text == "true", $"{name}: a writable root filesystem");
            Assert.Equal(["ALL"], security["capabilities"]["drop"].Items.Select(c => c.Text));
            Assert.True(security["privileged"].IsMissing && security["runAsUser"].IsMissing
                && security["capabilities"]["add"].IsMissing, $"{name}: asks for more");
            Assert.All(container["ports"].Items, port => Assert.True(int.Parse(
                port["containerPort"].Text!, System.Globalization.CultureInfo.InvariantCulture) >= 1024, $"{name}: a port below 1024"));
        }
    }

    [Fact]
    public void Every_container_has_limits_and_no_image_moves()
    {
        foreach (var (name, _, container) in Containers)
        {
            foreach (var bound in new[] { "requests", "limits" })
            {
                foreach (var resource in new[] { "cpu", "memory", "ephemeral-storage" })
                {
                    Assert.False(container["resources"][bound][resource].IsMissing, $"{name}: no {bound} for {resource}");
                }
            }

            // At most 1 GB of the node's disk for a container; more is a volume (MCI's guide, version 1.8).
            var disk = container["resources"]["limits"]["ephemeral-storage"].Text!;
            Assert.True(disk == "1Gi" || disk.EndsWith("Mi", StringComparison.Ordinal), $"{name}: {disk} of the node's disk");

            Assert.Matches(@"^[a-z./-]+:(?!latest)[\w.-]+$", container["image"].Text!);
        }
    }

    [Fact]
    public void Every_pod_can_fetch_its_images_from_a_registry_that_asks_who_it_is()
    {
        // The databases' too: their images come from Docker Hub until a site names another place for them.
        Assert.All(Pods, pod => Assert.Contains(pod.Pod["imagePullSecrets"].Items, s => s["name"].Text == "quadrasense-registry"));
    }

    [Fact]
    public void What_runs_once_waits_for_the_database_to_answer()
    {
        // A pod's network rules arrive a moment after the pod, and these have one connection to lose: on the first
        // trial every one of them failed, each night's backup among them. The migrator waits by itself (FirstAnswer).
        var grants = Containers.Single(c => c.Pod == "grants").Container;
        Assert.Contains("until pg_isready", grants["args"].Items.Single().Text, StringComparison.Ordinal);

        var backup = Containers.Single(c => c.Pod == "backup").Container;
        Assert.Equal(["bash", "/backup-scripts/backup.sh", "once"], backup["command"].Items.Select(i => i.Text));
        Assert.Matches(@"once\)\s+wait_for_server\s+backup_once",
            File.ReadAllText(Path.Combine(Root, "deploy", "compose", "backup", "backup.sh")));
    }

    [Fact]
    public void ArgoCD_does_not_wait_for_anything_from_outside_before_it_makes_the_system()
    {
        static int Wave(Yaml o) =>
            int.Parse(o["metadata"]["annotations"]["argocd.argoproj.io/sync-wave"].Text ?? "0", CultureInfo.InvariantCulture);

        var last = Objects.Max(Wave);

        // It goes on to the next wave only once everything in this one is healthy. An address is given by ticket, and
        // a Service without one is not healthy: among the other Services it kept the databases from ever being made.
        var doors = Objects.Where(o => o["spec"]["type"].Text == "LoadBalancer").ToList();
        Assert.NotEmpty(doors);
        Assert.All(doors, o => Assert.Equal(last, Wave(o)));

        // The same for a claim whose storage is given only when a pod asks for it.
        foreach (var claim in Objects.Where(o => o["kind"].Text == "PersistentVolumeClaim" && Wave(o) != last))
        {
            var name = claim["metadata"]["name"].Text;
            Assert.True(Objects.Any(o => Wave(o) == Wave(claim) && o["spec"]["template"]["spec"]["volumes"].Items
                .Any(v => v["persistentVolumeClaim"]["claimName"].Text == name)), $"{name}: nothing of its wave mounts it");
        }

        // An environment adds an annotation. Put in the place of them all, it takes the wave away.
        foreach (var file in Directory.EnumerateFiles(Manifests, "kustomization.yaml", SearchOption.AllDirectories))
        {
            Assert.DoesNotMatch(@"path: /metadata/annotations\s*[,}\r\n]", File.ReadAllText(file));
        }
    }

    [Fact]
    public void ClickHouse_offers_other_pods_nothing_in_clear()
    {
        var settings = XDocument.Load(Path.Combine(Manifests, "base", "clickhouse", "tls.xml")).Root!;

        Assert.All(["http_port", "tcp_port"], port => Assert.Equal("remove", settings.Element(port)?.Attribute("remove")?.Value));
        Assert.All(settings.Element("protocols")!.Elements(), p => Assert.Equal("127.0.0.1", p.Element("host")?.Value));
    }

    [Fact]
    public void What_stays_up_is_probed()
    {
        foreach (var (name, kind, container) in Containers.Where(c => c.Kind is "Deployment" or "StatefulSet"))
        {
            Assert.False(container["startupProbe"].IsMissing, $"{name}: no startup probe");
            Assert.False(container["livenessProbe"].IsMissing, $"{name}: no liveness probe");

            // Only what a Service sends requests to needs to say when it is ready for them.
            if (Objects.Any(o => o["kind"].Text == "Service" && o["metadata"]["name"].Text == name))
            {
                Assert.False(container["readinessProbe"].IsMissing, $"{name}: no readiness probe, {kind}");
            }
        }
    }

    [Fact]
    public void Nothing_in_the_repository_is_a_secret_a_cluster_right_or_a_node_port()
    {
        var all = Directory.EnumerateFiles(Manifests, "*.yaml", SearchOption.AllDirectories).SelectMany(Read).ToList();
        string[] refused = ["Secret", "Role", "RoleBinding", "ClusterRole", "ClusterRoleBinding", "SecurityContextConstraints"];

        Assert.All(all, o => Assert.DoesNotContain(o["kind"].Text, refused));
        Assert.All(all.Where(o => o["kind"].Text == "Service"), o => Assert.NotEqual("NodePort", o["spec"]["type"].Text));
        Assert.All(all.Where(o => o["kind"].Text is "Kustomization" or "Component"),
            o => Assert.True(o["secretGenerator"].IsMissing, "a secret made from a file of the repository"));
    }

    /// <summary>The traffic-flow table of docs/operations/deployment/03-mci-openshift.md, section 2.</summary>
    private static readonly string[] Connections =
    [
        "api>clickhouse:8443", "api>postgres:5432", "api>web:8443",
        "backup>postgres:5432", "grants>postgres:5432", "maintenance>postgres:5432",
        "migrate>clickhouse:8443", "migrate>postgres:5432",
        "web>api:8443",
        "worker>clickhouse:8443", "worker>postgres:5432",
    ];

    [Fact]
    public void A_connection_is_open_only_where_the_table_says_and_at_both_ends()
    {
        var policies = Objects.Where(o => o["kind"].Text == "NetworkPolicy").Select(o => o["spec"]).ToList();

        // Everything is refused first, in both directions.
        Assert.Contains(policies, p => p["podSelector"].IsEmpty && p["ingress"].IsMissing && p["egress"].IsMissing
            && p["policyTypes"].Items.Select(t => t.Text).SequenceEqual(["Ingress", "Egress"]));

        var out_ = new SortedSet<string>(StringComparer.Ordinal);
        var in_ = new SortedSet<string>(StringComparer.Ordinal);

        foreach (var policy in policies)
        {
            foreach (var self in Selected(policy["podSelector"]))
            {
                foreach (var rule in policy["egress"].Items)
                {
                    foreach (var other in rule["to"].Items.Where(t => t["namespaceSelector"].IsMissing).SelectMany(t => Selected(t["podSelector"])))
                    {
                        out_.UnionWith(rule["ports"].Items.Select(port => $"{self}>{other}:{port["port"].Text}"));
                    }
                }

                foreach (var rule in policy["ingress"].Items)
                {
                    // The one door: anybody may knock at the web server, and at nothing else.
                    if (rule["from"].IsMissing)
                    {
                        Assert.Equal("web", self);
                        Assert.Equal(["8443", "8080"], rule["ports"].Items.Select(port => port["port"].Text!));
                        continue;
                    }

                    foreach (var other in rule["from"].Items.SelectMany(f => Selected(f["podSelector"])))
                    {
                        in_.UnionWith(rule["ports"].Items.Select(port => $"{other}>{self}:{port["port"].Text}"));
                    }
                }
            }
        }

        // The web server lets anybody in, the API's certificate check among them.
        Assert.Equal(Connections, out_);
        Assert.Equal(Connections.Where(c => !c.Contains(">web:", StringComparison.Ordinal)), in_);
    }

    [Fact]
    public void The_stores_and_their_files_are_the_compose_stacks()
    {
        foreach (var store in new[] { "clickhouse", "postgres" })
        {
            // ${CLICKHOUSE_IMAGE:-clickhouse/clickhouse-server:...}: the default is the version we run.
            var composed = Regex.Match(Compose["services"][store]["image"].Text!, @":-([^}]+)\}").Groups[1].Value;
            Assert.Equal(composed, Containers.Single(c => c.Pod == store).Container["image"].Text);
        }

        Assert.All(Containers.Where(c => c.Container["image"].Text!.StartsWith("postgres:", StringComparison.Ordinal)),
            c => Assert.Equal(Containers.Single(x => x.Pod == "postgres").Container["image"].Text, c.Container["image"].Text));

        var composeFiles = Compose["services"]["clickhouse"]["volumes"].Items.Select(v => v.Text!.Split(':'))
            .Where(v => v[0].StartsWith("./", StringComparison.Ordinal)).Select(v => $"{Path.GetFileName(v[0])}>{v[1]}")
            .Order(StringComparer.Ordinal);
        var here = Containers.Single(c => c.Pod == "clickhouse").Container["volumeMounts"].Items
            .Where(m => m["name"].Text == "config").Select(m => $"{m["subPath"].Text}>{m["mountPath"].Text}")
            .Order(StringComparer.Ordinal);
        Assert.Equal(composeFiles, here);
    }

    [Theory]
    [InlineData("api")]
    [InlineData("worker")]
    [InlineData("backup")]
    [InlineData("migrate")]
    [InlineData("grants")]
    [InlineData("clickhouse")]
    [InlineData("postgres")]
    public void Every_setting_of_the_compose_stack_is_set_here_too(string service)
    {
        // What reaches the API another way, or is not needed, and why.
        string[] elsewhere =
        [
            "Api__CorsOrigins", "Auth__Delivery__", "Audit__Syslog__", // the site's: ConfigMap and Secret api-settings
            "SQM_BACKUP_AT", // the CronJob's schedule
            "SQM_TWO_STEP_KEY", // the migrations do not read it; the maintenance pod has it
        ];

        var composed = Compose["services"][service]["environment"].Keys
            .Where(k => !elsewhere.Any(e => k.StartsWith(e, StringComparison.Ordinal)));
        var here = Containers.Single(c => c.Pod == service).Container["env"].Items.Select(e => e["name"].Text!).ToHashSet(StringComparer.Ordinal);

        Assert.All(composed, setting => Assert.True(here.Contains(setting), $"{service}: {setting} is set in compose and not on OpenShift"));
    }

    [Theory]
    [InlineData("db/operational/grants", "*.sql")]
    [InlineData("deploy/compose/clickhouse", "*.xml")]
    [InlineData("deploy/compose/backup", "*re*.sh")] // restore.sh; backup.sh is asked for below
    public void A_folder_made_into_a_config_map_is_named_in_full(string folder, string files)
    {
        var path = Path.Combine([Root, .. folder.Split('/')]);
        var named = Read(Path.Combine(path, "kustomization.yaml")).Single()["configMapGenerator"].Items
            .SelectMany(g => g["files"].Items).Select(f => f.Text!.Split('=')[^1]).ToHashSet(StringComparer.Ordinal);

        Assert.All(Directory.EnumerateFiles(path, files).Select(f => Path.GetFileName(f)),
            file => Assert.True(named.Contains(file), $"{folder}/{file} is not in its kustomization.yaml"));
        Assert.All(named, file => Assert.True(File.Exists(Path.Combine(path, file)), $"{folder}/{file} does not exist"));
        Assert.True(folder != "deploy/compose/backup" || named.Contains("backup.sh"));
    }

    [Fact]
    public void Each_environment_names_its_own_namespace_everywhere()
    {
        foreach (var overlay in Directory.EnumerateDirectories(Path.Combine(Manifests, "overlays")))
        {
            var file = Read(Path.Combine(overlay, "kustomization.yaml")).Single();
            var expected = "quadrasense-" + Path.GetFileName(overlay);

            Assert.Equal(expected, file["namespace"].Text);
            // nginx checks the API's certificate for this name: another environment's would refuse every request.
            Assert.Contains($"namespace.inc=set $sqm_api_name api.{expected}.svc;", file["configMapGenerator"].Items
                .Single(g => g["name"].Text == "web-namespace")["literals"].Items.Select(l => l.Text));
        }

        // The site too, or its settings are made in no namespace and the API starts without them.
        var site = Read(Path.Combine(Manifests, "site.example", "kustomization.yaml")).Single();
        var overlayOfSite = Path.GetFileName(site["resources"].Items.First().Text!);
        Assert.Equal("quadrasense-" + overlayOfSite, site["namespace"].Text);
    }

    [Fact]
    public void The_cluster_watches_by_the_same_rules_as_any_other_prometheus()
    {
        var here = Read(Path.Combine(Manifests, "components", "monitoring", "rules.yaml"))
            .SelectMany(o => o["spec"]["groups"].Items).Select(g => g.ToString()).Order(StringComparer.Ordinal);
        var there = Directory.EnumerateFiles(Path.Combine(Root, "deploy", "monitoring"), "*.yml").SelectMany(Read)
            .SelectMany(o => o["groups"].Items).Select(g => g.ToString()).Order(StringComparer.Ordinal);

        // Different? Run: python tools/openshift_rules.py
        Assert.Equal(there, here);
    }

    [Fact]
    public void Both_pipelines_build_and_test_with_the_same_versions()
    {
        var department = Read(Path.Combine(Root, ".gitlab-ci.yml")).Single()["variables"];
        var pipeline = Read(Path.Combine(Manifests, "gitlab-ci.yml")).Single();
        var server = File.ReadAllText(Path.Combine(Root, "deploy", "images", "backend", "Dockerfile"));
        var web = File.ReadAllText(Path.Combine(Root, "deploy", "images", "web", "Dockerfile"));

        foreach (var name in new[] { "DOTNET_SDK_VERSION", "KANIKO_IMAGE", "IMAGE_PREFIX" })
        {
            Assert.Equal(department[name].Text, pipeline["variables"][name].Text);
        }

        Assert.Contains($"\"version\": \"{department["DOTNET_SDK_VERSION"].Text}\"",
            File.ReadAllText(Path.Combine(Root, "global.json")), StringComparison.Ordinal);
        Assert.Contains($"/sdk:{department["DOTNET_SDK_VERSION"].Text}}} AS build", server, StringComparison.Ordinal);
        Assert.Contains($"/aspnet:{department["ASPNET_VERSION"].Text}}} AS runtime", server, StringComparison.Ordinal);

        // The interface is tested on the Node its image is built with.
        Assert.Contains($":-{pipeline["test:frontend"]["image"].Text}}} AS build", web, StringComparison.Ordinal);
    }

    [Fact]
    public void Every_job_of_the_pipeline_has_a_stage_and_commands_that_are_text()
    {
        var pipeline = Read(Path.Combine(Manifests, "gitlab-ci.yml")).Single();
        var stages = pipeline["stages"].Items.Select(s => s.Text).ToList();
        var jobs = pipeline.Keys.Where(k => !pipeline[k]["script"].IsMissing).ToList();

        Assert.Equal(stages, jobs.Select(j => pipeline[j]["stage"].Text).Distinct());

        // A colon and a space in a line of commands make it a map, and GitLab refuses the whole file.
        Assert.All(jobs, job => Assert.All(pipeline[job]["script"].Items, line => Assert.True(line.Text is not null, $"{job}: {line}")));
    }

    [Fact]
    public void The_commands_of_the_runbooks_reach_the_program()
    {
        // The way back in, and the way to a restore: `docker compose run --rm migrate dotnet Sqm.Migrator.dll ...`. An
        // entrypoint, the image's or one of the compose file, swallows everything after its own words.
        Assert.Contains("docker compose run --rm migrate dotnet Sqm.Migrator.dll --reset-password",
            File.ReadAllText(Path.Combine(Root, "docs", "operations", "deployment", "02-department-vm.md")), StringComparison.Ordinal);

        var entrypoint = Compose["services"]["migrate"]["entrypoint"];
        Assert.False(entrypoint.IsMissing);
        Assert.Empty(entrypoint.Items);
    }

    private static IEnumerable<string> Selected(Yaml selector)
    {
        if (selector["matchLabels"]["app.kubernetes.io/name"].Text is { } one)
        {
            return [one];
        }

        return selector["matchExpressions"].Items
            .Where(e => e["key"].Text == "app.kubernetes.io/name" && e["operator"].Text == "In")
            .SelectMany(e => e["values"].Items).Select(v => v.Text!);
    }

    private static IEnumerable<Yaml> Read(string file)
    {
        using var reader = File.OpenText(file);
        var parser = new MergingParser(new Parser(reader));
        var deserializer = new DeserializerBuilder().Build();
        var documents = new List<Yaml>();
        parser.Consume<StreamStart>();

        while (parser.Accept<DocumentStart>(out _))
        {
            documents.Add(new Yaml(deserializer.Deserialize<object>(parser)));
        }

        return documents;
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);

        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "global.json")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName
            ?? throw new InvalidOperationException("No global.json above " + AppContext.BaseDirectory);
    }

    /// <summary>A value in a YAML document. What is not there is missing, not an exception.</summary>
    private sealed class Yaml(object? value)
    {
        public Yaml this[string key] =>
            new(value is IDictionary<object, object> map && map.TryGetValue(key, out var found) ? found : null);

        public string? Text => value as string;

        public bool IsMissing => value is null;

        public bool IsEmpty => value is IDictionary<object, object> { Count: 0 };

        public IEnumerable<Yaml> Items => value is IList<object> list ? list.Select(v => new Yaml(v)) : [];

        public IEnumerable<string> Keys => value is IDictionary<object, object> map ? map.Keys.Cast<string>() : [];

        /// <summary>One line with its keys in order: two documents that say the same read the same.</summary>
        public override string ToString() => value switch
        {
            IDictionary<object, object> map => "{" + string.Join(", ", map
                .OrderBy(e => (string)e.Key, StringComparer.Ordinal).Select(e => $"{e.Key}: {new Yaml(e.Value)}")) + "}",
            IList<object> list => "[" + string.Join(", ", list.Select(v => new Yaml(v).ToString())) + "]",
            _ => value?.ToString()?.Trim() ?? "null",
        };
    }
}
