import json
import sqlite3
import time
from contextlib import contextmanager
from datetime import date
from pathlib import Path

from . import finance, inventory, research


@contextmanager
def transaction(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys=ON")
        with db:
            db.execute("BEGIN IMMEDIATE")
            yield db
    finally:
        db.close()


def audit(db, action, detail, actor="owner"):
    db.execute(
        "INSERT INTO audit(actor,action,detail) VALUES(?,?,?)",
        (actor, action, json.dumps(detail)),
    )


def initialize(path, seed):
    with transaction(path) as db:
        if db.execute("PRAGMA user_version").fetchone()[0] == 0:
            db.executescript(Path("migrations/001.sql").read_text())
            db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT count(*) FROM domains").fetchone()[0]:
            return
        if not seed:
            raise ValueError("Empty portfolio")
        for item in seed:
            name = inventory.canonical(item["name"])
            db.execute(
                "INSERT INTO domains(name,idea,model,test) VALUES(?,?,?,?)",
                (name, item["idea"], item["model"], item["test"]),
            )
            db.execute(
                """INSERT INTO evidence(domain,url,retrieved,summary,confidence,kind)
                        VALUES(?,?,?,?,?,?)""",
                (
                    name,
                    item["url"],
                    item.get("retrieved", "2026-12-19"),
                    item["evidence"],
                    "medium",
                    "observation",
                ),
            )
        audit(db, "initialized", len(seed), "system")


def rows(db, sql, args=()):
    return [dict(r) for r in db.execute(sql, args)]


def state(db):
    return {
        "mode": "PAPER",
        "domains": rows(db, "SELECT * FROM domains ORDER BY due,name"),
        "inventory": rows(db, "SELECT * FROM inventory ORDER BY name"),
        "stops": dict(db.execute("SELECT * FROM stops")),
        "roles": research.ROLES,
        "treasury": finance.summary(db),
        "tasks": rows(db, "SELECT * FROM tasks ORDER BY id DESC"),
        "evidence": rows(db, "SELECT * FROM evidence ORDER BY id DESC"),
        "audit": rows(db, "SELECT * FROM audit ORDER BY id DESC LIMIT 100"),
        "journal": rows(db, "SELECT * FROM journal ORDER BY rowid DESC"),
    }


def export(db, name):
    data = {
        table: rows(db, f"SELECT * FROM {table} WHERE domain=?", (name,))
        for table in ("tasks", "evidence", "journal")
    }
    data["domain"] = rows(db, "SELECT * FROM domains WHERE name=?", (name,))[0]
    data["inventory"] = rows(db, "SELECT * FROM inventory WHERE name=?", (name,))
    data["analytics"] = []
    data["instructions"] = (
        "No deployments or credentials managed. Compare the saved zone with "
        "your authoritative DNS backup. Review MX, TXT, DNSSEC and TTL before "
        "any separate owner-approved restoration. No DNS was changed."
    )
    return data


def command(db, c):
    action, name = c.action, c.domain
    stops = dict(db.execute("SELECT * FROM stops"))
    if action == "stop":
        if c.key not in ["global", *research.ROLES, *finance.CATEGORIES]:
            raise ValueError("Live integrations are permanently locked")
        db.execute("INSERT OR REPLACE INTO stops VALUES(?,?)", (c.key, c.stopped))
        audit(db, action, [c.key, c.stopped])
        return
    if stops["global"] and action not in ("reclaim", "export"):
        raise ValueError("Global stop active")
    if action in ("cloudflare", "namecheap"):
        parse = inventory.zones if action == "cloudflare" else inventory.registrar
        records = parse(c.records)
        db.execute("DELETE FROM inventory WHERE source=?", (action,))
        db.executemany(
            "INSERT INTO inventory VALUES(?,?,?)",
            [(action, k, v) for k, v in records.items()],
        )
        audit(db, action, len(records))
        return
    if action == "adopt":
        name = inventory.canonical(name)
        if (
            not c.confirm
            or not db.execute(
                "SELECT 1 FROM inventory WHERE name=?", (name,)
            ).fetchone()
        ):
            raise ValueError("Confirm ownership of an imported candidate")
        db.execute(
            "INSERT INTO domains(name,idea,model,test) VALUES(?,'Research needed','Undecided','Verify audience')",
            (name,),
        )
        audit(db, action, name)
        return
    domain = db.execute("SELECT * FROM domains WHERE name=?", (name,)).fetchone()
    if not domain:
        raise ValueError("Unknown domain")
    if action == "export":
        audit(db, action, name)
        snapshot = db.execute(
            "SELECT payload FROM snapshots WHERE domain=?", (name,)
        ).fetchone()
        return json.loads(snapshot[0]) if snapshot else export(db, name)
    if domain["status"] == "reclaimed":
        raise ValueError("Reclaimed workspace is frozen")
    if action == "reclaim":
        if not c.confirm:
            raise ValueError("Confirmation required")
        db.execute("UPDATE domains SET status='reclaimed' WHERE name=?", (name,))
        db.execute(
            "UPDATE tasks SET state='cancelled' WHERE domain=? AND state='queued'",
            (name,),
        )
        data = export(db, name)
        db.execute("INSERT INTO snapshots VALUES(?,?)", (name, json.dumps(data)))
        audit(db, action, name)
        return data
    if action == "pause":
        db.execute(
            "UPDATE domains SET status=? WHERE name=?",
            ("paused" if c.stopped else "active", name),
        )
    elif action == "renewal":
        if not c.ref or not c.due or c.due <= date.today() or not c.cents:
            raise ValueError("Provide future date, total cents and evidence reference")
        db.execute(
            "UPDATE domains SET due=?,cost=?,reference=? WHERE name=?",
            (c.due.isoformat(), c.cents, c.ref, name),
        )
    elif domain["status"] != "active":
        raise ValueError("Workspace paused")
    elif action == "approve":
        if not c.confirm:
            raise ValueError("Confirm paper strategy")
        db.execute("UPDATE domains SET approved=1 WHERE name=?", (name,))
    elif action == "evidence":
        if (
            not c.url
            or c.url.scheme != "https"
            or c.url.username
            or not c.text
            or not c.retrieved
            or c.retrieved > date.today()
        ):
            raise ValueError("Provide HTTPS source, retrieval date and summary")
        db.execute(
            "INSERT INTO evidence(domain,url,retrieved,summary,confidence,kind) VALUES(?,?,?,?,?,?)",
            (name, str(c.url), c.retrieved.isoformat(), c.text, c.confidence, c.kind),
        )
    elif action in ("assign", "run"):
        task = db.execute(
            "SELECT * FROM tasks WHERE id=? AND domain=?", (c.task, name)
        ).fetchone()
        if c.task and not task:
            raise ValueError("Invalid task scope")
        agent = task["agent"] if action == "run" and task else c.key
        if agent not in research.ROLES or stops.get(agent):
            raise ValueError("Unavailable agent")
        if action == "assign":
            if not c.text or (
                task and (task["state"] != "review" or task["agent"] == agent)
            ):
                raise ValueError(
                    "Provide a question and a different delegate after review"
                )
            db.execute(
                "INSERT INTO tasks(domain,agent,question,parent,budget,deadline) VALUES(?,?,?,?,?,?)",
                (name, agent, c.text, c.task, c.budget, int(time.time()) + 86400),
            )
        else:
            if not task:
                raise ValueError("Select a task")
            report = research.run(db, task, research.LocalIndex(db))
            audit(db, action, [name, c.task], agent)
            return report
    elif action in ("fund", "expense", "quote", "receipt"):
        if not c.cents or not c.ref:
            raise ValueError("Amount and unique reference required")
        if action in ("expense", "quote"):
            outcome = finance.decision(
                finance.summary(db), c.key, c.cents, c.confirm, c.future
            )
            if stops.get(c.key):
                outcome = "Category stopped"
            audit(db, "decision", [name, c.ref, c.key, c.cents, outcome])
            if action == "quote" or outcome != "Simulatable":
                return {"decision": outcome}
            if c.key == "domain":
                return {"decision": "Quote only. No acquisition execution."}
            debit, credit = c.key, "cash"
        else:
            if not c.confirm:
                raise ValueError("Confirm simulated entry")
            debit, credit = "cash", "capital" if action == "fund" else "settled"
        db.execute(
            "INSERT INTO journal(ref,domain,debit,credit,cents) VALUES(?,?,?,?,?)",
            (c.ref, None if action == "fund" else name, debit, credit, c.cents),
        )
    else:
        raise ValueError("Unsupported command")
    audit(db, action, c.model_dump(mode="json", exclude_defaults=True))
