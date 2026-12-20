import { BodyTooLarge, readBoundedJSON } from "./request-body.js";
import { researchBinding } from "./inference.js";
import { resourceMigration, resourceState } from "./resources.js";
import { DurableObject } from "cloudflare:workers";
import * as team from "./team.js";
import { enabled as routerEnabled, modelFor } from "./openrouter.js";
import { schema, roles } from "./schema.js";
import {
  requireThat as check,
  clean,
  nameOf,
  checkedURL,
  zoneRows,
  listZones,
  analytics,
  readSource,
  analyze,
  sources,
  searchRepos,
} from "./providers.js";

const categories = [
  "service",
  "subscription",
  "hosting",
  "api",
  "advertising",
  "recurring",
  "domain",
];
const factors = [
  "Demand",
  "Competitive gap",
  "Search",
  "Revenue",
  "Affordability",
  "Maintenance ease",
  "Simplicity",
  "Speed",
  "Domain fit",
  "Brand fit",
  "Compliance",
  "Diversification",
];
const now = () => Math.floor(Date.now() / 1000);
const today = () => new Date().toISOString().slice(0, 10);
function date(s) {
  check(
    typeof s === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      new Date(s).toISOString().slice(0, 10) === s,
  );
  return s;
}
function integer(n, min = 1, max = 100000000) {
  check(
    Number.isSafeInteger(n) && n >= min && n <= max,
    "Invalid integer or amount",
  );
  return n;
}
function matches(key, header) {
  if (!key || key.length < 32) return false;
  const enc = new TextEncoder(),
    a = enc.encode("Bearer " + key),
    b = enc.encode(header || "");
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}
const fail = (status, detail) => Response.json({ detail }, { status });
async function route(request, env) {
  const { pathname, origin } = new URL(request.url);
  if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
  if (
    !env.DP_OWNER ||
    env.DP_OWNER.length < 32 ||
    env.DP_OWNER === env.DP_VIEWER
  )
    return fail(503, "Configure separate access keys");
  const auth = request.headers.get("authorization");
  const role = matches(env.DP_OWNER, auth)
    ? "owner"
    : matches(env.DP_VIEWER, auth)
      ? "viewer"
      : null;
  if (!role) return fail(401, "Invalid access key");
  const book = env.BOOK.getByName("portfolio-v1");
  if (pathname === "/api/state" && request.method === "GET")
    return Response.json(await book.dashboard(role));
  if (pathname !== "/api/command" || request.method !== "POST")
    return fail(404, "Unknown endpoint");
  if (role !== "owner") return fail(403, "Owner required");
  if (request.headers.has("origin") && request.headers.get("origin") !== origin)
    return fail(403, "Cross-origin request");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail(415, "JSON required");
  let c;
  try {
    c = await readBoundedJSON(request);
    check(c && typeof c.action === "string" && c.action.length <= 24);
  } catch (error) {
    if (error instanceof BodyTooLarge)
      return fail(413, "Send a bounded JSON body up to 1 MiB");
    return fail(400, "Invalid command");
  }
  const answer = await book.submit(c);
  return Response.json(answer, { status: answer.detail ? 400 : 200 });
}
export default {
  async fetch(request, env) {
    let res;
    try {
      res = await route(request, env);
    } catch {
      res = fail(503, "Workspace unavailable");
    }
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "no-store");
    out.headers.set(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    );
    out.headers.set("Referrer-Policy", "no-referrer");
    out.headers.set("X-Content-Type-Options", "nosniff");
    return out;
  },
  async scheduled(_, env) {
    if (env.AUTO_RUN === "on") await env.BOOK.getByName("portfolio-v1").tick();
    if (env.TEAM_AUTO === "on")
      await env.BOOK.getByName("portfolio-v1").teamTick();
  },
};

