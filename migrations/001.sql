BEGIN IMMEDIATE;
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
PRAGMA user_version=1;
COMMIT;
