import json
import re
import time
from typing import Protocol

ROLES = {
    "Portfolio Manager": "Prioritize the next validation step",
    "Domain Researcher": "Check audience fit and alternatives",
    "Business Strategist": "Test willingness to pay",
    "Research Coordinator": "Compare sources and flag discrepancies",
    "Portfolio Diversification Strategist": "Check correlated risks",
    "Website Builder": "Estimate build and maintenance effort",
    "Growth Manager": "Design a distribution test",
    "SEO Intelligence": "Check intent and original value",
    "Revenue and Treasury Analyst": "Estimate contribution after costs",
    "Acquisition Researcher": "Verify ownership and renewal exposure",
    "Advertising Manager": "Review placement eligibility",
    "Affiliate Manager": "Check commission and disclosure terms",
    "Compliance Auditor": "Identify review requirements",
}


class Search(Protocol):
    def lookup(self, domain: str, question: str, limit: int) -> list[dict]: ...


class LocalIndex:
    def __init__(self, db):
        self.db = db

    def lookup(self, domain, question, limit):
        tokens = set(re.findall(r"\w{3,}", question.lower()))
        rows = self.db.execute(
            "SELECT * FROM evidence WHERE domain=? OR domain IS NULL", (domain,)
        )

        def score(row):
            return len(
                tokens.intersection(re.findall(r"\w{3,}", row["summary"].lower()))
            )

        return [dict(r) for r in sorted(rows, key=score, reverse=True) if score(r)][
            :limit
        ]


def run(db, task, provider: Search):
    now = int(time.time())
    if task["state"] != "queued" or task["deadline"] <= now:
        raise ValueError("Task closed or expired")
    if (
        db.execute("SELECT count(*) FROM tasks WHERE ran>?", (now - 60,)).fetchone()[0]
        >= 10
    ):
        raise ValueError("Ten local runs per minute")
    hits = provider.lookup(task["domain"], task["question"], task["budget"])
    claims = {}
    for hit in hits:
        claims.setdefault(hit["url"], set()).add(hit["summary"])
    report = {
        "evidence": hits,
        "confidence": "low",
        "scope": ROLES[task["agent"]],
        "review": [url for url, texts in claims.items() if len(texts) > 1],
        "open_question": "Does independent evidence confirm the hypothesis?",
        "recommendation": "Review matched sources"
        if hits
        else "Collect relevant evidence",
    }
    db.execute(
        "UPDATE tasks SET state='review', report=?,ran=? WHERE id=?",
        (json.dumps(report), now, task["id"]),
    )
    return report
