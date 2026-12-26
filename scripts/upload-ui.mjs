import {firefox} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import assert from 'node:assert/strict';
import {handler} from '../worker/index.mjs';
import {createHash} from 'node:crypto';

const db={head:'0',list:[],stage(bytes){
  return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
},commit(p){
  this.list=p.list;
  return this.head=String(Number(this.head)+1);
}};
const app=handler(async()=>true,async()=>db);
const server=createServer(async(req,res)=>{
  const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,
    ...(req.method==='POST'?{duplex:'half',body:Readable.toWeb(req)}:{})});
  const result=await app(request,{SESSION_KEY:'local-ui-test',ASSETS:{fetch:async()=>new Response(
    await readFile('worker/ui/'+(req.url==='/'?'index.html':'admin.js')),
    {headers:{'Content-Type':req.url==='/'?'text/html; charset=utf-8':'text/javascript'}})}});
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await firefox.launch({headless:true});
try{
  for(const width of [390,1280]){
    db.list=[];
    const page=await browser.newPage({viewport:{width,height:844}});
    page.setDefaultTimeout(5000);
    page.on('pageerror',console.error);
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.click('#add');
    const files=['第一份.txt','第二份.txt','第三份.txt'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from(name)}));
    const picker=page.locator('[name=file]');
    const chooseSize=bytes=>picker.evaluate((input,n)=>{
      const transfer=new DataTransfer();
      const bytes=new Uint8Array(n);
      bytes.set(new TextEncoder().encode('%PDF-1.7'));
      transfer.items.add(new File([bytes],'size.pdf'));
      input.files=transfer.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
      return input.validationMessage;
    },bytes);
    assert.match(await chooseSize(104857601),/单文件最大 100 MB/);
    assert.equal(await chooseSize(104857600),'');
    await picker.setInputFiles(files);
    await page.selectOption('[name=course]','linear-algebra');
    await page.selectOption('[name=purpose]','讲义');
    await page.fill('[name=tags]','春季，复习');
    const row=page.locator('#queue details').nth(1);
    await row.locator('summary').click();
    await row.getByLabel('课程').selectOption('calculus');
    await row.getByLabel('用途').selectOption('试卷');
    await row.getByLabel(/标签/).fill('期末');
    await page.fill('[name=tags]','春季，重点');
    await row.getByLabel(/显示名称/).fill('扩展名错误.pdf');
    assert(await page.locator('#editor').evaluate(el=>el.scrollWidth<=el.clientWidth));
    const save=async()=>{
      await page.check('[name=public]');
      await page.click('#editor [type=submit]');
    };
    await save();
    await page.getByText(/已上传 2 份，未完成 1 份/).last().waitFor();
    assert.equal(db.list.length,2);
    assert.equal(db.list[0].course,'linear-algebra');
    assert.equal(db.list[0].purpose,'讲义');
    assert.deepEqual(db.list[0].tags,['春季','重点']);
    await page.locator('#queue').getByLabel(/显示名称/).fill('新名称.txt');
    await save();
    await page.waitForSelector('#editor',{state:'hidden'});
    assert.equal(db.list.length,3);
    assert.equal(db.list[2].course,'calculus');
    assert.equal(db.list[2].purpose,'试卷');
    assert.deepEqual(db.list[2].tags,['期末']);
    await page.locator('tbody button').filter({hasText:'编辑'}).first().click();
    assert.equal(await picker.evaluate(el=>el.multiple),false);
    assert.match(await chooseSize(104857601),/单文件最大 100 MB/);
    assert.equal(await chooseSize(104857600),'');
    await page.click('#cancel');
    await page.click('#add');
    await page.selectOption('[name=course]','regional-ecology');
    await picker.setInputFiles([{...files[0],name:'single.txt'}]);
    await save();
    await page.waitForSelector('#editor',{state:'hidden'});
    assert.equal(db.list.length,4);
    assert.equal(db.list.at(-1).course,'regional-ecology');
    await page.click('#add');
    await chooseSize(104857600);
    await save();
    await page.waitForSelector('#editor',{state:'hidden',timeout:60000});
    assert.equal(db.list.at(-1).parts.length,25);
    assert.equal(db.list.at(-1).bytes,104857600);
    console.log(width,'100 MiB browser upload passed');
    console.log(width,'batch, retry, overrides, single upload passed');
    await page.close();
  }
}finally{await browser.close();server.close()}
