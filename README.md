# DomainPilot

Cloudflare-hostable domain portfolio workbench with read-only discovery, research tasks, strategy reviews, private page drafts and a simulated treasury. **Real payments are disconnected.** The console uses a separate workers.dev endpoint. There are no DNS writes, registrar operations or public site deployments.

**[Progress checklist](PROGRESS.md) · [Cloudflare setup](CLOUDFLARE.md) · [Research](RESEARCH_REPORT.md) · [Decisions](DECISIONS.md)**

[Agent office and OpenRouter setup](AGENT_OFFICE.md)

## Primary runtime

Use Node 24 for development. The deployed runtime is Workers, Static Assets and a SQLite Durable Object. No additional server is needed.

```sh
cd cloud
npm ci
npm test
npm run check
```

See [Cloudflare setup](CLOUDFLARE.md) for a local key, private portfolio import, optional Cloudflare secrets and activation gates. The test workflow only builds and verifies. No real account is connected automatically.

## Optional Python reference

The original offline implementation remains available for comparison. It has separate storage, no live providers and fewer dashboard features.

Use Python 3.12 from this directory. These commands work in Bash, including WSL.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
export DP_OWNER="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
# Optional before first launch, with your private file outside the repository
# export DP_SEED="$HOME/Downloads/DomainPilot-portfolio.json"
printf '%s\n' "$DP_OWNER"
uvicorn pilot.app:factory --factory --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000 and paste the locally printed access key. Keep it private. Set DP_VIEWER to a separate random key for read-only access to all records. Restarting with a new key rotates access. No .env loader in native mode. Docker Compose reads .env or exported variables. With DP_OWNER set, run `docker compose up --build` for a named volume and loopback port. Docker uses its own database. Never expose this server publicly.

The default seed contains two example domains. A seed initializes an empty database only. To try another portfolio keep the first database and set `DP_DB=data/second.sqlite` in the native environment. Keep private files, API exports, receipts and local backups outside Git.

## First session

1. Open Inventory. Load fixtures/cloudflare.json and fixtures/namecheap.json in the demo. Compare exact names, including candidates. An imported zone cannot establish ownership.
2. Record the actual next charge date, total USD cents and a nonsecret reference for each obligation. Unknown or past dates block the paper budget. Test with synthetic future records in a disposable database.
3. Add an evidence summary under Research. Queue a question containing a matching term, run it, then delegate a narrower question to a different role. Reports contain source data, never executable instructions.
4. Test Treasury with a simulated capital entry and a unique reference. Quote an expense. All entries are fictional, including receipts. Test Controls and export a workspace. Reclaim permanently freezes that local workspace.
5. Open prototypes/contrast/index.html directly to try an isolated product concept. It uses local files only.

## Development

Run `python -m unittest -v` and `node --check web/app.js`. For the optional end-to-end check install Playwright with `python -m pip install playwright`, then `python -m playwright install chromium` and `python scripts/browser_smoke.py`. CHROME may point to an existing Chromium binary. Use a new migration for schema changes, a feature branch and review. CI has no deployment job.

Read [the handoff](CODEX_HANDOFF.md) for scope, open gaps and next steps. [Acceptance criteria](ACCEPTANCE_CRITERIA.md) distinguish verified behavior from future gates.
