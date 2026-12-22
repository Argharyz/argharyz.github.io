import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {preview} from 'astro';
const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4359}});
const baseURL=process.env.ARCHIVE_URL || 'http://127.0.0.1:'+server.port;
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
await mkdir('.local/phase3',{recursive:true});
try{
 for(const [width,height] of [[1440,960],[390,844],[768,1024],[320,640]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url())});
  async function shot(label){
    await page.evaluate(()=>document.fonts.ready);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow');
    await page.screenshot({path:'.local/phase3/'+width+'-'+label+'.jpg',quality:92,fullPage:true});
  }
  await page.goto('/courses/calculus/');
  await shot('course');
  const check=page.locator('.chapter input').first();
  await check.check();
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('progress').value===1);
  await check.uncheck();
  if(width<=960)await page.locator('.chapters summary').click();
  await page.locator('.chapters a').first().click();
  await page.waitForURL('**/#part-1');
  const preview=page.waitForResponse(r=>r.url().endsWith('/materials/tangent.pdf'));
  await page.locator('.material summary').click();
  assert((await preview).ok());
  for(const ext of ['pdf','tex']){
    const download=page.waitForEvent('download');
    await page.locator('a[download][href$=".'+ext+'"]').click();
    const file=await download;
    assert.deepEqual(await readFile(await file.path()),await readFile('static/materials/tangent.'+ext));
  }
  await page.locator('.material summary').click();
  await page.locator('.note-link').first().click();
  await page.waitForURL('**/limits/');
  await shot('limits');
  assert.equal(await page.locator('.prose table').count(),1);
  assert(await page.locator('.katex-display math mtable').count());
  await page.locator('[rel=next]').click();
  await page.waitForURL('**/derivative/');
  await shot('derivative');
  assert.equal(await page.locator('.prose blockquote').count(),2);
  assert(await page.locator('.katex-display math mtable').count()>=5);
  assert(await page.locator('pre.astro-code span').count()>2);
  assert(await page.locator('.prose img').evaluate(i=>i.naturalWidth>0));
  if(width<=960)await page.locator('aside summary').click();
  for(const link of await page.locator('aside nav a').all()){
    const hash=await link.getAttribute('href');
    await link.click();
    assert.equal(await page.locator(hash).count(),1);
    assert.equal(new URL(page.url()).hash,hash);
  }
  if(width<=960)await page.locator('aside summary').click();
  await page.locator('#theme').click();
  await shot('dark');
  await page.locator('[rel=prev]').click();
  await page.waitForURL('**/limits/');
  await page.close();
  console.log('Passed',width);
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();await server?.stop()}
