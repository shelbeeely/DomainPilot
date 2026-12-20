import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { estimateNeurons, resourceMigration, resourceState, reserve, settle } from "../resources.js";
const flash="@cf/cloudflare/clef-flash";
const day=new Date("2026-12-19T23:59:00Z");
const next=new Date("2026-12-20T00:01:00Z");
function fixture(t) {
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 db.exec("CREATE TABLE version(id INTEGER); INSERT INTO version VALUES(2);"+resourceMigration);
 const book={one:(q,...v)=>db.prepare(q).get(...v),rows:(q,...v)=>db.prepare(q).run(...v)};
 const storage={transactionSync(fn){db.exec("BEGIN");try{const result=fn();db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const claim=(id,input,now=day)=>reserve(book,storage,{id,model:flash,domain:"example.test",role:"research",input},now);
 return {book,storage,claim};
}
test("prices models and rounds up",()=>{
 assert.equal(estimateNeurons(flash,4000),14);
 assert.equal(estimateNeurons("@cf/cloudflare/clef-omni",4000),55);
 assert.equal(estimateNeurons("@cf/cloudflare/clef-2",4000),88);
 assert.throws(()=>estimateNeurons("unknown",1));
 assert.throws(()=>estimateNeurons(flash,-1));
 assert.throws(()=>estimateNeurons(flash,1,1));
});
test("rejects duplicate claims and oversubscription",t=>{
 const {book,claim}=fixture(t);
 claim("a",1000000);claim("b",1000000);
 assert.throws(()=>claim("c",1000000),/exhausted/);
 assert.throws(()=>claim("a",1),/already exists/);
 assert.equal(resourceState(book,"2026-12-19").remaining,2090);
});
test("settlement reconciles, is idempotent and rejects conflicting usage",t=>{
 const {book,storage,claim}=fixture(t);claim("a",4000);
 assert.equal(settle(book,storage,"a",10,day).remaining,8990);
 assert.equal(settle(book,storage,"a",10,day).remaining,8990);
 assert.throws(()=>settle(book,storage,"a",11,day),/Conflicting/);
});
test("unsettled claims carry into new UTC day",t=>{
 const {book,storage,claim}=fixture(t);claim("a",4000);
 assert.equal(resourceState(book,"2026-12-20").remaining,8986);
 assert.equal(settle(book,storage,"a",12,next).remaining,8988);
});
test("actual usage above reservation reduces available capacity",t=>{
 const {book,storage,claim}=fixture(t);claim("a",1);
 assert.equal(settle(book,storage,"a",9500,day).remaining,0);
 assert.throws(()=>claim("b",1),/exhausted/);
});
