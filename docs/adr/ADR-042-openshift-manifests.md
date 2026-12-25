# ADR-042: The manifests for OpenShift, and what the platform's rules changed

- **Status:** Accepted
- **Date:** 2026-12-25
- **Decided by:** MCI's documents - the DevOps guide (1.8), the red lines (FR-NSM-204/00) and the service audit checklist (V00_06), which come
  before our own preferences (the product owner, 2026-11-09) - and the owner's request of 2026-12-25 to review the system against them and mend
  what needs no major decision. What does need one is in `docs/operations/deployment/README.md`, "Decisions needed".
- **Carries on:** ADR-007, whose stage 2 this is. ADR-029's notices, metrics and backups gain what is said below.

## Context

ADR-007 made images that run the way OpenShift runs them and left the manifests until the platform's names were known: "untested manifests would be
guesses". The clusters, registries and GitLab were delivered on 2026-10-31, and the documents say how each is used. `docs/operations/deployment/` compares
them with the system: `03-…` the guide, `04-…` the red lines, `07-…` the audit.

Three things shape the answer. A project has **no right outside its namespace**: no operator, no ClusterRole, no storage class of its own. The repository is
**public**, so nothing real may stand in it. And the system already runs somewhere as `deploy/compose/compose.yaml`, so a second description of it can drift
away from the first.

## Decision

**1. Plain manifests, put together by Kustomize** (`deploy/openshift/`): a `base` that is the same everywhere, an overlay a stage, a component for the
monitoring, and an example of a site. `kubectl`, `oc` and ArgoCD all read it without anything installed. The configuration files are not copied: ConfigMaps
are made from the very files compose mounts. **`OpenShiftManifestTests` holds the two descriptions together**: same images, same settings for the API and the
worker, same files.

**2. Real values live in a second repository**, a small one in MCI's GitLab that ArgoCD reads: for each environment one `kustomization.yaml` with the registry, the
addresses and the storage class, and the manifests of one commit beside it, put there by `release.sh`. A merge request there is the record of a change, and
reverting it is the way back. No secret is in either: they are made in the namespace.

**3. The order is ArgoCD's sync waves**: stores, migrations, grants, API and worker, web. The two jobs are hooks *of* the sync, not before it: a PreSync hook
would run before there is a database. What depends on somebody outside stands in the last wave, because ArgoCD goes on only once everything in a wave is healthy,
the last one excepted: the web server's address, which is given by ticket. The old version serves while a migration runs, unlike on the server, so a release here needs migrations the
older version can live with (`06-…`, "Compatible migrations").

**4. Every pod refuses everything, in both directions**, and one rule opens each connection of the table in `03-…`, for a named port, at both its ends. A test
reads the rules and the table and fails when either has a line the other lacks.

**5. Between the parts everything is encrypted, and each side checks whom it talks to.** The platform signs a certificate for a Service that asks and
puts its authority into a ConfigMap; nobody has to renew anything. ClickHouse and the API answer other pods over HTTPS only (ClickHouse's native port listens
inside its pod), PostgreSQL refuses a connection that is not encrypted (`hostssl` lines only), and every client verifies the name. In clear there are only the
measurements. The code did not change: the scheme and the authority are connection settings.

**6. The API is a StatefulSet of two**, because each replica keeps a journal of what it could not record yet on a volume of its own. The web server is a Deployment of
two. **Each database stays one server**, by the state of the product (`03-…` §5), and has no disruption budget: one that forbids the only pod to move
blocks the platform's own maintenance.

**7. Backups are encrypted** (audit, F3): `pg_dump` goes through `gpg` (AES-256, the key from `SQM_BACKUP_KEY`) before it touches the disk, and is then read back in full
as before. The file is called `.dump.gpg`; the restore opens it on the way. The key is required on OpenShift and optional in compose, where the log says each day
that it is missing.

**8. The end of the web certificate is watched** (audit, F2), whoever issued it: the API reads it from the front door as a browser would, once an hour. A notice to the
administrators a month before, a week before and when it has ended; a metric and two alerts. On the department's server, where no Prometheus runs, the notice is
the one that counts.

**9. The port of the measurements answers the measurements and the probes, and nothing else.** Until now every route of the API answered on it too, unencrypted. Only the
network rules kept people away from it.

**10. What the office approved is what runs.** Production does not build: `promote.sh` copies the four images by digest to the registry production pulls from, under the
only tag its clean-up keeps, and the environment names the digests.

**11. Work by hand has one door**: a suspended CronJob called `maintenance`, whose pod has the running release's images and the owner's rights, ends after two hours, and is
where the first administrator, a way back in and a restore are done.

