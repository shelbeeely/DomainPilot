from datetime import date

CATEGORIES = (
    "domain",
    "service",
    "subscription",
    "hosting",
    "api",
    "advertising",
    "recurring",
)


def summary(db):
    assets = db.execute("SELECT due,cost FROM domains").fetchall()
    unknown = sum(
        not cost or not due or due <= date.today().isoformat() for due, cost in assets
    )
    unknown += db.execute("""SELECT count(*) FROM inventory i
        WHERE source='namecheap' AND NOT EXISTS
        (SELECT 1 FROM domains d WHERE d.name=i.name)""").fetchone()[0]
    reserve = None if unknown or not assets else sum(row["cost"] for row in assets)
    cash = db.execute("""SELECT COALESCE(SUM(CASE WHEN debit='cash' THEN cents
        WHEN credit='cash' THEN -cents ELSE 0 END),0) FROM journal""").fetchone()[0]
    spent = dict(
        db.execute("""SELECT debit,sum(cents) FROM journal WHERE credit='cash'
        AND strftime('%Y-%m',at)=strftime('%Y-%m','now') GROUP BY debit""")
    )
    return {
        "reserve": reserve,
        "unknown": unknown,
        "cash": cash,
        "spent": spent,
        "free": max(0, cash - reserve) if reserve is not None else 0,
    }


def decision(state, category, cents, owner, next_renewal=None):
    """Simulation only. All expenses require independent owner confirmation."""
    if not owner or category not in CATEGORIES or type(cents) is not int or cents <= 0:
        return "Invalid or unauthorized"
    if state["reserve"] is None:
        return "Incomplete renewal records"
    spent = state["spent"]
    if category == "domain":
        if cents > 2500 or spent.get("domain", 0) + cents > 5000:
            return "Acquisition cap"
        if type(next_renewal) is not int or next_renewal <= 0:
            return "Missing new renewal quote"
        cents += next_renewal
    elif sum(v for k, v in spent.items() if k != "domain") + cents > 5000:
        return "Monthly service cap"
    if cents > state["free"]:
        return "Insufficient unreserved balance"
    return "Simulatable"
