# Acceptance checks

> The following describes the original offline reference and initial plan. See [Cloudflare runtime](CLOUDFLARE.md) and the [progress checklist](PROGRESS.md) for current behavior and limitations.

Run python -m unittest -v from the repository root. Tests cover owner/viewer isolation, unknown reserve, caps, confirmation, duplicate references, concurrency, category aggregation, stops, scoped delegation, deadlines, throttling, inert source content, inventory consistency, reclaim and lab decisions.

Run scripts/browser_smoke.py as described in README.md. It uses a temporary database on localhost port 8152, checks all six views at 390 pixels, queues and runs a task, pauses and reclaims a workspace and checks contrast results. It never touches the persistent portfolio.

Manual release gates still open

- Exercise container build, volume ownership, encrypted restore and CI on GitHub.
- Verify account scope and pagination with production-like recorded fixtures, including stale and missing records.
- Test permission revocation, secret isolation, prompt injection, egress restrictions, signed webhook replay, payout reconciliation, refunds and kill switches across queued and in-flight operations.
- Require an owner decision for each external capability. A passing paper test cannot unlock any of them.
