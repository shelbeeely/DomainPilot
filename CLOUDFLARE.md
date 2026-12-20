# Cloudflare runtime

The dashboard, API, SQLite storage, cron handler and optional model inference run on Cloudflare. No Python service, VPS, external database, Docker host or GitHub runtime is required. GitHub is used for source and tests. Explicit repository searches and documentation reads contact their respective publishers. There is no payment connection.

## Local verification

Use Node 24 and npm. Run from the repository root.

```sh
cd cloud
npm ci
npm test
npm run check
```

The last command performs a deployment dry run. For a fresh local login generate an owner key once, keep it private, then start the local Worker.

```sh
umask 077
test -e .dev.vars || node -e 'console.log("DP_OWNER="+require("node:crypto").randomBytes(32).toString("hex"))' > .dev.vars
cat .dev.vars
npm run dev
```

Use the URL Wrangler prints. Never paste your access key into a research question. The Worker rejects missing or short owner keys and duplicate viewer keys. Both roles can read all portfolio data. Only the owner can submit commands. Keep .dev.vars and provider files out of Git.

## Isolation and activation

No CI step deploys. Review account, billing plan and existing Workers before an owner-approved deployment. Prefer an isolated Free account for the console. Choose a unique unused Worker name in cloud/wrangler.jsonc. Never reuse a Worker attached to an existing site. Use only workers.dev and leave custom domains, routes and preview URLs disabled. The console requires no changes to DNS records, nameservers, email routing, proxied status, registrations or origin servers. The public shell contains no private seed. Before exposing sensitive data, gate access with MFA and address the open security checklist.

After separate approval, from cloud/ authenticate Wrangler to the intended account, verify with `npx wrangler whoami`, then run `npx wrangler deploy` for the new isolated Worker. Initially its API will return 503. Use `npx wrangler secret put DP_OWNER` with a new high-entropy secret of at least 32 characters. Optionally set a distinct DP_VIEWER. Never place a deployment token in a Worker binding. Keep the Durable Object binding, class and object name stable across upgrades. Changing them can make stored data appear absent.

| Optional capability | Configuration | Scope |
|---|---|---|
| Inventory | CF_ZONE_READ secret | Zone Read only for selected zones. No DNS Edit. |
| Sampled traffic | CF_ANALYTICS_READ secret | Analytics Read only for selected zones. Requires live inventory match. |
| AI assistance | Add top-level `"ai":{"binding":"AI"}` and set ENABLE_AI to `"on"` after approval | Up to three confirmed reviews per 24-hour window. No tools. |
| Scheduler | AUTO_RUN set to `"on"` | Minute 17 of each hour, one local evidence lookup, no inference or publication. |

For optional Cloudflare secrets use the same Wrangler secret command with the indicated name. Keep AI unbound during local tests. Check quotas first. Paid plans and other workloads may incur usage charges even when the application lacks payment processing. Native secrets are never returned by the dashboard. The API stop blocks provider reads and model reviews. Global stop blocks work while preserving controls, export and reclaim. In-flight reads can finish externally, but a stop or reclaim prevents committing their results.

## First run

1. Open Inventory and import the private JSON portfolio or example.json. Import once. A duplicate aborts the batch. Never upload a token export. For Cloudflare use Refresh zones after configuring read access. Only an explicit ownership confirmation adds a discovered name.
2. A zone is not proof of registration. Reconcile a normalized Namecheap export and record renewal charge dates, references and totals. Losing a match never removes an asset. Replacing the live zone inventory with a file clears analytics identifiers until the next live refresh.
3. Add evidence and run a scoped task. A documentation read sends a GET to a listed public host with no credentials or redirects. Check usage rights before fetching. GitHub search sends only the public query after confirmation. Treat excerpts and model summaries as untrusted. Search uses the most recent 250 matching-workspace records. Team review assigns up to four child tasks.
4. In Studio, enter ratings and a proposed business. Accept the proposal in Portfolio before drafting a page. HTML downloads are private noindex previews. No live site, visitor collection or production deployment is created.
5. Use Treasury only for hypothetical entries. Experiment costs and revenue are simulated and kept out of the journal. Traffic counts are sampled request estimates, not unique visitors or receipts.

## Limits

One private portfolio per Worker. Dashboard lists cap at 1,000 rows per category and 100 audit entries. Zone sync caps at 20 pages of 50. The API accepts JSON with Content-Length up to 1 MiB. The prototype is intended for small workspaces. Reclaim freezes a workspace permanently and retains its renewal obligation. No live deployment credentials exist to revoke. Export each domain before changes. Exports do not replace a tested database backup. Cloudflare storage is separate from any previous local Python database.
