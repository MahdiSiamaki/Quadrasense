# Deploying Quadrasense - from the laptop to MCI's OpenShift

**Status:** started 2026-10-22, at the product owner's request: package the whole system as Docker
Compose that is also fit for OpenShift (non-root), deploy it first on the department's VM, then on
MCI's OpenShift, and write down every step and what each stage needs.

| | Where | Runs as | State |
|---|---|---|---|
| Today | the owner's laptop | `infra/docker-compose.yml` for the stores; `dotnet run`, `npm run dev` | in use |
| **Stage 1** | the department VM (8 vCPU, 15 GiB, a data disk, Ubuntu 26.04) | `deploy/compose/compose.yaml` | **in use since 2026-10-24** (`02-…` §9), with the whole history: the daily files are imported here. Deployed by the department pipeline on every push of `main` since 2026-10-26 (`05-…` §7); `update.sh` is the fallback |
| **Stage 2** | MCI's OpenShift - dev, uat, prd, and prd at the recovery site | the same images, as Kubernetes objects through ArgoCD: `deploy/openshift/` | **the files are ready and were tried on a small Kubernetes with an ArgoCD of its own, 2026-12-25** (ADR-042). The clusters, registries and GitLab are delivered; nothing runs there yet (`03-…` §7) |

The decisions behind the shape of it are **ADR-007** and, for OpenShift, **ADR-042**.

See [Resilience runbook](06-resilience.md) for daily reconciliation,
mounted secrets, rotation, optional offsite copies and isolated drills.
[Monitoring](../monitoring.md) covers journal storage and internal scrapes.

## The documents

| | |
|---|---|
| `01-container-images.md` | The images: what each is, the rules that make them run on OpenShift unchanged, how to build them, what was verified |
| `02-department-vm.md` | Stage 1: what the VM lacks, what to ask the department for, the runbook, the acceptance checks |
| `03-mci-openshift.md` | Stage 2: how MCI's platform works, Quadrasense as OpenShift objects, traffic flow, storage, HA, backup, monitoring, and the ordered work |
| `04-security-red-lines.md` | MCI's security red lines (FR-NSM-204/00), row by row, against Quadrasense today |
| `05-department-ci-cd.md` | The department's infrastructure (Nexus, the server) and the CI/CD pipeline to build on it: today's git routine, credentials, the target pipeline, the decisions it needs |
| `06-resilience.md` | Daily reconciliation, mounted secrets, rotating keys, the archive elsewhere and its rehearsal |
| `07-isms-checklist.md` | MCI's service audit checklist, row by row, against Quadrasense today |
| `08-service-record.md` | What an auditor asks to see: what the service is, roles and rights, service accounts and interfaces, network rules, sensitive data, events for the SIEM, support dates |
| `09-capacity-incidents-continuity.md` | Is it getting full, what to do when it breaks, how it comes back when a site is gone |
| `deploy/openshift/README.md` | The steps on MCI's platform: before the first deployment, the first one, a release, the recovery site |

## The files

| Path | What |
|---|---|
| `deploy/images/backend/Dockerfile` | `api`, `worker`, `migrator` - one build, three targets |
| `deploy/images/web/` | `web`: the SPA in nginx without root, and its configuration |
| `deploy/compose/compose.yaml` | the whole system; `.env.example` lists every variable |
| `deploy/compose/update.sh` | every deployment on a server: pull from GitHub, build there, restart (`02-…` §3) |
| `deploy/compose/clickhouse/` | ClickHouse's users (passwords from the environment), memory, system logs, logging, ports |
| `deploy/compose/backup/` | the daily backup, the restore, and the optional archive elsewhere |
| `deploy/monitoring/` | the alert rules |
| `deploy/openshift/` | the manifests (`base`, `overlays`, `components`), an example of a site, MCI's pipeline, and the two scripts of a release |
| `deploy/compose/web/server-https.conf` | the HTTPS server block mounted into `web` |
| `.dockerignore` | what never enters an image - data, credentials, `.claude/`, tests |

## About the MCI documents

Three documents from MCI set the terms of stage 2:

