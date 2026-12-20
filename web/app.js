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
    "<p>Import local response files. No provider connection. Review unmatched zones before adding them.</p>" +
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
    "<p>Local evidence only · One lookup per task · 24-hour deadline</p>" +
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
 ${t.state === "queued" ? button("Run local search", "run", t.id) : t.report ? "<pre>" + escapeHTML(JSON.stringify(JSON.parse(t.report), null, 2)) + "</pre>" + form("delegate", agents + field("Follow-up question", "text"), "Delegate", t.id) : ""}</article>`,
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
        c.action === "reclaim"
          ? "Freeze " + c.domain + " permanently and download its snapshot?"
          : "Confirm paper action · " +
              c.action +
              " · " +
              c.domain +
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
  $("notice").textContent = result?.decision || "Saved locally";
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
  if (act === "run") {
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
