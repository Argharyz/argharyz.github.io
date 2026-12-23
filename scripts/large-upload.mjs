import {handler} from '../worker/index.mjs';
import {limit,partSize} from '../worker/core.mjs';
import {assemble} from './assemble.mjs';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const root=await mkdtemp(join(tmpdir(),'archive-upload-'));
const blobs=new Map();
const db={head:'original',list:[],stage(data){
  const sha=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  blobs.set(sha,data);
  return sha;
},async commit({additions,deletions,list}){
  if(this.list.length)assert.equal(deletions.length,this.list[0].parts.length);
  assert.deepEqual(JSON.parse(Buffer.from(additions.at(-1).bytes)),list);
  for(const {path,sha} of additions.filter(a=>a.sha)){
    const file=join(root,path);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,blobs.get(sha));
  }
  this.list=list;
  return this.head=crypto.randomUUID();
}};
const api=handler(async r=>r.headers.get('X-Test')==='owner',async()=>db);
const env={SESSION_KEY:crypto.randomUUID()};
const origin='https://test.invalid';
async function send(op,body,ticket='',offset=0,status=200,owner=true){
  const r=new Request(origin+'/api?upload='+op,{method:'POST',body,headers:{
    Origin:origin,'X-Test':owner?'owner':'','X-Upload':ticket,'X-Offset':String(offset),'X-Archive-Action':'save'
  }});
  r.headers.set('Content-Length',body instanceof Uint8Array?body.length:(await r.clone().arrayBuffer()).byteLength);
  const res=await api(r,env);
  const result=await res.json();
  assert.equal(res.status,status,result.error);
  return result;
}
const start=(bytes,original='试卷.pdf')=>JSON.stringify({head:db.head,original,bytes,confirm:'yes'});
try{
  await send('start',start(limit),'',0,403,false);
  await send('start',start(limit+1),'',0,413);
  await send('start',start(limit,'x.exe'),'',0,400);
  await send('part',new Uint8Array(1),'invalid',0,403);
  const sample=await readFile('static/materials/tangent.pdf');
  const split=sample.lastIndexOf('startxref');
  assert(split>0);
  let id;
  for(const size of [limit-1,limit]){
    const pdf=Buffer.alloc(size,32);
    sample.copy(pdf,0,0,split);
    sample.copy(pdf,size-sample.length+split,split);
    let {ticket}=await send('start',start(size));
    await send('part',new Uint8Array(partSize),ticket,0,400);
    await send('finish','x',ticket,0,400);
    for(let i=0;i<size;i+=partSize){
      ({ticket}=await send('part',pdf.subarray(i,i+partSize),ticket,i));
    }
    const form=new FormData();
    for(const [k,v] of Object.entries({course:'calculus',head:db.head,action:id?'update':'create',
      id:id||'',name:'试卷.pdf',purpose:'试卷',date:'2026-12-01',public:'yes'}))form.set(k,v);
    await send('finish',form,ticket);
    await send('finish',form,ticket,0,409);
    const row=db.list[0];
    assert.equal(row.bytes,size);
    if(id)assert.equal(id,row.id);
    id=row.id;
    const out=join(root,'dist');
    await assemble(db.list,root,out);
    assert((await readFile(join(out,row.raw))).equals(pdf));
    console.log(size,row.parts.length,'parts, round-trip OK');
    if(size===limit&&process.argv.includes('--fixture')){
      const {cp,symlink}=await import('node:fs/promises');
      const dir=await mkdtemp('.local/large-');
      for(const f of ['astro.config.mjs','src','static','tsconfig.json','worker/core.mjs','scripts/assemble.mjs','scripts/verify.mjs','package.json'])
        await cp(f,join(dir,f),{recursive:true});
      await symlink(join(process.cwd(),'node_modules'),join(dir,'node_modules'),'junction');
      await cp(join(root,'archive-parts'),join(dir,'archive-parts'),{recursive:true});
      const list=JSON.parse(await readFile('src/data/materials.json'));
      await writeFile(join(dir,'src/data/materials.json'),JSON.stringify([...list,row]));
      await writeFile(join(dir,'hash'),createHash('sha256').update(pdf).digest('hex'));
      console.log('Fixture',dir);
    }
    blobs.clear();
  }
}finally{await rm(root,{recursive:true,force:true})}
