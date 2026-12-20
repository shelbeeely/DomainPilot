// All quantities are integer neurons, rounded up per request.
// The caller must reserve before inference and settle only with trusted usage.
export const DAILY_LIMIT = 9000;
export const resourceMigration = `
CREATE TABLE ai_reservations(
 id TEXT PRIMARY KEY, day TEXT NOT NULL, model TEXT NOT NULL,
 domain TEXT NOT NULL, role TEXT NOT NULL, reserved INTEGER NOT NULL,
 actual INTEGER, CHECK(reserved > 0), CHECK(actual IS NULL OR actual >= 0)
);
CREATE INDEX ai_reservations_day ON ai_reservations(day);
UPDATE version SET id=3;
`;
const rates = Object.freeze({
 "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [26668,204805],
 "@cf/cloudflare/clef-flash": [3455,0],
 "@cf/cloudflare/clef-omni": [13636,0],
 "@cf/cloudflare/clef-2": [21818,0],
});
function validInt(n) {
 if (!Number.isSafeInteger(n) || n < 0 || n > 1000000)
   throw new Error("Invalid resource amount");
 return n;
}
export function estimateNeurons(model, input, output = 0) {
 if (!Object.hasOwn(rates, model)) throw new Error("Unpriced model");
 const [i,o] = rates[model];
 validInt(input); validInt(output);
 if (output && !o) throw new Error("Decision model does not generate output tokens");
 return Math.max(1, Math.ceil((input*i+output*o)/1000000));
}
export function utcDay(now = new Date()) { return now.toISOString().slice(0,10); }
export function resourceState(book, day = utcDay()) {
 const row = book.one(
  "SELECT COALESCE(SUM(COALESCE(actual,reserved)),0) used, COALESCE(SUM(CASE WHEN actual IS NULL THEN reserved ELSE 0 END),0) pending FROM ai_reservations WHERE day=?", day);
 const outstanding = book.one("SELECT COALESCE(SUM(reserved),0) n FROM ai_reservations WHERE day<>? AND actual IS NULL",day).n;
 return { day, limit: DAILY_LIMIT, used: row.used, pending: row.pending, outstanding, remaining: Math.max(0, DAILY_LIMIT-row.used-outstanding) };
}
export function reserve(book, storage, {id, model, domain, role, input, output=0}, now = new Date()) {
 for (const s of [id,domain,role]) if (typeof s !== "string" || !s.trim() || s.length > 200) throw new Error("Invalid reservation identity");
 const amount = estimateNeurons(model,input,output);
 return storage.transactionSync(() => {
  const day = utcDay(now);
  if (book.one("SELECT id FROM ai_reservations WHERE id=?",id)) throw new Error("Reservation already exists");
  if (amount > resourceState(book,day).remaining) throw new Error("Daily neuron budget exhausted");
  book.rows("INSERT INTO ai_reservations(id,day,model,domain,role,reserved) VALUES(?,?,?,?,?,?)",id,day,model,domain,role,amount);
  return {id,day,reserved:amount};
 });
}
export function settle(book, storage, id, actual, now = new Date()) {
 validInt(actual);
 return storage.transactionSync(() => {
  const row = book.one("SELECT * FROM ai_reservations WHERE id=?",id);
  if (!row) throw new Error("Unknown reservation");
  if (row.actual !== null) {
   if (row.actual !== actual) throw new Error("Conflicting settlement");
   return resourceState(book,utcDay(now));
  }
  // Late settlement conservatively charges the current day.
  book.rows("UPDATE ai_reservations SET actual=?,day=? WHERE id=?",actual,utcDay(now),id);
  return resourceState(book,utcDay(now));
 });
}