export class Portfolio extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    if (!this.one("SELECT name FROM sqlite_master WHERE name='version'"))
      ctx.storage.transactionSync(() => this.db.exec(schema).toArray());
    if (this.one("SELECT id FROM version").id === 1)
      ctx.storage.transactionSync(() =>
        this.db.exec(team.teamMigration).toArray(),
      );
    if (this.one("SELECT id FROM version").id === 2)
      ctx.storage.transactionSync(() => this.db.exec(resourceMigration).toArray());
  }
  rows(query, ...values) {
    return this.db.exec(query, ...values).toArray();
  }
  one(...args) {
    return this.rows(...args)[0];
  }
  audit(action, detail, actor = "owner") {
    this.rows(
      "INSERT INTO audit(actor,action,detail) VALUES(?,?,?)",
      actor,
      action,
      JSON.stringify(detail),
    );
  }
  stopped(key) {
    return (
      this.one("SELECT stopped FROM stops WHERE key=?", key)?.stopped === 1
    );
  }
  limit(key, max, window) {
    const r = this.one("SELECT * FROM limits WHERE key=?", key);
    const current =
      r && r.start > now() - window ? r : { used: 0, start: now() };
    check(current.used < max, "Rate limit reached");
    this.rows(
      "INSERT OR REPLACE INTO limits VALUES(?,?,?)",
      key,
      current.start,
      current.used + 1,
    );
  }
  treasury() {
    const domains = this.rows("SELECT due,cost FROM domains");
    const extra = this.one(
      "SELECT count(*) n FROM inventory WHERE source='namecheap' AND name NOT IN (SELECT name FROM domains)",
    ).n;
    const unknown =
      extra +
      domains.filter((d) => !d.cost || !d.due || d.due <= today()).length;
    const reserve =
      unknown || !domains.length
        ? null
        : domains.reduce((a, d) => a + d.cost, 0);
    const cash = this.one(
      "SELECT COALESCE(sum(CASE WHEN debit='cash' THEN cents ELSE -cents END),0) v FROM journal",
    ).v;
    const spent = Object.fromEntries(
      this.rows(
        "SELECT debit,sum(cents) n FROM journal WHERE credit='cash' AND substr(at,1,7)=? GROUP BY debit",
        today().slice(0, 7),
      ).map((r) => [r.debit, r.n]),
    );
    return {
      unknown,
      reserve,
      cash,
      spent,
      free: reserve === null ? 0 : Math.max(0, cash - reserve),
    };
  }
  dashboard(role) {
    const read = (table, sort = "rowid DESC") =>
      this.rows("SELECT * FROM " + table + " ORDER BY " + sort + " LIMIT 1000");
    return {
      role,
      mode: "CLOUDFLARE",
      roles,
      factors,
      sources,
      domains: read("domains", "due,name"),
      inventory: read("inventory", "name"),
      stops: Object.fromEntries(read("stops").map((r) => [r.key, r.stopped])),
      treasury: this.treasury(),
      ai_resources: resourceState(this),
      journal: read("journal"),
      tasks: read("tasks"),
      evidence: read("evidence"),
      traffic: read("traffic"),
      drafts: read("drafts"),
      strategies: read("strategies"),
      experiments: read("experiments"),
      audit: this.rows("SELECT * FROM audit ORDER BY id DESC LIMIT 100"),
      missions: read("missions"),
      teamJobs: read("team_jobs"),
      agentNotes: read("agent_notes"),
      features: {
        openrouter: routerEnabled(this.env),
        teamAuto: this.env.TEAM_AUTO === "on",
        routerModel: (() => {
          try {
            return modelFor(this.env);
          } catch {
            return "invalid configuration";
          }
        })(),
        zones: !!this.env.CF_ZONE_READ,
        analytics: !!this.env.CF_ANALYTICS_READ,
        ai: !!this.env.AI && this.env.ENABLE_AI === "on" && this.env.AI_FREE_CONFIRMED === "yes",
        auto: this.env.AUTO_RUN === "on",
      },
    };
  }
  active(name) {
    check(!this.stopped("global"), "Global stop active");
    const d = this.one("SELECT * FROM domains WHERE name=?", name);
    check(d?.status === "active", "Workspace unavailable or paused");
    return d;
  }
  snapshot(name) {
    const existing = this.one(
      "SELECT payload FROM snapshots WHERE domain=?",
      name,
    );
    if (existing) return JSON.parse(existing.payload);
    const result = {
      domain: this.one("SELECT * FROM domains WHERE name=?", name),
      inventory: this.rows("SELECT * FROM inventory WHERE name=?", name),
      instructions:
        "No DNS changes or deployment credentials. Compare saved authoritative DNS records, MX, TXT, DNSSEC and TTL before any separately approved restoration.",
    };
    for (const table of [
      "tasks",
      "evidence",
      "journal",
      "traffic",
      "drafts",
      "strategies",
      "experiments",
    ])
      result[table] = this.rows(
        "SELECT * FROM " + table + " WHERE domain=?",
        name,
      );
    result.missions = this.rows("SELECT * FROM missions WHERE domain=?", name);
    result.teamJobs = this.rows(
      "SELECT j.* FROM team_jobs j JOIN missions m ON j.mission=m.id WHERE m.domain=?",
      name,
    );
    result.agentNotes = this.rows(
      "SELECT * FROM agent_notes WHERE domain=?",
      name,
    );
    return result;
  }
  async submit(c) {
    try {
      if (c.action === "teamStep") {
        check(c.confirm === true, "Confirm metered agent step");
        return {
          result: await team.step(this, integer(c.task), nameOf(c.domain)),
        };
      }
      let external;
      if (
        ["sync", "traffic", "retrieve", "analyze", "repositories"].includes(
          c.action,
        )
      ) {
        check(!this.stopped("global"), "Global stop active");
        this.limit("remote", 10, 60);
        if (c.action === "sync") {
          check(!this.stopped("api"), "API stopped");
          this.limit("sync", 2, 60);
          external = await listZones(this.env.CF_ZONE_READ);
        } else {
          const name = nameOf(c.domain);
          check(!this.stopped("api"), "API stopped");
          this.active(name);
          if (c.action === "repositories") {
            check(c.confirm === true, "Confirm public search");
            this.limit("repositories", 15, 86400);
            external = await searchRepos(c.text);
          } else if (c.action === "traffic") {
            const tag = this.one(
              "SELECT tag FROM zones WHERE name=?",
              name,
            )?.tag;
            check(tag, "Sync live zones first");
            external = {
              tag,
              values: await analytics(tag, this.env.CF_ANALYTICS_READ),
            };
          } else if (c.action === "retrieve") {
            this.limit("sources", 50, 86400);
            external = await readSource(c.url);
          } else {
            const t = this.task(name, c.task);
            check(
              this.env.ENABLE_AI === "on" &&
                this.env.AI &&
                !this.stopped("api") &&
                t.state === "review" &&
                t.deadline > now() &&
                !this.stopped(t.agent),
              "AI disabled or task unavailable",
            );
            const evidence = JSON.parse(t.report).evidence;
            check(
              evidence.length &&
                !JSON.parse(t.report).analysis &&
                c.confirm === true,
              "Confirm one review with evidence",
            );
            this.limit("ai", 3, 86400);
            external = await analyze(
              researchBinding(this, this.ctx.storage, this.env, {
                id: crypto.randomUUID(), domain: name, role: t.agent,
              }), t, roles[t.agent], evidence,
            );
          }
        }
      }
      return this.ctx.storage.transactionSync(() => ({
        result: this.apply(c, external) ?? null,
      }));
    } catch (e) {
      const msg =
        !["sync", "traffic", "retrieve", "repositories", "analyze"].includes(
          c.action,
        ) &&
        e.name === "Error" &&
        /^[A-Za-z][A-Za-z0-9 .–-]{1,85}$/.test(e.message)
          ? e.message
          : "Invalid data, duplicate record or provider failure";
      this.audit("denied", [c.action, msg]);
      return { detail: msg };
    }
  }
  task(name, id) {
    const t = this.one(
      "SELECT * FROM tasks WHERE id=? AND domain=?",
      integer(id),
      name,
    );
    check(t, "Unknown task");
    return t;
  }
  async teamTick() {
    if (
      this.env.TEAM_AUTO !== "on" ||
      !routerEnabled(this.env) ||
      this.stopped("global") ||
      this.stopped("api") ||
      this.stopped("Portfolio Manager")
    )
      return;
    const m = this.one(
      "SELECT m.* FROM missions m JOIN domains d ON m.domain=d.name WHERE m.status IN ('queued','running') AND m.deadline>? AND d.status='active' ORDER BY m.id LIMIT 1",
      now(),
    );
    if (m)
      try {
        await team.step(this, m.id, m.domain);
      } catch {
        this.audit("team scheduler blocked", m.id, "scheduler");
      }
  }
  tick() {
    if (this.env.AUTO_RUN !== "on" || this.stopped("global")) return;
    this.ctx.storage.transactionSync(() => {
      this.rows(
        "UPDATE tasks SET state='expired' WHERE state='queued' AND deadline<=?",
        now(),
      );
      const t = this.one(
        "SELECT t.* FROM tasks t JOIN domains d ON d.name=t.domain WHERE t.state='queued' AND d.status='active' AND t.agent NOT IN (SELECT key FROM stops WHERE stopped=1) ORDER BY t.id LIMIT 1",
      );
      if (t)
        this.apply(
          { action: "run", domain: t.domain, task: t.id },
          null,
          "scheduler",
        );
    });
  }
  apply(c, external, actor = "owner") {
    const { action: a, key: k } = c;
    if (a === "stop") {
      check(
        ["global", ...categories, ...Object.keys(roles)].includes(k) &&
          typeof c.stopped === "boolean",
        "Permanent lock or invalid control",
      );
      this.rows("INSERT OR REPLACE INTO stops VALUES(?,?)", k, +c.stopped);
      return this.audit(a, [k, c.stopped]);
    }
    check(
      !this.stopped("global") || ["export", "reclaim"].includes(a),
      "Global stop active",
    );
    if (external !== undefined) check(!this.stopped("api"), "API stopped");
    if (["sync", "cloudflare", "namecheap"].includes(a)) {
      const source = a === "namecheap" ? a : "cloudflare";
      const records =
        a === "sync"
          ? external
          : a === "cloudflare"
            ? zoneRows(c.records)
            : c.records.map((r) => [nameOf(r.name), date(r.expires), null]);
      check(
        records.length > 0 && records.length <= 1000,
        "Empty or oversized inventory",
      );
      this.rows("DELETE FROM inventory WHERE source=?", source);
      if (source === "cloudflare") this.rows("DELETE FROM zones");
      for (const [n, detail, tag] of records) {
        this.rows("INSERT INTO inventory VALUES(?,?,?)", source, n, detail);
        if (tag) this.rows("INSERT INTO zones VALUES(?,?)", n, tag);
      }
      return this.audit(a, records.length);
    }
    if (a === "seed") {
      check(
        c.confirm === true &&
          Array.isArray(c.records) &&
          c.records.length > 0 &&
          c.records.length <= 100,
        "Confirm portfolio import",
      );
      for (const r of c.records) {
        const n = nameOf(r.name);
        this.rows(
          "INSERT INTO domains(name,idea,model,test) VALUES(?,?,?,?)",
          n,
          clean(r.idea),
          clean(r.model),
          clean(r.test),
        );
        this.rows(
          "INSERT INTO evidence(domain,url,retrieved,summary,confidence,kind) VALUES(?,?,?,?,'medium','observation')",
          n,
          checkedURL(r.url).href,
          date(r.retrieved || "2026-12-19"),
          clean(r.evidence),
        );
      }
      return this.audit(a, c.records.length);
    }
    const n = nameOf(c.domain);
    if (a === "adopt") {
      check(
        c.confirm === true &&
          this.one("SELECT name FROM inventory WHERE name=?", n),
        "Confirm ownership",
      );
      this.rows(
        "INSERT INTO domains(name,idea,model,test) VALUES(?,'Research needed','Undecided','Verify audience')",
        n,
      );
      return this.audit(a, n);
    }
    const d = this.one("SELECT * FROM domains WHERE name=?", n);
    check(d, "Unknown workspace");
    if (a === "export") {
      this.audit(a, n);
      return this.snapshot(n);
    }
    check(d.status !== "reclaimed", "Reclaimed workspace is frozen");
    if (a === "reclaim") {
      check(c.confirm === true, "Confirm reclaim");
      this.rows("UPDATE domains SET status='reclaimed' WHERE name=?", n);
      this.rows(
        "UPDATE tasks SET state='cancelled' WHERE domain=? AND state='queued'",
        n,
      );
      this.rows(
        "UPDATE experiments SET state='stopped' WHERE domain=? AND state='active'",
        n,
      );
      team.cancelDomain(this, n);
      const data = this.snapshot(n);
      this.rows("INSERT INTO snapshots VALUES(?,?)", n, JSON.stringify(data));
      this.audit(a, n);
      return data;
    }
    if (a === "pause") {
      check(typeof c.stopped === "boolean");
      this.rows(
        "UPDATE domains SET status=? WHERE name=?",
        c.stopped ? "paused" : "active",
        n,
      );
      return this.audit(a, [n, c.stopped]);
    }
    if (a === "renewal") {
      check(date(c.due) > today(), "Future charge date required");
      this.rows(
        "UPDATE domains SET due=?,cost=?,reference=? WHERE name=?",
        c.due,
        integer(c.cents),
        clean(c.ref, 120),
        n,
      );
      return this.audit(a, [n, c.due, c.cents, c.ref]);
    }
    if (a === "teamCancel" || a === "teamDecision")
      return team.close(this, c, n);
    this.active(n);
    if (a === "teamStart") return team.start(this, c, n);
    if (a === "reviewTeam") {
      const lead = this.task(n, c.task);
      check(
        lead.state === "review" && !this.stopped(lead.agent),
        "Lead unavailable",
      );
      check(
        !this.one("SELECT id FROM tasks WHERE parent=?", lead.id),
        "Already delegated",
      );
      const team = [
        "Business Strategist",
        "SEO Intelligence",
        "Compliance Auditor",
        "Portfolio Diversification Strategist",
      ];
      for (const role of team.filter(
        (r) => r !== lead.agent && !this.stopped(r),
      )) {
        this.rows(
          "INSERT INTO tasks(domain,agent,question,parent,budget,deadline) VALUES(?,?,?,?,?,?)",
          n,
          role,
          lead.question,
          lead.id,
          Math.min(3, lead.budget),
          now() + 86400,
        );
      }
      return this.audit(a, [n, lead.id], lead.agent);
    } else if (a === "approve") {
      check(c.confirm === true);
      this.rows("UPDATE domains SET approved=1 WHERE name=?", n);
    } else if (a === "repositories") {
      for (const [url, summary] of external)
        this.rows(
          "INSERT INTO evidence(domain,url,retrieved,summary,confidence,kind) VALUES(?,?,?,?,'low','observation')",
          n,
          url,
          today(),
          summary,
        );
    } else if (a === "traffic") {
      check(
        this.one("SELECT tag FROM zones WHERE name=?", n)?.tag === external.tag,
      );
      this.rows(
        "INSERT OR REPLACE INTO traffic VALUES(?,?,?,?)",
        n,
        ...external.values,
      );
    } else if (a === "evidence" || a === "retrieve") {
      const when = a === "retrieve" ? today() : date(c.retrieved);
      check(when <= today());
      const confidence = a === "retrieve" ? "low" : c.confidence,
        kind = a === "retrieve" ? "observation" : c.kind;
      check(
        ["low", "medium", "high"].includes(confidence) &&
          ["estimate", "hypothesis", "observation"].includes(kind),
      );
      this.rows(
        "INSERT INTO evidence(domain,url,retrieved,summary,confidence,kind) VALUES(?,?,?,?,?,?)",
        n,
        checkedURL(c.url).href,
        when,
        clean(external ?? c.text),
        confidence,
        kind,
      );
    } else if (a === "assign") {
      check(Object.hasOwn(roles, k) && !this.stopped(k), "Role unavailable");
      if (c.task != null) {
        const parent = this.task(n, c.task);
        check(
          parent.state === "review" && parent.agent !== k,
          "Delegate to another role",
        );
      }
      this.rows(
        "INSERT INTO tasks(domain,agent,question,parent,budget,deadline) VALUES(?,?,?,?,?,?)",
        n,
        k,
        clean(c.text, 500),
        c.task ?? null,
        integer(c.budget ?? 3, 1, 10),
        now() + 86400,
      );
    } else if (a === "run" || a === "analyze") {
      const t = this.task(n, c.task);
      check(
        !this.stopped(t.agent) && t.deadline > now(),
        "Role paused or task expired",
      );
      if (a === "run") {
        check(t.state === "queued", "Task closed");
        this.limit("lookup", 10, 60);
        const terms = new Set(t.question.toLowerCase().match(/\w{3,}/g));
        const matches = this.rows(
          "SELECT * FROM evidence WHERE domain=? ORDER BY id DESC LIMIT 250",
          n,
        )
          .map((e) => ({
            e,
            score: [...terms].filter((w) => e.summary.toLowerCase().includes(w))
              .length,
          }))
          .filter((x) => x.score)
          .sort((x, y) => y.score - x.score)
          .slice(0, t.budget)
          .map((x) => x.e);
        const report = {
          scope: roles[t.agent],
          evidence: matches,
          confidence: "low",
          review: matches
            .filter((e) =>
              matches.some((m) => m.url === e.url && m.summary !== e.summary),
            )
            .map((e) => e.id),
          open_question: "Can independent sources confirm this?",
          recommendation: matches.length
            ? "Review evidence"
            : "Collect evidence",
        };
        this.rows(
          "UPDATE tasks SET state='review',report=?,ran=? WHERE id=?",
          JSON.stringify(report),
          now(),
          t.id,
        );
      } else {
        check(t.state === "review" && !this.stopped("api"));
        const report = JSON.parse(t.report);
        check(!report.analysis, "Already analyzed");
        report.analysis = external;
        this.rows(
          "UPDATE tasks SET report=? WHERE id=?",
          JSON.stringify(report),
          t.id,
        );
      }
      return this.audit(a, [n, t.id], actor === "scheduler" ? actor : t.agent);
    } else if (["fund", "receipt", "expense", "quote"].includes(a)) {
      return this.ledger(c, n);
    } else return this.plan(c, n, d);
    this.audit(a, [n, k ?? null, c.task ?? null]);
  }
  ledger(c, n) {
    const { action: a, key: k } = c,
      amount = integer(c.cents),
      ref = clean(c.ref, 120);
    check(c.confirm === true, "Confirm simulated entry");
    let debit = "cash",
      credit = a === "fund" ? "capital" : "settled",
      domain = a === "fund" ? null : n;
    if (a === "expense" || a === "quote") {
      check(
        categories.includes(k) && !this.stopped(k),
        "Category stopped or unsupported",
      );
      const { free, reserve, spent } = this.treasury();
      const acquisition = k === "domain";
      const services = Object.entries(spent).reduce(
        (v, [cat, x]) => v + (cat === "domain" ? 0 : x),
        0,
      );
      let decision = "Simulatable";
      if (reserve === null) decision = "Incomplete renewal records";
      else if (
        acquisition &&
        (amount > 2500 || (spent.domain || 0) + amount > 5000)
      )
        decision = "Acquisition cap";
      else if (!acquisition && services + amount > 5000)
        decision = "Service cap";
      else if (amount + (acquisition ? integer(c.future) : 0) > free)
        decision = "Insufficient unreserved balance";
      else if (acquisition) decision = "Within limits. Quote only.";
      this.audit("decision", [n, ref, k, amount, decision]);
      if (a === "quote" || decision !== "Simulatable") return { decision };
      debit = k;
      credit = "cash";
    }
    this.rows(
      "INSERT INTO journal(ref,domain,debit,credit,cents) VALUES(?,?,?,?,?)",
      ref,
      domain,
      debit,
      credit,
      amount,
    );
    this.audit(a, [domain, ref, amount]);
  }
  plan(c, n, d) {
    const a = c.action;
    if (a === "strategy") {
      const ratings = factors.map((f) => integer(c.ratings[f], 1, 5));
      check(ratings[10] >= 4, "Compliance review required");
      const score =
        (ratings.reduce((s, x) => s + x, 0) * 100) / (5 * factors.length);
      this.rows(
        "INSERT INTO strategies(domain,idea,model,score,ratings) VALUES(?,?,?,?,?)",
        n,
        clean(c.idea, 150),
        clean(c.model, 150),
        score,
        JSON.stringify(c.ratings),
      );
      this.rows(
        "UPDATE domains SET idea=?,model=?,test=?,approved=0 WHERE name=?",
        c.idea,
        c.model,
        clean(c.text),
        n,
      );
      this.rows("DELETE FROM drafts WHERE domain=?", n);
    } else if (a === "draft") {
      check(
        d.approved === 1 && ["guide", "directory", "tool"].includes(c.kind),
        "Approve a strategy first",
      );
      this.rows(
        "INSERT OR REPLACE INTO drafts VALUES(?,?,?,?)",
        n,
        clean(c.idea, 150),
        clean(c.text),
        c.kind,
      );
    } else if (a === "experiment") {
      check(d.approved === 1, "Approve a strategy first");
      this.rows(
        "INSERT INTO experiments(domain,hypothesis,budget,state) VALUES(?,?,?,'active')",
        n,
        clean(c.text),
        integer(c.cents, 0, 5000),
      );
    } else if (a === "close" || a === "rollback") {
      const test = this.one(
        "SELECT * FROM experiments WHERE id=? AND domain=? AND state='active'",
        integer(c.task),
        n,
      );
      check(test, "Experiment closed");
      let state = "stopped",
        report = null;
      if (a === "close") {
        const cohorts = [c.control, c.variant].map((r) => {
          const sessions = integer(r.sessions, 1),
            conversions = integer(r.conversions, 0, sessions),
            cost = integer(r.cost, 0);
          return {
            sessions,
            conversions,
            cost,
            received: integer(r.received, 0),
            refunds: integer(r.refunds, 0),
            net: r.received - r.refunds - cost,
          };
        });
        const [x, y] = cohorts;
        state = x.cost + y.cost > test.budget ? "rolled back" : "closed";
        report = JSON.stringify({
          cohorts,
          decision:
            state !== "closed"
              ? "Budget exceeded"
              : cohorts.some((r) => r.sessions < 200 || r.conversions < 10)
                ? "Insufficient evidence"
                : "Review required. No automatic winner.",
        });
      }
      this.rows(
        "UPDATE experiments SET state=?,report=? WHERE id=?",
        state,
        report,
        test.id,
      );
    } else throw new Error("Unsupported action");
    this.audit(a, [n, c.task ?? null]);
  }
}
