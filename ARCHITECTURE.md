# Architecture

> The following describes the original offline reference and initial plan. See [Cloudflare runtime](CLOUDFLARE.md) and the [progress checklist](PROGRESS.md) for current behavior and limitations.

The browser keeps a bearer key in memory. FastAPI serves static assets and two same-origin endpoints. GET /api/state returns the full local read model including 100 recent audit rows. POST /api/command accepts the discriminating action and fields defined in pilot/app.py. Owner commands run in one SQLite BEGIN IMMEDIATE transaction with foreign keys. Invalid business commands roll back before a separate denial audit. HTTP validation and authentication failures are outside the command journal.

| Module | Responsibility | Boundary |
|---|---|---|
| core | Portfolio lifecycle, controls, audit, local snapshots | No provider side effects |
| inventory | Parse exported provider records | No credentials or remote requests |
| finance | Reserve, journal projections, policy | No bank or processor access |
| research | Role registry and bounded source lookup | No execution of source text |
| lab | Strategy criteria and synthetic cohort metrics | No writes or traffic |
| web | Dashboard and local file input | No remote scripts |

Schema 1 initializes from migrations/001.sql. Domains own research, task and posting rows. A single journal row encodes two equal legs, so a partial posting cannot commit. Inventory remains independent of domains. Reclaim cancels queued work, freezes the domain and stores a JSON snapshot in the same transaction. There are no scheduler jobs, credentials or deployments to revoke. The export contains an empty analytics list explicitly. A future adapter must prove credential isolation before reporting reclaim complete.

Before multi-user operation add a PostgreSQL migration, row-level tenant isolation, bounded pagination, an authenticated job queue with leases, a transactional outbox and restore drills. Future SEO, growth, content, monetization, analytics, compliance and notifications consume scoped events. Policy must be checked again at execution and after retries.
