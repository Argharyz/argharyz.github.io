import assert from 'node:assert/strict';
import {handler} from '../worker/index.mjs';
import {commitBody} from '../worker/github.mjs';
import {directLimit as limit} from '../worker/core.mjs';

assert.equal(limit,20971520);
let writes=0;
const db={head:'0',list:[],async commit({list,additions,deletions}){
  const body=commitBody({expectedHeadOid:this.head},additions,deletions);
  const {variables:{input}}=JSON.parse(await body.text());
  const changes=input.fileChanges;
  assert.equal(input.expectedHeadOid,this.head);
  assert.deepEqual(changes.deletions,deletions.map(path=>({path})));
  for(const [i,{contents,path}] of changes.additions.entries()){
    assert.equal(path,additions[i].path);
    assert(Buffer.from(contents,'base64').equals(additions[i].bytes));
  }
  assert.deepEqual(JSON.parse(Buffer.from(changes.additions.at(-1).contents,'base64')),list);
  this.list=list;
  return this.head=String(++writes);
}};
const api=handler(async()=>true,async()=>db);
async function send(size,ext='pdf',replace=false){
  const data=new Uint8Array(size);
  data.set(Buffer.from('%PDF-1.7'));
  data[size-1]=255;
  const form=new FormData();
  for(const [key,value] of Object.entries({course:'calculus',purpose:'其他',name:'测试.'+ext,
    public:'yes',date:'2026-01-01',head:db.head,action:replace?'update':'create',id:replace?db.list[0].id:''}))form.set(key,value);
  form.set('file',new File([data],'test.'+ext));
  const req=new Request('https://test.local/api',{method:'POST',body:form,
    headers:{Origin:'https://test.local','X-Archive-Action':'save'}});
  req.headers.set('Content-Length',String((await req.clone().arrayBuffer()).byteLength));
  const res=await api(req,{});
  const result=await res.json();
  console.log(size,ext,res.status,result);
  return res.status;
}
assert.equal(await send(limit-1),200);
const id=db.list[0].id;
assert.equal(db.list[0].bytes,limit-1);
assert.equal(await send(limit,'pdf',true),200);
assert.equal(db.list[0].bytes,limit);
assert.equal(db.list[0].id,id);
assert.equal(await send(limit+1),413);
assert.equal(await send(limit+1,'pdf',true),413);
assert.equal(await send(limit+65536),413);
assert.equal(await send(1024,'html'),400);
assert.equal(writes,2);
