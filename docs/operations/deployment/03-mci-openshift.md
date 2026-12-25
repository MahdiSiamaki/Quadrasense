# Stage 2 - Quadrasense on MCI's OpenShift

**Status:** the manifests and the pipeline are written (`deploy/openshift/`, ADR-042) and were run on a small
Kubernetes that enforces the same rules, 2026-12-25. **Nothing has run on MCI's platform yet.** The project's
clusters, registries and GitLab were delivered on 2026-10-31 and the first addresses since (section 1a); what is
still to be asked for is section 7.

Every statement about the platform comes from MCI's *Comprehensive guide to interacting with the DevOps
infrastructure (Kubernetes / OpenShift)*, **version 1.8** (1.5 until December 2026), which the product owner holds.
This repository is public and the guide is MCI's internal document, so its addresses, hostnames, contacts and ticket
paths are deliberately not copied here.

**Read with:** `deploy/openshift/README.md` (how to deploy, step by step), `04-security-red-lines.md` and
`07-isms-checklist.md` (what the security office asks for), `01-container-images.md` (the images), ADR-007, ADR-042.

---

## 1. How MCI's platform works, as far as it shapes Quadrasense

| Area | What the guide says | What it means for us |
|---|---|---|
| Access | Everything (console, API, Git, registry, GitOps) is reached only from the team's own terminal server, through PAM, with an account in MCI's service domain. OpenShift CLI tokens expire after 24 hours | Every person who deploys needs a domain account and PAM access - a ticket each. Nothing is deployed from a laptop |
| Tickets | **One for each action and each namespace** (1.8). The words OpenShift and DevOps are not to be used as a service's name in a network request | Section 7 lists them one by one |
| Environments | dev, uat and prd are separate clusters; production can run in two independent sites on request | Three namespaces, requested separately. The second site is ours to operate (section 5) |
| Resources | Requested by an SDM ticket; delivered as a namespace and a delivery e-mail that is *the* reference for every address and credential | Kept in `.private/`, with what came later |
| Responsibility | The platform runs the cluster. **High availability inside the namespace, every StatefulSet (replication, consistency), backups and the second site are the project's.** So are probes, requests and limits, disruption budgets and spreading over nodes | Section 5 is our work, not a service we request; the rest is in the manifests |
| Security | Non-root is mandatory: a container that runs as root (UID 0) fails to deploy, on every cluster. UAT is where the security office approves the application and its images. The DevOps team hardens the *shared* clusters; on any other cluster it is the project's (1.8) | Done in the images and held by a test. Whether production's clusters are shared ones is a question for the DevOps team |
| The node's disk | **At most 1 GB of ephemeral storage for a container; more needs a volume** (1.8) | Every container has a limit of 1 GiB or less. Nothing in Quadrasense writes to the node's disk: scratch space is memory, data is a volume |
| Source and CI | A group in MCI's GitLab per project; a dedicated, tagged GitLab Runner per group; images pushed to the project's hosted Nexus repository. Two routes: the whole pipeline in MCI's GitLab (recommended), or one that pulls finished images from an outside registry and pushes them inside | Section 3 |
| Registry | A Nexus per site. The hosted repository is for the project's own images only - never a cache of public ones, no raw files. Clusters and runners pull public base images directly; a new external address is a firewall request | The Dockerfiles' base images (MCR, Docker Hub) may each need that request |
| Deployment | ArgoCD (GitOps): sign in through OpenShift, add the repository under Settings, choose the one project named after the team, the cluster and the path; syncing by itself is possible (1.8) | One application for each environment, reading the deployment repository (section 3) |
| Storage | Central Ceph, three classes: **block** (RWO; the default; for databases), **file** (CephFS, RWX; for volumes several pods share), **object** (S3 buckets, by a ticket of their own; for archives, files, backups). Very large or archival volumes can come from the storage team outside the cluster | Section 4 |
| Ingress | No NodePort. A Service of type LoadBalancer with an IP the platform assigns by ticket | The web front door is one such Service. No OpenShift Route is used for it |
| TLS | A service may end TLS itself (1.8): the certificate and key in a **Secret** of the namespace, mounted into an nginx that takes 443 on the ingress IP. Asking for the certificate, keeping the key and renewing it in time are the project's | Exactly what `web` does. The end of the certificate is watched (ADR-042) |
| Egress | A label on the pods, an IP mapped to it by ticket, then firewall requests from that IP. One label and one IP per service | Only when something calls out |
| Monitoring | No Prometheus per project. The platform collects every namespace's metrics; a per-project token reads them through Thanos (GET, with the token as a bearer); Grafana is available as an operator for the project's own dashboards. Alerting is the project's | Section 6 |
| Logging | Forwarding to central Elasticsearch/ELK or Kafka by ticket, or an ECK stack in the namespace through its operator | Section 6 |
| Operators and Helm | **No cluster-scope permissions for projects.** Operators are installed by DevOps after review (Redis, Elastic, Kafka/Strimzi, Grafana are offered); **PostgreSQL and MongoDB operators are not installed - the project runs those databases itself.** A Helm chart that needs ClusterRoles must be stripped to namespace Roles and applied through ArgoCD | Plain manifests, namespace-scoped. ClickHouse and PostgreSQL as StatefulSets we maintain |

