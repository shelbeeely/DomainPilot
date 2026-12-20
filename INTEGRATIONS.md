# Integration boundaries

> The following describes the original offline reference and initial plan. See [Cloudflare runtime](CLOUDFLARE.md) and the [progress checklist](PROGRESS.md) for current behavior and limitations.

## Offline inventory today

Load an array of complete Cloudflare List Zones responses in ascending page order via Inventory. See fixtures/cloudflare.json. Include result_info with page, count, total_count and total_pages. Names are normalized to lowercase ASCII and an optional trailing dot is removed. Use punycode for internationalized names. Inconsistent pages and repeated zone names reject the import atomically. Only name and status persist. No API token belongs in this file.

For Namecheap, supply a normalized JSON array of name and ISO expires fields as in fixtures/namecheap.json. This adapter does not accept raw XML. Only inventory is replaced on reimport. Expiration differs from automatic charge date. Confirm the latter separately using a registrar statement and all-in price. Adding a candidate requires owner confirmation. A missing match never deletes a domain.

## Later adapters

| Surface | First permitted test after separate authorization | Additional gate |
|---|---|---|
| Cloudflare | List zones with scoped Zone Read across all expected accounts | Compare counts and delegated zones |
| Namecheap | Sandbox inventory, later production read-only via allowlisted IPv4 | Verify invoices and premium prices |
| Workers / Pages / R2 | Local build and artifact digest | Isolated preview and rollback proof |
| DNS | Compare desired records to snapshot | Owner approval for exact diff |
| Analytics / Analytics Engine | Compare sampled traffic with local synthetic events | Consent and retention assessment |
| Cron / Agents | Replay one event without duplicate effects | Leases, retries and bounded budgets |
| Email | Validate routing rules offline | Verified recipients, quotas and owner opt-in |
| Browser Run / MCP | Inspect allowed capabilities | Read-only isolation, no general execution |
| GitHub | Read-only test workflow | Separate release and deployment permissions |

See RESEARCH_REPORT.md for official sources and costs. No live adapters ship.
