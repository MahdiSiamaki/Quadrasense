# Quadrasense on OpenShift

The manifests of stage 2: MCI's platform, or any OpenShift 4. Why they are the way they are is in
[ADR-042](../../docs/adr/ADR-042-openshift-manifests.md); what MCI's documents ask, what was delivered and what is
still to be requested is in [03-mci-openshift.md](../../docs/operations/deployment/03-mci-openshift.md). Until the
first namespace has run them they are proven only on a small Kubernetes that enforces the same rules (ADR-042, "What
was proven").

| Path | What |
|---|---|
| `base/` | Everything that is the same everywhere. `deploy/compose/compose.yaml` is its specification, and `OpenShiftManifestTests` fails when the two drift apart |
| `overlays/dev`, `uat`, `prd` | The namespace and the sizes of each environment. The recovery site runs `prd` |
| `components/monitoring` | Scraping and alert rules, once the platform reads this project's metrics |
| `site.example/` | What one environment adds: registry, addresses, storage class. **Every value in it is invented** |
| `gitlab-ci.yml`, `promote.sh` | The pipeline of MCI's GitLab, and the step that takes approved images to production |
| `release.sh` | Puts one commit's manifests into an environment of the deployment repository |

## Two repositories

This one holds the source and is public. The real addresses live in a second project of MCI's GitLab, here called
`quadrasense-deploy`, which is what ArgoCD reads:

```
quadrasense-deploy/
  dev/  uat/  prd/  prd-dr/
    kustomization.yaml     site.example's, filled in once: the overlay of the environment, its registry, its addresses
    release/               this repository's manifests at one commit, written by release.sh
```

Its `main` is protected: a change arrives by merge request, and whoever merges is not whoever asked. That merge request
is the change's record - what, why, who approved it, how to go back - which the ISMS service audit asks for (rows A8 and
G1). There is no password in it: secrets are made in the namespace.

## Before the first deployment

Everything here is done from the team's terminal server. `oc` comes from the cluster itself, and its token lasts a day.

**1. The secrets**, once for each namespace, made where they are used:

```bash
oc project quadrasense-dev
umask 077
{
  for name in SQM_PG_OWNER_PASSWORD SQM_PG_APP_PASSWORD SQM_PG_BACKUP_PASSWORD \
              SQM_CH_MIGRATOR_PASSWORD SQM_CH_INGEST_PASSWORD SQM_CH_APP_PASSWORD; do
    echo "$name=$(openssl rand -hex 24)"
  done
  echo "SQM_TWO_STEP_KEY=$(openssl rand -base64 32)"
  echo "SQM_BACKUP_KEY=$(openssl rand -base64 32)"
} > secrets.env
oc create secret generic quadrasense --from-env-file=secrets.env
```

Put `secrets.env` into the organisation's vault and delete the file. Two of its values can never be made again:

- `SQM_TWO_STEP_KEY` seals every person's authenticator and the audit trail. With another key nobody can sign in.
- `SQM_BACKUP_KEY` opens the backups. Without it there are none.

**The recovery site gets the same two values**, not new ones: a restored database is useless without them.

**2. The registry.** `read -rs` keeps the password out of the shell's history:

```bash
read -rs PASSWORD
oc create secret docker-registry quadrasense-registry \
  --docker-server=<registry>:<port> --docker-username=<user> --docker-password="$PASSWORD"
unset PASSWORD
```

**3. The certificate** people see, from MCI's internal authority: the certificate followed by the authority's own, and its
key. `dev` starts with one of the platform's (`overlays/dev`), which a browser warns about.

```bash
oc create secret tls web-tls --cert=tls.crt --key=tls.key
```

**4. Mail, SMS and SIEM**, when there are any: the settings go into `api-settings` in the environment's
`kustomization.yaml`, their passwords into a Secret of the same name. Their names are those of
`deploy/compose/compose.yaml` (`Auth__Delivery__…`, `Audit__Syslog__…`). Each also needs its network request, the egress
label and a rule (`site.example`, "The way out").

**5. ArgoCD.** One application for each environment: the deployment repository, the folder's path, the namespace. `dev`
syncs by itself; `uat` and `prd` by hand.

## The first deployment