## 1a. What MCI delivered

The delivery e-mail (2026-10-31), the register of tickets (to 2026-12-08) and a later e-mail are kept outside this
public repository, in `.private/` on the owner's machine. The placeholders here stand for their values.

| Placeholder | What | Namespaces |
|---|---|---|
| `<ocp-nonprod>` | Development and test, at the first site | `quadrasense-dev`, `quadrasense-uat` |
| `<ocp-main>` | Production, at the second site. **Moved to another cluster of that site in December 2026** | `quadrasense-prd` |
| `<ocp-dr>` | Disaster recovery, at the first site, on a cluster of its own | `quadrasense-prd` |
| `<nexus-nonprod>`, `<nexus-main>` | A Nexus at each site, for these clusters only, with a push port of its own and names reached through hosts entries | |
| `<ocp-gitlab>` | A GitLab for these clusters only, with the project's group | |

Sign-in to the consoles and that GitLab is a personal account in MCI's service domain with a one-time password. Each
Nexus has a password of its own. **Neither is written down in any document**, public or private.

None of the department's infrastructure carries over: its GitLab, Nexus and runners (`05-…`) stop at the VM. Each `oc`
binary comes from its own cluster.

| | dev | uat | prd, main | prd, recovery |
|---|---|---|---|---|
| Namespace | yes | yes | yes, on the new cluster | yes |
| Asked for: processors, memory | 16, 32 GB | 32, 64 GB | 64, 128 GB | not named |
| Asked for: block, file, object storage | 500, 250, 250 GB | 1,000, 500, 750 GB | 3,000, 1,000, 2,000 GB | not named |
| Ingress address | given | given | **to ask for** | **to ask for** |
| Egress address | given | given | given for the old cluster: **ask again** | **to ask for** |
| ArgoCD | yes | yes | **to ask for** on the new cluster | yes |

The runner of the project's group exists, with a tag of its own. What it can do and reach is not known until a first job
has run on it (section 3, `probe`).

| What the delivery says | What it means for us |
|---|---|
| Only rootless containers | Already how the images run (ADR-007); `deploy/compose` enforces it |
| Limits and requests on every workload, with requests as low as possible | The manifests set both. A low request makes a limit a ceiling and not a promise: on a busy node a pod can get less than its limit. So nothing may treat the limit as capacity it owns |
| Production images use the `prd` tag; any other tag is deleted periodically | `promote.sh` gives each production image two tags, `prd` and `prd-<commit>`, and production names them **by digest**. **To ask MCI's DevOps team:** is `prd-<commit>` kept? If not, going back needs the image built again |
| Access may have to be asked of the network team | Section 7 |
| Sign in to the GitLab once, to create the profile | Before step 4 of section 7 |

MCI's security office wrote the same conditions into every ticket: three environments with dev and uat apart from
production, a LoadBalancer address, a named ingress and egress address for each service, an early meeting about
hardening, and the red lines read. The first is the platform's, the next two are the table above, the rest is `04-…`.

## 2. Quadrasense as OpenShift objects

`deploy/compose/compose.yaml` is the specification; each of its services is an object in `deploy/openshift/base`, with
the same image, command, settings and configuration files. `OpenShiftManifestTests` fails when a setting, a file or a
version is in one and not in the other.

