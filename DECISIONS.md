# Decisions • 2026-12-19

1. Local modular monolith, one process, transactional SQLite, FastAPI and same-origin static UI. Adopt managed PostgreSQL before horizontal scaling. See RESEARCH_REPORT.md for tradeoffs.
2. Keep portfolio configuration outside public Git. Import once into a fresh database. Retain reserve obligations even for paused or reclaimed assets until the owner confirms a liability change.
3. Use deterministic evidence matching against dated local records. No model, browser, MCP, network tool or background scheduler is enabled. Each run consumes a bounded lookup. Add paid providers only behind a separate authorization boundary.
4. Use USD cents and balanced journal pairs in a simulation. Missing costs, expired dates and incomplete inventory block spending. No mode flag can enable execution.
5. Generated sites remain local previews. No cookies, tracking pixels or real visitor events. Require a new decision and tests before enabling each integration.
6. Add offline Cloudflare zone reconciliation and Namecheap inventory imports. Only owner-confirmed assets enter the ledger scope. Future transport must remain read-only and account-scoped.

7. Add a standalone offline laboratory for strategy comparisons, synthetic experiments and a static preview. No dashboard automation, execution of model output or connection to the ledger. No financial conclusions from simulated outcomes. For the contrast prototype use [W3C luminance](https://www.w3.org/TR/WCAG22/relative-luminance.html) and [contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), consulted 2026-12-19. Apply the 4.5 threshold before rounding and limit claims to solid sRGB pairs for normal text.

8. Supersede the local-only hosting choice. Make a single Worker, its assets and a named SQLite Durable Object the Cloudflare runtime. Keep Python as an offline reference. Disallow custom routes, zone edits, payment connections and production site publication. Bind optional zone reads, traffic reads and inference independently. Use explicit source allowlists, bounded responses and transactional command checks. Deployments remain manual.

9. Adapt the manager, specialist, workspace and owner inbox pattern from [Don't Be Michael](https://github.com/agentvivekkumar/dontbemichael). Reimplement it for Workers, without importing desktop or CLI code. The attached handoff's local stack is superseded by the owner's Cloudflare-only decision. OpenRouter is an opt-in free-model inference adapter with a fixed endpoint, no tools or paid fallbacks, owner-selected server-side model, bounded workflow turns, and no real payment integration.

10. Adopt [traction-first business viability](BUSINESS_VIABILITY.md) (2026-12-21). Technical feasibility is not market validation. Prioritize evidence, differentiated user value, credible distribution and sustainable contribution over production volume. Existing scores remain hypotheses; implement a separate evidence-linked review and stage gates before significant production commitments. Existing activation and treasury restrictions remain unchanged.