ArgoCD runs the parts in this order, and stops at the first that fails: the stores, the migrations, the grants, the API
and the worker, the web server with its address. By hand, where there is no ArgoCD yet, `oc apply -k <folder>` starts them all at once, and
each waits or tries again until what it needs is there.

Then the first administrator. The maintenance job is a pod with the database owner's rights that a person starts, uses
and deletes; it ends by itself after two hours.

```bash
oc create job --from=cronjob/maintenance maintenance
oc exec -it job/maintenance -c migrator -- dotnet Sqm.Migrator.dll --create-admin --username <name>
oc delete job maintenance
```

What to look at before calling it done:

| Check | Expected |
|---|---|
| `oc get pods` | every pod Running and ready; `migrate` and `grants` Completed |
| the application in ArgoCD | Succeeded and Synced after about a minute. It says *Progressing* until the address is given and, where storage is made only when a pod asks for it, until the first backup |
| the address in a browser | the sign-in page, over HTTPS; `http://` leads there |
| Audit log, after signing in | **the address of the person's own machine.** A node's or a proxy's address means the sign-in limits count everybody as one: see `externalTrafficPolicy` in `base/web.yaml`, and `trusted-proxy.inc` in `deploy/images/web/nginx.conf` when there is a WAF in front |
| `oc create job --from=cronjob/backup backup-now`, then the Security page | a backup, ending in `.gpg` |
| `oc exec sts/clickhouse -- timeout 5 bash -c "</dev/tcp/$(oc get svc postgres -o jsonpath='{.spec.clusterIP}')/5432" && echo OPEN` | no `OPEN`: the stores may not reach each other |

## A release

| | Who | What |
|---|---|---|
| 1 | the pipeline | tests, builds and scans the commit's four images on every merge to `main` |
| 2 | a developer | `deploy/openshift/release.sh <commit> ../quadrasense-deploy/dev`, commit, merge request; the same for `uat` once dev is good |
| 3 | the security office | examines uat |
| 4 | the release's owner | runs `promote`: the same images go to production's Nexus under tags the clean-up keeps |
| 5 | a developer | `release.sh <commit> ../quadrasense-deploy/prd`, and the digests `promote` printed into its `images:` |
| 6 | **somebody else** | merges, and syncs `prd` in ArgoCD at the agreed hour |

**Going back** is reverting that merge request and syncing again. Migrations only go forward, so a release across one goes
back only if that migration was written to serve the older version too ([06-resilience.md](../../docs/operations/deployment/06-resilience.md));
the merge request says which.

A release whose migration or grants fail stops there, and the version before it goes on serving. Where ArgoCD syncs by
itself it tries such a release five times more, some seven minutes; until then a revert waits. *Terminate* in the
application ends that at once.

While a release's migrations run, the old version goes on serving. By hand instead of through ArgoCD, delete the two
finished jobs first, `oc delete job migrate grants --ignore-not-found`, because a job cannot be changed.

## The recovery site

The same overlay in the other site's cluster, with that site's addresses, its registry, and the two keys above. It holds no
data by itself: nothing copies data between the sites yet. Until that is decided (03, section 5), it is filled by restoring
the newest backup and importing the originals again, and the time that takes is the recovery time.

## Every day

| To | |
|---|---|
| see what runs | `oc get pods,pvc`, `oc logs deploy/worker`, `oc logs sts/api --all-containers --prefix` |
| back up now | `oc create job --from=cronjob/backup backup-now` |
| restore | `oc scale sts/api deploy/worker --replicas=0`; then the maintenance job: `--authorise-restore` in `migrator`, `bash /backup-scripts/restore.sh <file>` in `database`; scale back up |
| let somebody back in | the maintenance job: `--reset-password` or `--reset-two-step` |
| change a store's password | `oc edit secret quadrasense`; restart the store (`oc rollout restart sts/clickhouse`) or run `grants` again for PostgreSQL's; restart `api` and `worker` |
| renew the web certificate | replace the `web-tls` Secret, then `oc rollout restart deploy/web`. The system warns a month before (Security page, `QuadrasenseWebCertificateExpiring`) |
| give a store more room | raise `resources.requests.storage` of its claim, `oc edit pvc data-clickhouse-0`; the size in the manifest is only for a new one |

The certificates between the parts are the platform's and renew themselves. PostgreSQL and the API read theirs at their
start, and the monthly patches restart both long before it matters.