| Compose | OpenShift | Replicas | Notes |
|---|---|---|---|
| `web` | Deployment + Service (LoadBalancer, 443→8443 and 80→8080) | 2 | TLS ends here, with the certificate of the Secret `web-tls`. `externalTrafficPolicy: Local` keeps the person's address, which the sign-in limits and the audit trail need |
| `api` | StatefulSet + Service (8443) | 2 | Sessions are in PostgreSQL, so any replica answers; a StatefulSet because each keeps a journal on a volume of its own (`docs/operations/monitoring.md`). Limits held in memory - sign-in attempts per address, queries per person - are per replica, so two allow twice as many: still far below what an attack needs (ADR-006) |
| `worker` | Deployment, `strategy: Recreate` | 1 | Never two: imports share ClickHouse's disk (ADR-007). A probe restarts one that hangs |
| `migrate`, `grants` | Jobs; hooks of ArgoCD's sync, in waves after the stores and before the application | - | A PreSync hook would run before the stores exist the first time |
| `clickhouse` | StatefulSet + Service (8443), block storage | 1 (section 5) | The memory limit is the one number to choose: `memory.xml` takes 80% of it |
| `postgres` | StatefulSet + Service (5432), block storage | 1 (section 5) | Encrypted connections only |
| `backup` | CronJob, 23:00 UTC, block storage | - | Encrypted always |
| `restore`, and what is done by `docker compose run` | the CronJob `maintenance`, suspended: a pattern for a pod somebody starts, uses and deletes | - | The first administrator, a way back in, a restore |
| volume `uploads` | a claim on **file** storage (RWX), for the API and the worker | - | Or object storage - section 4 |
| networks `edge`, `data` | NetworkPolicies: everything refused in both directions, then one rule for each arrow below | - | §1-4 of the red lines |
| `mem_limit`, `cpus` | requests and limits, `ephemeral-storage` among them | - | **The quota of the namespace is the platform's**: a project may read it, not write it |
| `read_only`, `cap_drop`, `user` | the same words in `securityContext`; the platform gives the UID | - | `/tmp` is memory with a bound |
| plain HTTP between the parts | **TLS between all of them**, with certificates the platform issues for each Service and renews; each caller checks whom it talks to | - | In compose they share one machine; on a cluster the traffic crosses nodes |

**What an environment adds** (`deploy/openshift/site.example`) is the registry, the ingress address, the class of shared
storage and the settings of the API that differ, by the names of `compose.yaml`:

| Setting | For |
|---|---|
| `Api__CorsOrigins` | the address people open. Always |
| `Auth__Delivery__Email__…` | mail: codes and notices |
| `Auth__Delivery__BulkSender__…` | SMS through MCI's Bulk Sender (ADR-032) |
| `Audit__Syslog__…` | the audit trail to the SOC's collector (ADR-028) |

Passwords among them go into the Secret `api-settings`, the rest into the ConfigMap of the same name.

### Traffic flow

The table the security office asks for (§2-3 of the red lines), and the source of the NetworkPolicies. Nothing else is
allowed. The one with reasons and owners, for the office's own form, is `08-…` §4.

| From | To | Port | Why |
|---|---|---|---|
| Users (internal network) | `web` | 443 → 8443 (80 → 8080 only redirects) | The application |
| Lodestone (IEH); Tessera (PDC) where registered directly | `web` | 443 → 8443 | The integration API, `/api/integration/v1` (ADR-024): bearer tokens, no session. PI opens no connection back - Lodestone pulls PI's events |
| `web` | `api` | 8443 | `/api/` |
| `api` | `clickhouse` | 8443 | Analytics reads; which device catalogue is active |
| `api` | `postgres` | 5432 | Sessions, users, audit, jobs, dashboards |
| `api` | `web` | 8443 | Reads when the certificate people are shown ends (ADR-042) |
| `worker` | `clickhouse` | 8443 | Imports, marts, risk snapshot |
| `worker` | `postgres` | 5432 | Jobs, TAC versions, the integration feed's outbox |
| `migrate` | `clickhouse`, `postgres` | 8443, 5432 | Schema |
| `grants`, `backup`, `maintenance` | `postgres` | 5432 | Roles and grants; the dump; work by hand |
| every pod but the stores | the cluster's DNS | 5353 | Names |
| Platform monitoring | `api`, `worker`, `clickhouse` | 9464, 9465, 9363 | Section 6; only with `components/monitoring` |
| *(when there is one)* `api`, by the egress address | the SOC's collector, the mail relay, the Bulk Sender | theirs | One more rule each, in the environment's own folder |

