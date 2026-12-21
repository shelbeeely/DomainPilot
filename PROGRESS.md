# DomainPilot progress

Checked items describe implemented code and local verification. Account activation is tracked separately. Update this file whenever a milestone changes. Link test cases or other evidence for new completions.

## 0 · Research

- [x] [Source review](RESEARCH_REPORT.md), provider limits, cost risks and [decisions](DECISIONS.md)
- [x] Initial private hypotheses for five domains, separate from public Git
- [ ] Independent demand, competition and willingness-to-pay validation per domain

## 1 · Cloudflare foundation

- [ ] Streaming command body byte guard: implemented in `cloud/request-body.js`, integrated in `cloud/worker.js`; regression tests in `cloud/test/request-body.test.js` pending CI verification.

- [x] Worker, Static Assets and SQLite Durable Object with transactional commands
- [x] Owner and viewer roles, audit history, pause, global stop and JSON reclaim snapshots
- [x] Simulated balanced journal, renewal priority, purchase caps and concurrency tests
- [x] Separate workers.dev configuration with no domain routes, no registrar or DNS mutation
- [x] Mobile dashboard, seven views at 390px, escaped HTML download
- [ ] Cloudflare Access or equivalent MFA, authentication throttling, encrypted backup and restore drill
- [ ] Production observability, paginated history and resilient multi-step operation recovery

## 2 · Inventory and research

- [x] Private portfolio import, Cloudflare zone pagination and manual Namecheap reconciliation
- [x] Fixed read-only Cloudflare zone and analytics adapters with mocked response tests
- [x] 13 role profiles, task scope, evidence search, deadlines, delegation and team review
- [x] Allowlisted documentation excerpts, public repository search, optional Workers AI review
- [x] Optional hourly consumption of one queued local lookup
- [ ] General web search, crawl permissions, trend and keyword data, independent model planning
- [ ] Cross-source contradiction analysis, automated follow-up prioritization and source refresh
- [ ] Verified renewal quotes and per-asset charge dates from registrar records

## 3–4 · Strategy and products

- [x] Twelve-factor owner assessment, compliance gate, approval reset and history
- [x] Private guide, directory and tool-description HTML drafts plus standalone contrast prototype
- [ ] Adaptive portfolio diversification and competitive benchmarks
- [ ] Sandboxed application generation, tests, accessibility, SEO audits and editorial workflow
- [ ] Owner-approved isolated preview hosting and rollback

## 5–6 · Monetization and optimization

- [x] Simulation-only experiment records, two cohorts, budget stops and no automatic winners
- [x] Simulated receipts, costs, contribution and optional sampled traffic display
- [ ] Stable real-visitor assignment, privacy controls, conversion attribution and statistical evaluation in Worker
- [ ] Per-site ad and affiliate eligibility, disclosures, approved placements and invalid traffic checks
- [ ] Read-only revenue reports, refunds, reconciliation, portfolio recommendations and alerts

## 7 · Owner-controlled activation

- [x] CI for Python tests, JavaScript syntax, Cloudflare tests and Wrangler dry run
- [ ] Verify fresh, isolated Worker name and account plan. Authorize deployment separately.
- [ ] Configure owner access, import private portfolio and verify account coverage with read-only tokens
- [ ] Verify actual analytics entitlement, AI quota and scheduled processing independently
- [ ] Validate external provider and policy gates before any production publishing

**Out of scope by owner direction** — real payment connections. No payment SDK, card data, payment credentials or charge endpoint. DNS writes, registrar mutation and domain takeover remain excluded. No portfolio domain is required for the console.

Verification commands are in [Cloudflare setup](CLOUDFLARE.md). The Worker tests exercise Miniflare and provider fixtures. They do not establish live account access or revenue.

## Agent office and OpenRouter

- [x] Manager-led plans, distinct specialists, consolidation and owner decision inbox
- [x] Persisted mission and agent task board, scoped notes, migration from schema 1
- [x] OpenRouter free-only adapter, bounded calls, strict output validation, provider-cost stop
- [x] Role/domain pause, cancellation, reclaim, and optional hourly team processing
- [x] Local runtime tests using intercepted OpenRouter responses
- [ ] Live OpenRouter key, model and quota verification
- [ ] Autonomous source discovery and follow-up, independent tool permissions beyond inference, richer memory and failure recovery
- [ ] Live Cloudflare deployment and owner access verification

## Free-first infrastructure and Agents SDK

- [ ] Cloudflare Agents SDK and Pi runtime migration ([design](AGENTS_SDK_MIGRATION.md))
- [ ] Neuron ledger implemented with schema v3 and dashboard API summary; five tests in `cloud/test/resources.test.js` pending execution
- [ ] Connect all Workers AI calls to shared reservations and trusted usage reconciliation
- [ ] Account-wide usage verification, external usage allowance and billing activation gates
- [ ] Model benchmark, Clef adapter, resource-aware scheduler and quota dashboard

- [ ] Guarded Workers AI research and text-only Clef Flash/2 evidence adapter implemented; four tests in `cloud/test/inference.test.js` pending CI. Clef not yet exposed to agent jobs. Requires explicit free-plan confirmation; no account-wide enforcement.

## Traction-first business viability

- [ ] Doctrine and cloud agent prompt/role guidance added; verify CI and model behavior ([BUSINESS_VIABILITY.md](BUSINESS_VIABILITY.md)).
- [ ] Evidence-linked viability review, separate technical and business assessments, test criteria and owner-approved production gates.
- [ ] Distribution, acquisition, activation, retention where applicable, and contribution measurements with sample quality and pivot/stop decisions.
- [ ] Offline Python parity and dashboard review UI; tests for clone without demand, viable one-off utility, and inconclusive experiments.
