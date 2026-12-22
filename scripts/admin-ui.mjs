import {chromium} from '@playwright/test';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import assert from 'node:assert/strict';
import {handler} from '../worker/index.mjs';
import records from '../src/data/materials.json' with {type:'json'};

const db={head:'0',list:records,commit(p){this.list=p.list;return this.head=String(Number(this.head)+1)}};
const test=handler(async()=>true,async()=>db);
const server=createServer(async(req,res)=>{
  const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{duplex:'half',body:Readable.toWeb(req)}:{})});
  const result=await test(request,{ASSETS:{fetch:async()=>new Response(await readFile('worker/ui/'+(req.url==='/'?'index.html':'admin.js')),{headers:{'Content-Type':req.url==='/'?'text/html; charset=utf-8':'text/javascript'}})}});
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(6500);
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('form:not(#logout)').waitFor();
  await page.setInputFiles('[type=file]',{name:'测试.txt',mimeType:'text/plain',buffer:Buffer.from('sample')});
  await page.fill('[name=tags]','数学,测试');
  await page.check('[name=public]');
  await mkdir('.local/files',{recursive:true});
  await page.screenshot({path:'.local/files/admin-test.jpg',fullPage:true});
  await page.click('form:not(#logout) [type=submit]');
  await page.waitForFunction(()=>document.querySelector('output').textContent.includes('已提交 1'));
  const id=db.list.at(-1).id;
  await page.selectOption('[name=id]',id);
  await page.fill('[name=name]','更新.txt');
  await page.check('[name=public]');
  await page.click('form:not(#logout) [type=submit]');
  await page.waitForFunction(()=>document.querySelector('output').textContent.includes('已提交 2'));
  assert.equal(db.list.at(-1).name,'更新.txt');
  await page.selectOption('[name=id]',id);
  let count=0;
  page.on('dialog',async d=>{count++;await d.accept(d.type()==='prompt'?'更新.txt':undefined)});
  await page.click('#remove');
  await page.waitForFunction(()=>document.querySelector('output').textContent.includes('已提交 3'));
  assert.equal(count,2);assert(db.list.at(-1).deleted);
  console.log('Admin form: upload, edit and double-confirm deletion passed using memory only');
}finally{await browser.close();server.close()}
