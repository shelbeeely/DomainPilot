export const roles = {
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
};
export const schema = `
CREATE TABLE domains(name TEXT PRIMARY KEY, idea TEXT, model TEXT, test TEXT,
 status TEXT DEFAULT 'active', due TEXT, cost INTEGER CHECK(cost>0), reference TEXT,
 approved INTEGER DEFAULT 0);
CREATE TABLE inventory(source TEXT, name TEXT, detail TEXT, PRIMARY KEY(source,name));
CREATE TABLE stops(key TEXT PRIMARY KEY, stopped INTEGER DEFAULT 1);
INSERT INTO stops VALUES ('global',0),('publishing',1),('payments',1),('registrar',1);
CREATE TABLE audit(id INTEGER PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, actor TEXT, action TEXT, detail TEXT);
CREATE TABLE journal(ref TEXT PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, domain TEXT REFERENCES domains,
 debit TEXT NOT NULL, credit TEXT NOT NULL, cents INTEGER NOT NULL CHECK(cents>0 AND debit<>credit)) STRICT;
CREATE TABLE evidence(id INTEGER PRIMARY KEY, domain TEXT REFERENCES domains, url TEXT, retrieved TEXT, summary TEXT, confidence TEXT, kind TEXT);
CREATE TABLE tasks(id INTEGER PRIMARY KEY, domain TEXT REFERENCES domains, agent TEXT, question TEXT, parent INTEGER REFERENCES tasks,
 budget INTEGER, deadline INTEGER, state TEXT DEFAULT 'queued', report TEXT, ran INTEGER);
CREATE TABLE snapshots(domain TEXT PRIMARY KEY, payload TEXT);

CREATE TABLE zones(name TEXT PRIMARY KEY, tag TEXT UNIQUE);
CREATE TABLE traffic(domain TEXT PRIMARY KEY, requests INTEGER, start TEXT, end TEXT);
CREATE TABLE limits(key TEXT PRIMARY KEY, start INTEGER, used INTEGER);
CREATE TABLE drafts(domain TEXT PRIMARY KEY, headline TEXT, description TEXT, kind TEXT);
CREATE TABLE strategies(domain TEXT, idea TEXT, model TEXT, score REAL, ratings TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE experiments(id INTEGER PRIMARY KEY, domain TEXT, hypothesis TEXT, budget INTEGER, state TEXT, report TEXT);
CREATE TABLE version(id INTEGER PRIMARY KEY);
INSERT INTO version VALUES(1);`;