**12. What runs once waits for an answer.** A pod's network rules arrive a moment after the pod, so its first connection is refused. A program that stays up tries
again; a job has failed by then, and the next pod begins with the same moment. The migrator, the worker's start, the grants and the backup therefore wait while a
server does not answer *at all* (`FirstAnswer`, `pg_isready`), five minutes at most, two for the grants and the backup. An answer ends the waiting whatever it says: a wrong password fails at once.

**13. Versions** were moved to what their makers support: nginx 1.30 from its own image instead of `nginx-unprivileged` (whose newest 1.30 is older than the last security
fixes), PostgreSQL 17.12, .NET 10.0.16, Node 24.24.0 for the build. ClickHouse 25.8 is not supported any more and did not move: that is the owner's decision.

## Rejected

- **Helm.** Nothing here is a template: three environments differ in sizes and two in replicas. A chart would be a language more to read, and the platform asks for one
  stripped of cluster rights anyway.
- **Operators for the databases** (CloudNativePG, the ClickHouse operator): they need rights over the cluster, which projects do not get; the platform installs operators
  after a review, and the guide says those for PostgreSQL are not offered.
- **A Route.** The guide gives services an address of their own and lets them end TLS, which also keeps the certificate's key in our namespace.
- **A service mesh, or cert-manager,** for the encryption between the parts: neither is ours to install, and the platform's certificates do what is needed.
- **ServiceMonitors.** They need the metrics' port in the Service, and the Services offer the encrypted port only. PodMonitors read the pod.
- **An overlay for the recovery site.** It is production with other addresses, and an overlay that differed would be one that was never tried.
- **A quota in the manifests.** The namespace's quota is the platform's; ours would only hide it.

## What was proven

All of it on the laptop on 2026-12-25, with made-up accounts and an empty analytics store.

**On a small Kubernetes** (k3s 1.33 in one container): a namespace that enforces Pod Security's `restricted`, an arbitrary user in group 0, and an authority of our own
where the platform signs. The images were the ones the pipeline builds.

| | Result |
|---|---|
| The manifests | 36 objects accepted without a warning. A release over a running system: everything ready after 19 s, no part restarted |
| Who runs what | user 1000700000, group 0, a root file system nobody can write to |
| 42 connections tried: every part to every other, to the cluster's own API and to the internet | 6 open, exactly those of the table in `03-…`; 36 refused |
| Encryption | every client of PostgreSQL on TLS 1.3. Refused: a client that does not encrypt, a server under another name, ClickHouse over HTTP or TLS 1.1, and by the client an authority it does not know |
| The runbook, word for word | first administrator, sign-in and authenticator through the front door, a backup, made-up damage, the restore, signing in again |
| Two copies of the API and of the web server replaced under ten requests a second | 307 requests, all answered, the slowest in 1.5 s |
| A database's pod deleted | ClickHouse answers again after 12 s, PostgreSQL after 7 s. No other part restarts, and signing in works again by itself |
| ArgoCD 3.6 on a repository that `release.sh` wrote | an empty namespace became the whole system in 51 s, in the order of decision 3. The next release took 41 s and replaced only the part that had changed |
| A release whose migration fails | stopped after 45 s; the version before it went on serving, no part of it touched. Reverted: in step again after half a minute, no part restarted |
| `release.sh` | refuses what still holds a placeholder and an object in another namespace; otherwise 36 objects |
| `promote.sh`, with a stand-in for the registries | the same digest under both tags at both sites; stops when a registry holds something else |

**As compose**, in a project of its own: the same images and scripts, the audit's points on TLS versions and ciphers, a backup that cannot be read without its key and
one changed byte noticed, `deploy-release.sh` with downloads that fail (after five, nothing is changed), and the end of the certificate told to the administrators.

**By tests**: `OpenShiftManifestTests`, `WebCertificateTests`, `FirstAnswerTests`, `PlanningBeforeDataTests`, and the additions to `OperationsTests`; each was seen failing with its
fault put back.

**What the trials found**, all mended here, and in no review:

- Every job that runs once failed on a cluster, each night's backup among them, because its pod is a second older than its network rules (decision 12).
- On an empty database the worker tried to start a planning run every five seconds, and failed each time. Every environment of MCI's begins empty.
- The runbook's emergency commands - a password or an authenticator reset, a restore authorised - never reached the program: compose's entrypoint swallowed them. On the
  department's server they work from this release on.
- Each encrypted backup left an agent process behind; the first look at the certificate warned at every start; the example of a site gave its own settings no namespace.
- ArgoCD made the Services and nothing else: it waited for the web server's address, and never came to the databases (decision 3).
- Port 9464 answered the sign-in route (decision 9), and ClickHouse's native port, without encryption, waited for whoever had a rule for the pod.

**What only the platform can show**: its own user ranges and certificates, the addresses by ticket, the pull from Nexus, the storage classes, and how
all of it carries the real data. `deploy/openshift/README.md` lists what to look at first.
