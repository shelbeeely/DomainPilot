# Handoff • paper-foundation

Repository [shelbeeely/DomainPilot](https://github.com/shelbeeely/DomainPilot). Keep private portfolio seeds and real provider exports outside Git. Use a feature branch and run the local tests before opening a pull request.

Read RESEARCH_REPORT.md, DECISIONS.md and SECURITY_AND_FINANCIAL_POLICIES.md first. Start with README.md. See IMPLEMENTATION_PLAN.md for remaining scope. The current build runs deterministic retrieval, no model or live integration. Do not add an environment switch to bypass paper mode.

Verified locally with Python 3.12, 15 unit/API tests, JS syntax checks and a Chromium mobile smoke test. Starlette warns that its httpx test transport is deprecated. Migrate the harness before that compatibility layer is removed. Docker and hosted CI have not been exercised.