ClickHouse's other ports - native, inter-server, and its imitations of MySQL and PostgreSQL - are used by nothing. The
last three are switched off (`deploy/compose/clickhouse/ports.xml`); the native one stays for a person already inside the
container, and no rule opens it.

## 3. CI/CD

Two projects in MCI's GitLab: the source, and a small one with the real addresses that ArgoCD reads.
`deploy/openshift/README.md` has the steps; the reasons are in ADR-042.

| Step | Where | What |
|---|---|---|
| Source | the project's group | **Today the source is on GitHub, and public.** Decide whether MCI's GitLab becomes the source of truth or a mirror (README, "Decisions needed") |
| Probe | the group's runner | Once, by hand: what the runner may do, and which registries it reaches |
| Tests | the runner | The server's and the interface's, and both package lists against the known vulnerabilities. A failed one stops the pipeline |
| Build | the runner, kaniko | The two Dockerfiles, as in the department's pipeline. Never `latest`: the tag is the commit |
| Scan | the runner, Trivy | Every image (`deploy/ci/trivy-scan.sh`): a critical vulnerability with a fix stops the release - red lines §1-1 row 5. The same stage is off in the department's pipeline until its Nexus has Trivy (ADR-031); here nothing stands in its way |
| Promote | the runner, by hand | After uat is approved: the same images, by digest, into the production Nexus. **Nothing is built again**, so production is what was examined (red lines §1-3 row 3) |
| Deploy | ArgoCD | dev by itself; uat and prd by a merge request in the deployment repository that somebody else merges and syncs |

If the runner turns out to be allowed only to move finished images - it was asked for with those words - the build stage
runs where images are built today and the first job here copies them in; the rest stays.

## 4. Storage

Measured on the laptop, 2026-10-22: ClickHouse **182.5 GiB** (event log 53.6, three history tables
71.7, current-state tables 51.3), growing ~20 GiB a month at the September/October feed, **and 1 GiB more
for each daily file in one derived table, 30 GiB a month** (measured on 2026-12-25; decision 19); uploaded
originals 40.6 GiB, ~350 MB per daily file on average; PostgreSQL 332 MB. How it goes on is in `09-…` §1.

| Data | Class | dev | uat | prd | Why |
|---|---|---|---|---|---|
| ClickHouse | block (RWO) | 200 GiB | 300 GiB | 1,500 GiB | two years once decision 19 is taken, and room for a merge, which writes the new part before it drops the old; without it, two years to the brim |
| PostgreSQL | block | 20 GiB | 20 GiB | 100 GiB | small; the monitoring archive grows by about 1 GB a year for each API |
| Uploaded originals | file (RWX) - or object | 50 GiB | 100 GiB | 500 GiB | kept for ever (CLAUDE.md, retention): every table can be rebuilt from them |
| The API's journal | block, one for each replica | 2 GiB | 2 GiB | 2 GiB | what happened while PostgreSQL was away |
| Backups of PostgreSQL | block | 20 GiB | 20 GiB | 100 GiB | the newest seven |
| Backups of everything | object (S3), at the other site | - | - | to decide | section 5 |

Together this is well inside what was asked for (section 1a). A claim can be made larger while it is in use, never
smaller; the size in a StatefulSet's template counts only for a new volume.

**Originals in object storage** is the better fit for data that is written once and kept for
ever, and ClickHouse can read S3 directly. It is a code change: `IImportFileStore` has one
implementation, a directory (`DirectoryImportFileStore`). RWX file storage needs no code. Start with
file storage; move when the volume grows past what the storage team wants on CephFS.

## 5. High availability, backup, second site

The guide makes all three the project's; the red lines (§2-3) ask for clustered servers and every
service active-active across two sites, and the service audit (`07-…`, H1 and M1) for an agreed time to be back.
**Today each store is a single node, and nothing copies data to the second site.** What a failure means and how long
coming back takes is in `09-…` §3.

