# Agent office

The Team view implements the manager-led workflow inspired by [Don't Be Michael](https://github.com/agentvivekkumar/dontbemichael). The fifteen-minute-offset hourly Cron can optionally advance one job. Manual stepping is the default.

## Configuration

In cloud/wrangler.jsonc, keep ENABLE_OPENROUTER and TEAM_AUTO off until you are ready to share domain strategy and evidence with OpenRouter. Create a dedicated OpenRouter key with a provider-enforced spending cap. Review model/provider data retention and free-tier eligibility. Set the server-side secret with `npx wrangler secret put OPENROUTER_API_KEY` after authorizing deployment, then enable ENABLE_OPENROUTER. For local development use an ignored .dev.vars file. Never commit a key.

OPENROUTER_MODEL defaults to openrouter/free. An explicit model ID ending in :free may also be configured. Paid models are rejected. Requests set zero prompt, completion and request price ceilings, reject redirects, disable provider fallback and request data-collection denial. Provider availability varies. Failure stops the mission instead of silently choosing a paid model. Unexpected reported cost stops API use. These protections do not constitute a guarantee against provider charges. The provider-side cap remains essential. No billing account, top-up or payment credentials are connected.

## Workflow

- Submit a domain-specific objective to the Portfolio Manager. The confirmation authorizes sending the bounded objective, domain strategy, source excerpts, role notes and team reports to OpenRouter.
- The manager selects one to four distinct available specialists from the 13 roles. The backend validates assignments before queueing.
- Each specialist sees its own question, ranked domain evidence and its own bounded role/domain notes. Reports cite only supplied evidence IDs and record assumptions, recommendation and risk. Source retrieval remains available in Research; agents do not yet autonomously browse or execute tools.
- The manager synthesizes successful reports into one reviewable proposal. Needs you records accept/reject without executing recommendations.
- A mission allows at most six calls including planning and synthesis. The portfolio allows twelve attempts per rolling day. Each call has a 45-second deadline, an output token cap and bounded input and response bytes. A failed or abandoned call fails closed. No automatic retry. Cron, if enabled, advances one eligible mission step per hour.
- Owner cancellation, domain reclaim, API stop, global stop and role pause protect commits. In-flight calls can finish externally. Reclaim includes mission reports and notes in the export. Notes are model-generated and untrusted.

The model receives no provider credentials, treasury or payment authority, registrar access, shell, deployment access or tools. It cannot publish or mutate DNS. Accepting a report does not approve a business strategy or expense. Existing deterministic application policies remain separately enforced.

## Verification

Run `cd cloud && npm test`. Tests use an intercepted OpenRouter response service and real local Durable Object storage. No live OpenRouter call, account activation or deployment has been performed. The existing databases migrate forward from version 1 to 2. Check PROGRESS.md for remaining live verification and independent research work.
