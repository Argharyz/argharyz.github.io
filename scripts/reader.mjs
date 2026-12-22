import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {preview} from 'astro';
const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4359}});
const baseURL=process.env.ARCHIVE_URL || 'http://127.0.0.1:'+server.port;
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
await mkdir('.local/files',{recursive:true});
try{
 for(const [width,height] of [[1440,960],[390,844],[768,1024],[320,640]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url())});
  async function shot(label){
    await page.evaluate(()=>document.fonts.ready);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow');
    await page.screenshot({path:'.local/files/'+width+'-'+label+'.jpg',quality:92,fullPage:!['pdf','image','text'].includes(label)});
  }
  await page.goto('/courses/calculus/');
  await shot('course');
  const rows=page.locator('.file-list li:visible');
  const search=page.locator('#lookup input[type=search]');
  for(const [word,count] of [['tangent.pdf',1],['极限',1],['平均变化率',1],['笔记',2],['LaTeX',1]]){
    await search.fill(word);assert.equal(await rows.count(),count,word);
  }
  await search.fill('');
  await page.locator('#lookup button').first().click();
  const pick=(key,value)=>page.selectOption('#criteria [name='+key+']',value);
  await pick('year','2026');await pick('month','12');await pick('type','PDF');await pick('purpose','习题');
  assert.equal(await rows.count(),1);
  await page.fill('[name=from]','2026-12-23');assert.equal(await rows.count(),0);
  await page.click('#clear-files');
  await page.check('[value="导数"]');await page.check('[value="练习"]');
  assert.equal(await rows.count(),1);
  await pick('mode','or');assert.equal(await rows.count(),2);
  await page.evaluate(()=>scrollTo(0,0));
  await page.waitForTimeout(320);
  await shot('search');await page.click('#clear-files');
  await page.locator('#lookup button').first().click();
  const tabs=page.locator('.file-tabs button');
  for(const [index,count] of [[1,2],[2,1],[3,2],[0,5]]){
    await tabs.nth(index).click();
    assert.equal(await rows.count(),count);
  }
  const names=()=>rows.locator('strong').allTextContents();
  await page.selectOption('#order','az');
  const sorted=await names();
  for(const mode of ['size-desc','upload-desc']){
    await page.selectOption('#order',mode);
    const values=await rows.evaluateAll((items,m)=>items.map(r=>m==='size-desc'?Number(r.dataset.bytes):Date.parse(r.dataset.uploaded)),mode);
    assert.deepEqual(values,[...values].sort((a,b)=>b-a));
  }
  await page.selectOption('#order','za');
  assert.deepEqual(await names(),sorted.reverse());
  // Use a temporary older date because all launch samples share one date.
  const stamp=await rows.first().locator('time').elementHandle();
  const originalDate=await stamp.evaluate(el=>el.dateTime);
  await stamp.evaluate(el=>el.dateTime='2000-01-01');
  await page.selectOption('#order','oldest');
  assert.equal(await rows.first().locator('time').getAttribute('datetime'),'2000-01-01');
  await page.selectOption('#order','recent');
  assert.equal(await rows.last().locator('time').getAttribute('datetime'),'2000-01-01');
  await stamp.evaluate((el,date)=>el.dateTime=date,originalDate);
  await page.selectOption('#order','oldest');
  const dates=await rows.locator('time').allTextContents();
  assert.deepEqual(dates,[...dates].sort());
  await page.selectOption('#order','recent');
  if(width===1440){
    for(const a of await rows.locator('a[download]').all()){
      const pending=page.waitForEvent('download');
      await a.click();
      const file=await pending;
      assert.equal(file.suggestedFilename(),await a.getAttribute('download'));
      const path=await a.getAttribute('href');
      const original=path.startsWith('/originals/')?path.replace('/originals/','src/notes/'):'static'+path;
      assert.deepEqual(await readFile(await file.path()),await readFile(original));
    }
  }
  for(const kind of ['pdf','image','text']){
    await page.locator('button[data-kind="'+kind+'"]').click();
    const item=page.locator('#surface '+({pdf:'canvas',image:'img',text:'pre'})[kind]);
    await item.waitFor();
    if(kind==='text')assert((await item.textContent()).includes('documentclass'));
    else{
      const start=await item.evaluate(e=>e.clientWidth);
      await page.getByLabel('放大',{exact:true}).click();
      await page.waitForFunction(w=>document.querySelector('#surface canvas,#surface img')?.clientWidth>w,start);
      await page.getByLabel('缩小',{exact:true}).click();
      await page.waitForFunction(w=>document.querySelector('#surface canvas,#surface img')?.clientWidth===w,start);
    }
    await shot(kind);
    await page.keyboard.press('Escape');
  }
  await page.locator('a[href$="/limits/"]').click();
  await page.waitForURL('**/limits/');
  await shot('limits');
  assert(await page.locator('.katex-display math mtable').count());
  await page.goto('/courses/calculus/derivative/');
  assert(await page.locator('.katex-display math mtable').count()>=5);
  await page.goto('/courses/calculus/');
  await page.locator('#theme').click();
  await shot('dark');
  await page.close();
  console.log('Passed',width);
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();await server?.stop()}
