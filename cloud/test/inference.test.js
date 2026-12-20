import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { resourceMigration, resourceState } from "../resources.js";
import { classifyEvidence } from "../inference.js";
function fixture(t, run) {
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 db.exec("CREATE TABLE version(id INTEGER); INSERT INTO version VALUES(2);"+resourceMigration);
 const book={one:(q,...v)=>db.prepare(q).get(...v),rows:(q,...v)=>db.prepare(q).run(...v),stopped:()=>false,active:()=>true};
 const storage={transactionSync(fn){db.exec("BEGIN");try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const env={ENABLE_AI:"on",AI_FREE_CONFIRMED:"yes",AI:{run}};
 const invoke=()=>classifyEvidence(book,storage,env,{id:"job-1",domain:"example.test",role:"research"},{question:"Demand?",evidence:"Survey"});
 return {book,env,invoke};
}
test("disabled gate never calls provider",async t=>{
 let called=false;const {env,invoke}=fixture(t,async()=>{called=true;});
 env.AI_FREE_CONFIRMED="no";
 await assert.rejects(invoke(),/activation/);assert.equal(called,false);
});
test("reserve before call and return advisory result",async t=>{
 const f=fixture(t,async(model,payload)=>{
  assert.equal(model,"@cf/cloudflare/clef-flash");
  assert.equal(payload.questions.relevance.type,"noul");
  assert.equal(resourceState(f.book).pending,85);
  return {answers:{relevance:0.8}};
 });
 assert.deepEqual(await f.invoke(),{model:"clef-flash",probability:0.8,advisory:true});
 assert.equal(resourceState(f.book).used,85);
 assert.equal(resourceState(f.book).pending,0);
 await assert.rejects(f.invoke(),/already exists/);
});
test("provider failure retains reservation",async t=>{
 const f=fixture(t,async()=>{throw Error("network");});
 await assert.rejects(f.invoke(),/network/);
 assert.equal(resourceState(f.book).pending,85);
});
test("invalid output rejected without refund",async t=>{
 const f=fixture(t,async()=>({answers:{relevance:1.2}}));
 await assert.rejects(f.invoke(),/Invalid decision/);
 assert.equal(resourceState(f.book).used,85);
});
