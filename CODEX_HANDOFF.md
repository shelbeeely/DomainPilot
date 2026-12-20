# Development handoff

Primary repository [shelbeeely/DomainPilot](https://github.com/shelbeeely/DomainPilot). Start with [the checklist](PROGRESS.md), [runtime guide](CLOUDFLARE.md) and [decision history](DECISIONS.md).

The primary implementation is cloud/worker.js. Authentication happens before Durable Object RPC. Queries and mutations stay inside the named Portfolio instance. Durable Object initialization uses cloud/schema.js. Add explicit forward migrations for schema changes. Provider destinations and models are in cloud/providers.js. The dashboard in web/ also supports the original offline Python backend. Keep private seeds outside Git.

Run both suites and a Worker dry run. Never infer that a passing mock test establishes account access. Do not use live DNS writes, payment connections, registrar changes or implicit deployments. No existing domain should route to the console. Update PROGRESS.md with evidence in each PR.

See [Agent office](AGENT_OFFICE.md) for schema version 2, team task execution and OpenRouter configuration.
Next priorities are authentication hardening, restore testing, scoped read-only account verification after approval and stronger source comparison. Replace deprecated httpx compatibility in the Python test harness before removal.
