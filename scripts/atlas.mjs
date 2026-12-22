import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const baseURL=process.env.ARCHIVE_URL || 'http://localhost:4321';
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
await mkdir('.local/phase2',{recursive:true});
try{
 const page=await browser.newPage({baseURL,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 page.setDefaultTimeout(7500);
 if(!process.env.ARCHIVE_URL) await page.route(baseURL+'/**',route=>{
   const path=new URL(route.request().url()).pathname;
   return route.fulfill({path:'dist'+path+(path.endsWith('/')?'index.html':'')});
 });
 async function shot(name){
   await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
   await page.screenshot({path:'.local/phase2/'+name+'.jpg',quality:91});
 }
 for(const [width,height] of [[1366,900],[390,844],[768,1024],[320,650]]){
   await page.setViewportSize({width,height});
   await page.goto('/#overview');
   await shot(width+'-overview');
   await page.locator('a[href="/disciplines/"]').filter({hasText:'Explore the atlas'}).click();
   await shot(width+'-subjects');
   await page.locator('.fields a').first().click();
   await page.waitForURL('**/courses/?subject=mathematics');
   await page.waitForFunction(()=>document.querySelector('select').value==='mathematics');
   await shot(width+'-courses');
   await page.locator('.course:visible').first().click();
   await shot(width+'-detail');
   await page.locator('#theme').click();
   await shot(width+'-dark');
   await page.locator('#theme').click();
   console.log('Layouts',width);
 }
 await page.setViewportSize({width:1366,height:900});
 await page.goto('/disciplines/');
 const subjects=await page.locator('.fields a').evaluateAll(links=>links.map(a=>a.href));
 assert.equal(subjects.length,6);
 const visited=new Set();
 for(const url of subjects){
   await page.goto('/disciplines/');
   const key=new URL(url).searchParams.get('subject');
   await page.locator('.fields a[href$="='+key+'"]').click();
   await page.waitForFunction(k=>document.querySelector('select').value===k,key);
   const items=await page.locator('.course:visible').evaluateAll(links=>links.map(a=>[a.pathname,a.dataset.subject,a.querySelector('h2').textContent]));
   assert(items.length>0);
   for(const [path,subject,title] of items){
     assert.equal(subject,key);
     await page.locator('.catalogue a[href="'+path+'"]').click();
     assert.equal(await page.locator('h1').textContent(),title);
     assert.equal(await page.locator('.file-tabs button').count(),4);
     visited.add(path);
     await page.goBack();
     await page.waitForFunction(k=>document.querySelector('select').value===k,key);
   }
 }
 await page.goto('/courses/');
 const visible=()=>page.locator('.course:visible').count();
 assert.equal(visited.size,await visible());
 for(const [name,value] of Object.entries({subject:'mathematics',year:'2026–27',term:'Autumn',status:'Current'}))
   await page.selectOption('select[name="'+name+'"]',value);
 assert.equal(await visible(),1);
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('select[name=status]').value==='Current');
 assert.equal(await visible(),1);
 await page.selectOption('select[name=status]','Archived');
 assert.equal(await visible(),0);
 await page.locator('.filters button').focus();
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>!location.search);
 assert.equal(await visible(),visited.size);
 await page.goto('/');
 await page.emulateMedia({reducedMotion:'no-preference'});
 const scroll=y=>page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
 await scroll(320);
 await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.dust')).opacity)<.8);
 await shot('transition');
 await scroll(0);
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.dust')).opacity==='1');
 await page.emulateMedia({reducedMotion:'reduce'});
 await scroll(320);
 assert.equal(await page.locator('.dust').evaluate(c=>getComputedStyle(c).opacity),'1');
 assert.deepEqual(errors,[]);
 console.log('Verified',visited.size,'course links, filters, reset, history, scroll and reduced motion');
}finally{await browser.close()}
