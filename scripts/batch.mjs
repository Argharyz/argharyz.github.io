import {batch} from '../worker/batch.mjs';
import {handler} from '../worker/index.mjs';
import assert from 'node:assert/strict';
import {limit} from '../worker/core.mjs';
// Keep this test independent of changes to the live course catalog.
const records=Array.from({length:5},(_,i)=>({
  id:'test-'+i,course:'calculus',name:'test-'+i+'.pdf',raw:'/uploads/test-'+i+'.pdf',
  bytes:i===1?limit:1024,base:'',tags:[]
}));
const form=new FormData();
form.set('batch','move');form.set('target','suns');
for(const r of records)form.append('ids',r.id);
const db={list:[...records,{...records[0],id:'duplicate',course:'suns'}],commit(p){this.list=p.list;return 'sha'}};
const {results}=await (await batch(db,form)).json();
assert.equal(results.filter(r=>r.ok).length,4);
assert(!results[0].ok);
assert.equal(db.list[0].course,'calculus');
assert.equal(db.list[1].course,'suns');
assert.equal(db.list[1].bytes,limit);
form.set('batch','delete');
await assert.rejects(batch(db,form));
form.append('ids','missing');form.set('confirm','删除 6');
const deleted=await (await batch(db,form)).json();
assert.equal(deleted.results.filter(r=>r.ok).length,5);
assert.equal(deleted.results.at(-1).ok,false);
const api=handler(async()=>false,()=>{throw Error()});
for(const op of ['zip','edit','move','delete']){
 form.set('batch',op);
 assert.equal((await api(new Request('https://example.org/api',{method:'POST',body:form}),{})).status,403);
}
console.log('Verified collision protection, partial failures, confirmation and anonymous batch rejection');