| | |
|---|---|
| The DevOps team's guide to the OpenShift platform, **version 1.8** | how the platform works, and what is ours to do: `03-…` |
| The network-security office's red lines, FR-NSM-204/00 | what a system must meet to be let in: `04-…` |
| The information-security office's service audit checklist, V00_06 | what a system in production is asked for, year after year: `07-…` |

With them came the delivery of the project's resources, the addresses of the two registries, the register of tickets,
and an e-mail about production's move to another cluster.

**All of it is MCI's internal material, some of it marked confidential, and this repository is public.** So these pages
say what the documents *require*, in our own words, with section or row references - and leave out every address,
hostname, URL, contact, ticket number, name and score. The documents themselves are on the owner's machine, in
`.private/mci/`, which Git ignores; `README.md` there says which is which and what is newest. No password is in any
of them: the one the originals carried was taken out before they were filed.

Four more came on 2026-11-29 with the application for PI's short code: MCI's Bulk Sender documents, two of
them marked confidential. `docs/integration/MCI-BULK-SENDER.md` summarises them under the same rule, and the
documents with the values PI needs are in `.private/mci-bulk-sender/` on the owner's machine.

## Decisions needed

Each blocks something; each has a recommendation. Numbers are referred to from the other pages.

| # | Decision | Blocks | Recommendation |
|---|---|---|---|
| 1 | **The VM's disk.** 200 GB cannot hold 182.5 GiB of ClickHouse plus 40.6 GiB of originals, growing ~30 GiB a month (`02-…` §1). *Enlarged since; measured again on 2026-12-25 it grows ~60 GiB a month, half of it by one table: decision 19* | stage 1 with real data | Ask the department for a **1 TB** data disk (2 TB for two years) as its own volume |
| 2 | **Real subscriber data on the VM** - who may reach it, and how the data gets there (the red lines forbid copying between servers over SSH) | loading data | Agree it with the department in writing before copying |
| 3 | **Does the red line against Docker on standalone servers (§1-1) cover the department VM?** | stage 1 at all | Ask the department; if it does, stage 1 runs only as an exception |
| 4 | **Who runs `docker` on the VM** - the `docker` group is root on that machine | stage 1 | One named operator with `sudo` for `docker` |
| 5 | **ClickHouse needs the security office's approval, and a supported version.** It is not on the approved list; and its makers support no 25.x any more (`08-…` §7) - the red lines ask for supported software (§1-1 row 4), the audit too (D4) | stage 2 | Ask for the meeting now, with ADR-003's measurements. **Move to the 26.8 long-term line first**, on a copy, then on the server: it is one machine with every event in it, and after the new version has written its own formats there may be no way back but the originals |
| 6 | **Captcha in Persian after three failed logins (red lines §2-3) against English-only (CLAUDE.md)** | the security review | **Decided 2026-11-09 by the owner: the red line comes first.** A Persian captcha on the login page, the one exception to English-only - built 2026-11-27 at the owner's request of 2026-11-26 (ADR-026) |
| 7 | **Active-active across two sites (red lines §2-3)** | production | Ask what is required for an internal analytics system; propose replicated stores in one site first, a second site as a warm standby (`03-…` §5) |
| 8 | **A synthetic data set** - the security test bed may not hold real data (§1-3) | the security review | **Built 2026-11-27** (ADR-031): `backend/src/Sqm.Synthetic`, every IMSI on ITU's test network; it also gives the project test data it can share |
| 9 | **Base images**: Microsoft's/Debian/Alpine, or Red Hat UBI where one exists (§1-1, row 3) | stage 2 | Ask the security office; the Dockerfiles take the base as a build argument either way |
| 10 | **Where the source lives.** It is on GitHub, **public**, and stage 2 builds from MCI's GitLab, which also holds the small deployment repository with the real addresses (ADR-042) | stage 2 | Make the GitHub repository private now - an operator's system and its operational documents should not be public - then two projects in MCI's GitLab: the source, mirrored, and `quadrasense-deploy` |
| 11 | **How the operator's daily files arrive**: browser upload (today) or the central SFTP server | daily operation on the VM | Keep the browser upload for stage 1; decide SFTP with the operator for stage 2 |
| 12 | **A separate administration entry point** (§1-2) | the security review | **The owner, 2026-11-27: left to the security office** (ADR-031). If it asks for one, nginx splits the administration paths onto a second address reachable only from PAM - no code change |
| 13 | **TLS between services** (API to ClickHouse and PostgreSQL) - the red lines say HTTPS for every application | stage 2 | **Built 2026-12-25** (ADR-042): on OpenShift every connection between the parts is encrypted, and each side checks whom it talks to |
| 14 | **RPO and RTO**, and where backups go (off the VM; S3 on OpenShift). The audit weighs them 5 of 5 (H1, M1) | going live | Approve the proposal of `09-…` §3: at most a day lost, back within eight hours, with a bucket at the other site. The department names the destination for the VM |
| 15 | **Sign-in through MCI's central directory** (audit, A5) | the audit | Ask the office to accept the risk for now, in writing: a few named people, each with an authenticator, two of them for emergencies. Connect the directory when the number of people grows; the place for it is there (`IPasswordAuthenticator`) |
| 16 | **Password complexity, expiry and history, and a shorter idle time** (audit, A4 and A11). The owner decided them off on 2026-11-26; the form asks for them by name | the audit | Turn on expiry (90 days) and history (5) on the Security page and set the idle time to 30 minutes, **on MCI's platform only**; build the complexity rule. Current advice (NIST) is against all three, and the form is what is scored |
| 17 | **An account that ends by itself**, for contractors (audit, A9) | the audit | A field *Ends on* in the account form, and the notice of the access review before it |
| 18 | **Addresses for every integration client**, compulsory (audit, B5) | the first client on MCI's platform | Yes: the field is there, it becomes required |
| 19 | **The old shares of one derived table.** `agg_tac_population` keeps 1 GiB for every daily file, 30 GiB a month, and only the newest is read (`09-…` §1) | the disk, on the VM first | Keep the newest week, the last file of each month and those a planning run was made on; drop the others after each refresh. Derived figures only: nothing imported is touched. A dropped share comes back only by importing up to its day again |

