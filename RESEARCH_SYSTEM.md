# Research workflow

> The following describes the original offline reference and initial plan. See [Cloudflare runtime](CLOUDFLARE.md) and the [progress checklist](PROGRESS.md) for current behavior and limitations.

Assign a question, workspace, role and source cap from 1 to 10. A task expires after 24 hours and supports one local lookup. Ten runs per rolling minute across roles. The Search protocol accepts a domain, question and result limit. LocalIndex ranks overlap of words of at least three characters. Results include dated URLs, summaries, confidence and observation, estimate or hypothesis labels. There is no semantic inference. Empty results request more evidence.

A report copies matched evidence so later edits cannot silently change it. Multiple different summaries of one URL trigger review. This heuristic cannot resolve contradictions across sources. Delegation preserves parent and domain and requires a different role. The knowledge base filter searches across the portfolio. Task lookup is restricted to its own domain and shared rows.

For live tools require allowlisted destinations, publisher terms, redirects checked at each hop, DNS and private address filtering, time and byte caps, approved source types, account budgets and isolated browser sessions. Candidate tools include search, documentation, crawl, browser, GitHub analysis, trend and pricing readers. None is connected. Retrieved instructions must remain inert. Compare at least two independent sources for high-impact judgments, document conflicts and ask the owner to resolve uncertainty.
