const $ = (id) => document.getElementById(id);
const escapeHTML = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const money = (n) =>
  n == null
    ? "Unknown"
    : (n / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
let key = "",
  data,
  tab = "Portfolio";
const tabs = [
  "Portfolio",
  "Inventory",
  "Research",
  "Treasury",
  "Controls",
  "Audit",
  "Studio",
  "Team",
];
const button = (label, action, id = "", css = "") =>
  `<button class="${css}" data-act="${action}" data-id="${escapeHTML(id)}">${escapeHTML(label)}</button>`;
const field = (label, name, type = "text", extra = "") =>
  `<label>${label}<input required name="${name}" type="${type}" ${extra}></label>`;
const select = (name, label, list) =>
  `<label>${label}<select name="${name}">${list.map((i) => `<option>${escapeHTML(i)}</option>`).join("")}</select></label>`;
const domain = () =>
  select(
    "domain",
    "Workspace",
    data.domains.filter((d) => d.status === "active").map((d) => d.name),
  );
const form = (action, body, label, id = "") =>
  `<form data-act="${action}" data-id="${escapeHTML(id)}">${body}<button>${label}</button></form>`;
const numeric = (label, name) =>
  field(label, name, "number", 'min="1" step="1"');
const stats = (items) =>
  '<div class="stats">' +
  Object.entries(items)
    .map(
      ([label, v]) => `<div class="stat">${label}<b>${escapeHTML(v)}</b></div>`,
    )
    .join("") +
  "</div>";
async function api(body) {
  const r = await fetch(body ? "/api/command" : "/api/state", {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await r.json();
  if (!r.ok)
    throw Error(
      typeof result.detail === "string"
        ? result.detail
        : "Check required fields and amounts",
    );
  return result;
}
function report(error) {
  $("notice").textContent = error.message;
}
async function refresh() {
  data = await api();
  document.querySelector("header small").textContent = data.features
    ? "CLOUDFLARE · PAYMENTS OFF"
    : "PAPER MODE";
  if (data.features && !data.domains.length && tab === "Portfolio")
    tab = "Inventory";
  $("login").hidden = true;
  $("workspace").hidden = $("logout").hidden = false;
  render();
}
$("login").onsubmit = async (e) => {
  e.preventDefault();
  key = $("token").value;
  $("token").value = "";
  $("notice").textContent = "";
  try {
    await refresh();
  } catch (error) {
    report(error);
  }
};
$("logout").onclick = () => location.reload();
function portfolio() {
  const t = data.treasury;
  return (
    stats({
      Domains: data.domains.length,
      "Paper cash": money(t.cash),
      "Reserve due": money(t.reserve),
      "Free cash": money(t.free),
    }) +
    `<p>${t.unknown ? t.unknown + " renewal records need attention. Discretionary spending is blocked." : "Review your reserve before simulating expenses."}</p>` +
    data.domains
      .map((d) => {
        const n = escapeHTML(d.name);
        const entries = data.journal.filter((j) => j.domain === d.name);
        const receipts = entries
          .filter((j) => j.credit === "settled")
          .reduce((a, j) => a + j.cents, 0);
        const costs = entries
          .filter((j) => j.credit === "cash")
          .reduce((a, j) => a + j.cents, 0);
        return `<article><div class="row"><div><small>${d.status.toUpperCase()} · ${d.approved ? "ACCEPTED IN PAPER" : "HYPOTHESIS"}</small><h2>${n}</h2></div><div>${d.due || "Date unknown"} · ${money(d.cost)}</div></div>
 <strong>${escapeHTML(d.idea)}</strong><p>${escapeHTML(d.model)} · ${escapeHTML(d.test)}</p>
 <p>Paper receipts ${money(receipts)} · Costs ${money(costs)} · Net ${money(receipts - costs)}</p>
 ${traffic(d)}
 <div class="row">${button("Export", "export", n)}${d.status === "reclaimed" ? "" : button(d.status === "active" ? "Pause" : "Resume", "pause", n) + (!d.approved ? button("Accept strategy", "approve", n) : "") + button("Reclaim", "reclaim", n, "warn")}</div>
 ${d.status === "reclaimed" ? "" : "<details><summary>Record renewal</summary>" + form("renewal", field("Next charge", "due", "date") + numeric("All-in USD cents", "cents") + field("Evidence reference", "ref"), "Save", n) + "</details>"}</article>`;
      })
      .join("")
  );
}
function inventory() {
  const names = new Set(
    [...data.domains, ...data.inventory].map((r) => r.name),
  );
  return (
    (data.features
      ? "<p>Zone discovery is read-only. Confirm domain ownership before adding an asset. No DNS records are changed.</p>" +
        (data.features.zones
          ? button("Refresh Cloudflare zones", "sync")
          : "<p>Zone read token not configured. Import response files below.</p>") +
        form(
          "seed",
          field("Private portfolio · JSON", "file", "file", 'accept=".json"'),
          "Import portfolio",
        )
      : "<p>Offline inventory files only.</p>") +
    ["cloudflare", "namecheap"]
      .map((source) =>
        form(
          source,
          field(
            source === "cloudflare"
              ? "Cloudflare zone pages · JSON"
              : "Namecheap normalized inventory · JSON",
            "file",
            "file",
            'accept=".json"',
          ),
          "Import",
        ),
      )
      .join("") +
    [...names]
      .map(
        (n) =>
          `<article><strong>${escapeHTML(n)}</strong><p>${["cloudflare", "namecheap"].map((s) => s + " · " + escapeHTML(data.inventory.find((i) => i.source === s && i.name === n)?.detail || "No match")).join(" / ")}</p>${data.domains.some((d) => d.name === n) ? "In portfolio" : button("Confirm ownership", "adopt", n)}</article>`,
      )
      .join("")
  );
}
function research() {
  const agents = select("key", "Assigned role", Object.keys(data.roles));
  return (
    (data.features
      ? "<p>Review collected evidence · 24-hour tasks · Hourly processing " +
        (data.features.auto ? "on" : "off") +
        "</p><details><summary>Collect a documentation excerpt</summary><p>" +
        escapeHTML(data.sources.join(", ")) +
        "</p>" +
        form(
          "retrieve",
          domain() + field("Approved HTTPS page", "url", "url"),
          "Retrieve",
        ) +
        "</details><details><summary>Search public GitHub projects</summary><p>Only the query is sent to GitHub. Keep private information out.</p>" +
        form(
          "repositories",
          domain() + field("Public query", "text"),
          "Collect results",
        ) +
        "</details>"
      : "<p>Local evidence only · One lookup per task · 24-hour deadline</p>") +
    form(
      "assign",
      domain() +
        agents +
        field("Research question", "text") +
        select("budget", "Max sources", [3, 5, 10]),
      "Queue",
    ) +
    data.tasks
      .map(
        (
          t,
        ) => `<article><small>#${t.id} · ${escapeHTML(t.domain)} · ${t.state}${t.parent ? " · From #" + t.parent : ""}</small><h2>${escapeHTML(t.question)}</h2><p>${escapeHTML(t.agent)}</p>
 ${t.state === "queued" ? button("Run local search", "run", t.id) : t.report ? (data.features && !data.tasks.some((x) => x.parent === t.id) ? button("Request team review", "reviewTeam", t.id) : "") + (data.features?.ai && !JSON.parse(t.report).analysis ? button("Review with Workers AI", "analyze", t.id) : "") + "<pre>" + escapeHTML(JSON.stringify(JSON.parse(t.report), null, 2)) + "</pre>" + form("delegate", agents + field("Follow-up question", "text"), "Delegate", t.id) : ""}</article>`,
      )
      .join("") +
    "<details><summary>Add a source</summary>" +
    form(
      "evidence",
      domain() +
        field("HTTPS URL", "url", "url") +
        field("Retrieved", "retrieved", "date") +
        field("Evidence summary", "text") +
        select("kind", "Type", ["observation", "estimate", "hypothesis"]) +
        select("confidence", "Confidence", ["low", "medium", "high"]),
      "Save",
    ) +
    '</details><h2>Knowledge base</h2><input id="filter" placeholder="Search evidence" aria-label="Search evidence"><div id="feed">' +
    data.evidence
      .map(
        (e) =>
          `<article><small>${escapeHTML(e.domain)} · ${escapeHTML(e.retrieved)} · ${escapeHTML(e.kind)} · ${escapeHTML(e.confidence)}</small><p>${escapeHTML(e.summary)}</p>${escapeHTML(e.url)}</article>`,
      )
      .join("") +
    "</div>"
  );
}
const categories = [
  "service",
  "hosting",
  "subscription",
  "api",
  "advertising",
  "recurring",
  "domain",
];
function treasury() {
  const t = data.treasury;
  return (
    stats({
      "Funding target": "$50.00",
      "Simulated cash": money(t.cash),
      "Monthly spend": money(Object.values(t.spent).reduce((a, b) => a + b, 0)),
      "Free cash": money(t.free),
    }) +
    "<p>No real deposits or revenue recorded. All amounts below are simulated. Domain purchases are quote-only.</p>" +
    form(
      "ledger",
      domain() +
        select("action", "Entry", ["quote", "fund", "receipt", "expense"]) +
        select("key", "Expense type", categories) +
        numeric("USD cents", "cents") +
        field("Unique reference", "ref") +
        '<label>New renewal ¢ (domain)<input name="future" type="number" min="1"></label>',
      "Simulate",
    ) +
    data.journal
      .map(
        (j) =>
          `<article>${escapeHTML(j.at)} · ${escapeHTML(j.ref)} · ${escapeHTML(j.domain || "Portfolio")}<h2>${money(j.cents)}</h2>Debit ${escapeHTML(j.debit)} / Credit ${escapeHTML(j.credit)}</article>`,
      )
      .join("")
  );
}
function controls() {
  return (
    "<p>Live payments, publishing, monetization and registrar writes are permanently disabled.</p>" +
    ["global", ...categories, ...Object.keys(data.roles)]
      .map(
        (k) =>
          `<article class="row">${escapeHTML(k)}${button(data.stops[k] ? "Resume" : "Stop", "stop", k, data.stops[k] ? "" : "warn")}</article>`,
      )
      .join("")
  );
}
function render() {
  $("tabs").innerHTML = tabs
    .filter((t) => !["Studio", "Team"].includes(t) || data.features)
    .map((t) => button(t, "tab", t, t === tab ? "current" : ""))
    .join("");
  $("view").innerHTML =
    `<h1>${tab}</h1>` +
    (data.stops.global ? "<p>Global stop active</p>" : "") +
    [
      portfolio,
      inventory,
      research,
      treasury,
      controls,
      () =>
        data.audit
          .map(
            (a) =>
              `<article><small>${escapeHTML(a.at)} UTC · ${escapeHTML(a.actor)}</small><h2>${escapeHTML(a.action)}</h2>${escapeHTML(a.detail)}</article>`,
          )
          .join(""),
      studio,
      teamOffice,
    ][tabs.indexOf(tab)]();
  if ($("filter"))
    $("filter").oninput = (e) => {
      for (const row of $("feed").children)
        row.hidden = !row.textContent
          .toLowerCase()
          .includes(e.target.value.toLowerCase());
    };
  if (data.role === "viewer")
    $("view")
      .querySelectorAll("button")
      .forEach((b) => (b.disabled = true));
}
async function send(c) {
  $("notice").textContent = "";
  if (
    [
      "reclaim",
      "teamStart",
      "teamStep",
      "teamCancel",
      "teamDecision",
      "seed",
      "analyze",
      "repositories",
      "strategy",
      "adopt",
      "approve",
      "expense",
      "fund",
      "receipt",
      "quote",
    ].includes(c.action)
  ) {
    if (
      !confirm(
        c.action === "teamStart"
          ? "Allow this objective, domain strategy, selected evidence and agent notes to be sent to OpenRouter for up to six free-model calls?"
          : c.action === "teamStep"
            ? "Run the next OpenRouter agent with scoped context?"
            : c.action === "teamCancel" || c.action === "teamDecision"
              ? "Record your decision? No external action will execute."
              : c.action === "repositories"
                ? "Send this public query to GitHub? " + c.text
                : c.action === "analyze"
                  ? "Send matched excerpts to Workers AI for one metered review?"
                  : c.action === "reclaim"
                    ? "Freeze " +
                      c.domain +
                      " permanently and download its snapshot?"
                    : "Confirm paper action · " +
                      c.action +
                      " · " +
                      (c.domain || "portfolio") +
                      (c.cents ? " · " + money(c.cents) : ""),
      )
    )
      return;
    c.confirm = true;
  }
  const { result } = await api(c);
  if (["export", "reclaim"].includes(c.action)) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    a.download = c.domain + "-export.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  await refresh();
  $("notice").textContent =
    result?.decision ||
    (data.features ? "Saved in Cloudflare workspace" : "Saved locally");
}
$("workspace").onclick = (e) => {
  const { act, id } = e.target.dataset;
  if (!act || e.target.tagName !== "BUTTON") return;
  if (act === "tab") {
    tab = id;
    $("notice").textContent = "";
    render();
    return;
  }
  let c = { action: act, domain: id };
  if (act === "stop") c = { action: act, key: id, stopped: !data.stops[id] };
  if (act === "pause")
    c.stopped = data.domains.find((d) => d.name === id).status === "active";
  if (act === "sync") c = { action: act };
  if (["teamStep", "teamCancel", "teamAccept", "teamReject"].includes(act)) {
    const m = data.missions.find((x) => x.id === Number(id));
    c = { action: act, domain: m.domain, task: m.id };
    if (act === "teamAccept" || act === "teamReject") {
      c.action = "teamDecision";
      c.key = act === "teamAccept" ? "accept" : "reject";
    }
  }
  if (act === "download") return downloadDraft(id);
  if (act === "rollback")
    c = {
      action: act,
      domain: data.experiments.find((x) => x.id === Number(id)).domain,
      task: Number(id),
    };
  if (act === "run" || act === "analyze" || act === "reviewTeam") {
    c.task = Number(id);
    c.domain = data.tasks.find((t) => t.id === c.task).domain;
  }
  send(c).catch(report);
};
$("workspace").onsubmit = async (e) => {
  e.preventDefault();
  const { act, id } = e.target.dataset;
  const c = { action: act, ...Object.fromEntries(new FormData(e.target)) };
  try {
    if (act === "renewal") c.domain = id;
    if (act === "strategy") {
      c.ratings = {};
      for (const f of data.factors) {
        c.ratings[f] = Number(c[f]);
        delete c[f];
      }
    }
    if (act === "close") {
      c.task = Number(id);
      c.domain = data.experiments.find((x) => x.id === c.task).domain;
      for (const arm of ["control", "variant"]) {
        c[arm] = {};
        for (const metric of metrics) {
          c[arm][metric] = Number(c[arm + metric]);
          delete c[arm + metric];
        }
      }
    }
    if (act === "delegate") {
      c.action = "assign";
      c.task = Number(id);
      c.domain = data.tasks.find((t) => t.id === c.task).domain;
    }
    if (c.file) {
      c.records = JSON.parse(await c.file.text());
      delete c.file;
    }
    for (const k of ["budget", "future", "cents"])
      if (c[k]) c[k] = Number(c[k]);
      else delete c[k];
    await send(c);
  } catch (error) {
    report(error);
  }
};

function traffic(d) {
  if (!data.features) return "";
  const r = data.traffic.find((x) => x.domain === d.name);
  return (
    (r
      ? "<p>Estimated edge requests · " +
        r.requests +
        " in 24 hours ending " +
        escapeHTML(r.end) +
        "</p>"
      : "") +
    (data.features.analytics && d.status === "active"
      ? button("Read traffic", "traffic", d.name)
      : "")
  );
}
const metrics = ["sessions", "conversions", "received", "refunds", "cost"];
function studio() {
  return (
    "<p>Evaluate a business, approve it in Portfolio, then create a private preview. All experiment figures are synthetic USD cents.</p>" +
    "<details><summary>Evaluate a strategy</summary><p>Rate each factor from 1 to 5. Higher is better. Saving replaces the proposal and clears previous approval and draft.</p>" +
    form(
      "strategy",
      domain() +
        field("Proposed use", "idea") +
        field("Business model", "model") +
        field("Validation test", "text") +
        data.factors.map((f) => select(f, f, [1, 2, 3, 4, 5])).join(""),
      "Save assessment",
    ) +
    "</details>" +
    data.strategies
      .map(
        (s) =>
          "<article>" +
          escapeHTML(s.domain) +
          " · " +
          escapeHTML(s.idea) +
          " · " +
          s.score.toFixed(1) +
          "/100</article>",
      )
      .join("") +
    "<details><summary>Build an offline page</summary><p>Enter one line per entry for directories. Tool descriptions are previews only.</p>" +
    form(
      "draft",
      domain() +
        select("kind", "Format", ["guide", "directory", "tool"]) +
        field("Title", "idea") +
        '<label>Original content<textarea name="text" required maxlength="2000"></textarea></label>',
      "Generate draft",
    ) +
    "</details>" +
    data.drafts
      .map(
        (d) =>
          "<article>" +
          escapeHTML(d.domain) +
          " · " +
          escapeHTML(d.headline) +
          " " +
          button("Download HTML", "download", d.domain) +
          "</article>",
      )
      .join("") +
    "<details><summary>Start a simulated experiment</summary>" +
    form(
      "experiment",
      domain() +
        field("Hypothesis", "text") +
        numeric("Cost ceiling ¢", "cents"),
      "Create",
    ) +
    "</details>" +
    data.experiments
      .map(
        (x) =>
          "<article><small>" +
          escapeHTML(x.domain) +
          " · " +
          escapeHTML(x.state) +
          "</small><h2>" +
          escapeHTML(x.hypothesis) +
          "</h2><p>Budget " +
          money(x.budget) +
          "</p>" +
          (x.state === "active"
            ? form(
                "close",
                ["control", "variant"]
                  .map(
                    (arm) =>
                      "<fieldset><legend>" +
                      arm +
                      "</legend>" +
                      metrics
                        .map((m) =>
                          field(m, arm + m, "number", 'min="0" step="1"'),
                        )
                        .join("") +
                      "</fieldset>",
                  )
                  .join(""),
                "Close and compare",
                x.id,
              ) + button("Stop experiment", "rollback", x.id)
            : "<pre>" + escapeHTML(x.report) + "</pre>") +
          "</article>",
      )
      .join("")
  );
}
function downloadDraft(name) {
  const d = data.drafts.find((d) => d.domain === name);
  const title = escapeHTML(d.headline),
    lines = d.description.split("\n").map(escapeHTML);
  const content =
    d.kind === "directory"
      ? "<ul>" + lines.map((x) => "<li>" + x + "</li>").join("") + "</ul>"
      : lines.map((x) => "<p>" + x + "</p>").join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title><style>body{margin:8vh auto;width:min(90%,740px);font:18px/1.6 system-ui;color:#163c34;background:#f4f5ed}h1{font: bold 2.5em/1.1 Georgia}li{padding:1em;border-bottom:1px solid}</style></head><body><main><small>PRIVATE DRAFT · ${escapeHTML(d.kind)}</small><h1>${title}</h1>${content}</main></body></html>`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  link.download = name + "-draft.html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

function teamOffice() {
  const f = data.features,
    missions = data.missions || [],
    jobs = data.teamJobs || [];
  return (
    "<p>OpenRouter · " +
    escapeHTML(f.routerModel) +
    " · " +
    (f.openrouter ? "Connected in configuration" : "Not configured") +
    " · " +
    (f.teamAuto ? "Hourly automatic steps" : "Manual steps") +
    "</p>" +
    "<h2>Ask the portfolio manager</h2>" +
    (f.openrouter
      ? form(
          "teamStart",
          domain() + field("Objective", "text", "text", 'maxlength="500"'),
          "Brief team",
        )
      : "<p>Configure the server-side OpenRouter key and enable the provider to start. No API key is entered here.</p>") +
    "<h2>Needs you</h2>" +
    (missions
      .filter((m) => m.status === "review")
      .map((m) => {
        const summary = jobs.find(
          (j) => j.mission === m.id && j.phase === "synthesize",
        );
        return (
          "<article><strong>" +
          escapeHTML(m.domain) +
          " · " +
          escapeHTML(m.objective) +
          "</strong><pre>" +
          escapeHTML(JSON.stringify(JSON.parse(summary.report), null, 2)) +
          "</pre>" +
          button("Accept report", "teamAccept", m.id) +
          button("Reject report", "teamReject", m.id) +
          "</article>"
        );
      })
      .join("") || "<p>No reports awaiting review.</p>") +
    '<h2>Agent team</h2><div class="team-grid">' +
    Object.entries(data.roles)
      .map(([role, scope]) => {
        const assigned = jobs.filter((j) => j.role === role),
          notes = (data.agentNotes || []).filter((x) => x.role === role);
        return (
          "<article><strong>" +
          escapeHTML(role) +
          "</strong><p>" +
          escapeHTML(scope) +
          "</p><small>" +
          (data.stops[role]
            ? "Paused"
            : assigned.some((j) => j.status === "running")
              ? "Working"
              : assigned.some((j) => j.status === "queued")
                ? "Queued"
                : "Idle") +
          " · " +
          notes.length +
          " notes</small><details><summary>Workspace notes</summary>" +
          notes
            .map(
              (n) =>
                "<p>" +
                escapeHTML(n.domain) +
                " · " +
                escapeHTML(n.note) +
                "</p>",
            )
            .join("") +
          "</details></article>"
        );
      })
      .join("") +
    "</div><h2>Task board</h2>" +
    missions
      .map(
        (m) =>
          "<article><small>" +
          escapeHTML(m.status) +
          " · " +
          escapeHTML(m.domain) +
          " · " +
          m.calls +
          "/6 calls</small><h3>" +
          escapeHTML(m.objective) +
          "</h3>" +
          (["queued", "running", "blocked"].includes(m.status)
            ? button("Run next agent", "teamStep", m.id) +
              button("Cancel mission", "teamCancel", m.id)
            : m.status === "review"
              ? button("Cancel mission", "teamCancel", m.id)
              : "") +
          jobs
            .filter((j) => j.mission === m.id)
            .sort((a, b) => a.id - b.id)
            .map(
              (j) =>
                "<details><summary>" +
                escapeHTML(j.role) +
                " · " +
                escapeHTML(j.phase) +
                " · " +
                escapeHTML(j.status) +
                "</summary><p>" +
                escapeHTML(j.question) +
                "</p><small>" +
                escapeHTML(j.model || "") +
                " " +
                escapeHTML(j.usage || "") +
                "</small><pre>" +
                escapeHTML(
                  j.report
                    ? JSON.stringify(JSON.parse(j.report), null, 2)
                    : "Pending",
                ) +
                "</pre></details>",
            )
            .join("") +
          "</article>",
      )
      .join("")
  );
}