## Access and resources to arrange

| For | What | From |
|---|---|---|
| Stage 1 | ~~A 1 TB data disk on the VM; Docker Engine + compose plugin; data-root on the disk~~ - done | the department |
| Stage 1 | An operator account that can run `docker`; SSH to the VM from PAM | the department |
| Stage 1 | A DNS name and a certificate from MCI's internal CA | the department; MCI's Microsoft team |
| Stage 1 | A route to move the images (~2 GB) and the data (~185 GiB) onto the VM | the department |
| Stage 1 | A backup destination off the VM | the department |
| Stage 1 | A short code and a Bulk Sender account for PI (applied for), HTTPS addresses for it, no social hours, a service (not promotional) registration - `docs/integration/MCI-BULK-SENDER.md` §5 | MCI |
| Stage 1 | A route from the VM to the Bulk Sender's two hosts, outbound only | the department |
| Stage 1 | New Docker Hub images through Nexus (`05-…`, request 10) | the department |
| Stage 1 | A key for the backups, made on the server and kept elsewhere too (`02-…` §6) | the owner |
| Stage 2 | Domain accounts, PAM and terminal-server access for each person who deploys | MCI, by SDM ticket |
| Stage 2 | ~~dev / uat / prd namespaces with the storage of `03-…` §4; a GitLab group and runner; a hosted Nexus repository~~ - delivered since 2026-10-31. Still to ask for, one ticket for each action and namespace: `03-…` §1a and §7 | MCI, by SDM ticket |
| Stage 2 | Firewall openings for the base-image registries the runner must reach (Microsoft's MCR, Docker Hub) unless the Nexus proxies serve them | MCI, by ticket |
| Stage 2 | An ingress IP for the front door; an egress IP for SMS through MCI's Bulk Sender and for alerts by mail | MCI, by SDM ticket |
| Stage 2 | Log forwarding to central ELK / the SOC; a Grafana instance | MCI, by ticket |
| Stage 2 | A certificate from the internal authority for uat and for production; a bucket at the other site for backups | MCI, by ticket |
| Stage 2 | The meeting with the security office (decisions 5-9, 12, 14-18) | the owner |