| Component | Now | To be highly available | Size of the change |
|---|---|---|---|
| web, api | two replicas on different nodes, a disruption budget | - | done |
| worker | one process, restarted when it hangs | One active is correct (imports share the disk); a standby is a second replica that waits on the lease | Small |
| PostgreSQL | one node | Streaming replication with automatic failover. No operator is offered, so either Patroni-style images run as our StatefulSet, or an operator the DevOps team agrees to install (CloudNativePG is the CNCF one) | **Medium**, operational more than code |
| ClickHouse | one node, MergeTree tables | `Replicated*MergeTree` with ClickHouse Keeper (three small pods); two replicas | **Large**: every table changes engine - a migration that recreates and refills ~180 GiB, plus a Keeper ensemble. Plan, measure, then decide |
| Second site | the same manifests, empty | ClickHouse replicas across sites; PostgreSQL replica across sites; the web front door switched by DNS | **Large**; and "active-active" for a pipeline with one writer is a question to put to the security office before designing it |

The two stores have **no** disruption budget: with one replica it would only stop the platform from draining a node.

**Backup**

| Data | How | State |
|---|---|---|
| PostgreSQL | The daily dump, read back in full, encrypted, the newest seven (ADR-029, ADR-042) | in the manifests; on the same site as the database |
| ClickHouse | `BACKUP DATABASE sqm TO S3(...)` - native, incremental after the first full one | needs the bucket, and a network rule |
| Originals | Object storage with versioning; or the file volume backed up by the storage team | needs the bucket |
| Configuration | Git, and the vault for the secrets | done |

RPO and RTO are the owner's to set (README, "Decisions needed"); `09-…` §3 has a proposal that needs no new software.

## 6. Monitoring and logs

| What | How | State |
|---|---|---|
| CPU, memory, restarts | The platform collects them for every pod | nothing to build |
| Metrics of the API, the recording journal, the worker and ClickHouse | PodMonitors in `components/monitoring` (`docs/operations/monitoring.md`, ADR-029, ADR-035) | written. **To ask:** may the project have PodMonitors and rules read by the platform's monitoring? |
| Alerts | The rules of `deploy/monitoring/` as PrometheusRules, made by `tools/openshift_rules.py` | written; the same question. The administrators are told by e-mail or SMS without any of it |
| Dashboards | A Grafana instance through the Grafana operator, reading the platform's Thanos with the project token | to request |
| Logs | Every container writes stdout; the API, the worker and nginx as JSON. Forwarded to central ELK / the SOC by ticket | to request |
| Audit trail | Syslog over TLS to the SOC (ADR-028) | built; off until the SOC names its collector |

## 7. Order of work

Each step names what it is - **T** technical/infrastructure, **P** programming, **A** architecture,
**R** request (ticket or decision) - and what it waits on.

| # | Step | Kind | State |
|---|---|---|---|
| 1 | The decisions of the README's list (ClickHouse's approval and version, the directory, availability, where the source lives) | R | open: the owner, the security office |
| 2 | Domain accounts, PAM, the terminal server, `oc` on it | R | the desktop is there; **to request**: the clusters' API, GitLab and Keycloak from it, and the new production cluster |
| 3 | Namespaces, GitLab group, Nexus, runner | R | delivered; the runner's ticket waits for the owner's confirmation |
| 4 | Source into MCI's GitLab, the CI configuration file, the group's variables; `probe`, then the pipeline | T | waits on 1 and 2 |
| 5 | Manifests, network policies, probes, limits | T | **done** |
| 6 | Synthetic data generator, and a data set from it | P | **done** (ADR-031) |
| 7 | The deployment repository; secrets in dev; ArgoCD's application; the checks of `deploy/openshift/README.md` | T | waits on 4 |
| 8 | ClickHouse's grants by user | P | **done** (ADR-031) |
| 9 | The Persian captcha; the administration panel's separation | P | **done** (ADR-026); the second is left to the security office (ADR-031) |
| 10 | Metrics and alerts; Grafana; log forwarding; audit export | P, R | built; the platform's side to request |
| 11 | Backups, encrypted, and a restore test | T | **done** for PostgreSQL; a bucket at the other site **to request** |
| 12 | A certificate from the internal CA for uat and production; an ingress and egress address for production and recovery | R | **to request** |
| 13 | uat with synthetic data; a load test; the security evaluation; its findings | T, R | waits on 7 |
| 14 | High availability and the second site (section 5), as decided | A, P | waits on 1 |
| 15 | prd from the approved commit; the real data | T | waits on 13 and 14 |
