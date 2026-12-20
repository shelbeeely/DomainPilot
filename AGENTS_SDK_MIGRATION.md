# Cloudflare Agents SDK migration

Status: owner selected Cloudflare Agents SDK on 2026-12-19. Clef 2 is proposed as an optional decision provider; no paid usage or deployment is authorized by this document.

## Architecture

Retain Portfolio Durable Object as the authoritative transactional ledger, policy engine, inventory and owner approval boundary. Add SDK Lifecycle to the existing named SQLite object or isolate agent execution in new named SQLite objects. Do not change existing object identity or rewrite ledger state. Preserve existing missions and notes. Prefer isolated specialist sessions per domain and role. Evaluate Cloudflare's documented Pi durable harness for tool loops; pin compatible versions because its API is experimental. Retain existing manual stepping as fallback until recovery tests pass.

Use general-purpose tool-capable generative models for research, code, copy and synthesis. Use Clef 2 only for typed classifications, rankings and recommendations, not chat completion or tool execution. Prefer native Workers AI binding with @cf/cloudflare/clef-2 and model selector clef-2; OpenRouter cloudflare/clef-2 is an alternative using its Decisions API, not the existing chat adapter. Do not bypass the free-only OpenRouter chat policy.

## Staged work

1. Install and pin agents and compatible optional harness dependencies, regenerate lockfile, verify nodejs_compat, local tests and dry run. Introduce SDK Lifecycle without altering public routes, ledger or account activation.
2. Implement durable jobs and recovery using idempotency keys, lease reconciliation, transactional state changes and stop checks before and after every tool call. Migrate scheduling without duplicate Cron processing. Verify eviction, replay, cancellation and isolated agent state.
3. Add read-only role-scoped search/fetch tools and MCP allowlists. Treat retrieved content as untrusted data, enforce network and data egress bounds. Research agents must retain source URLs, retrieval time, evidence and contradictions. No shell, credentials or mutation authority by default.
4. Implement a separate Clef 2 adapter with strict typed question and output validation; fixed option sets, finite probabilities, abstention and bounded state. Start in shadow mode with labeled fixtures. Evaluate routing, evidence relevance, content quality, screenshot review and experiment triage. A probability never authorizes expenditure, publication or access. Missing or malformed output fails closed; thresholds must be calibrated.
5. Budget: native and OpenRouter list $0.24/M input tokens, no output charge as of 2026-12-19; media tokenization and other services cost separately. Track AI consumption against existing owner controls; default disabled, require explicit activation and provider limits, no paid fallback. Do not connect payment methods. Verify actual quota and billing before any live call.
6. Gate launch on tests for existing Python/Worker behavior, auth, ledger invariants, no duplicate jobs, cross-domain isolation, mocked model and MCP failures, budget exhaustion, stop/reclaim, and Worker dry run. Keep deployment separate.

## Sources

- https://developers.cloudflare.com/agents/getting-started/add-to-existing-project/
- https://developers.cloudflare.com/agents/
- https://developers.cloudflare.com/workers-ai/models/clef-2/
- https://developers.cloudflare.com/workers-ai/concepts/decision-models/
- https://openrouter.ai/cloudflare/clef-2

This document records the migration design, not a completed SDK integration.

## Inference gateway implementation

`cloud/inference.js` reserves the documented full context window before native AI calls. Legacy research uses this gateway. Clef Flash/2 binary evidence relevance is implemented as an internal advisory function, not yet wired into missions. Unknown usage retains the estimated charge; failed calls retain unresolved reservations. `ENABLE_AI=on` and `AI_FREE_CONFIRMED=yes` are required after independently verifying account plan, no paid billing routes and external usage. These flags are an operator attestation, not proof of account entitlement. No AI binding or live deployment is activated by this change. Sources: https://developers.cloudflare.com/workers-ai/platform/pricing/ and https://developers.cloudflare.com/workers-ai/concepts/decision-models/ .
