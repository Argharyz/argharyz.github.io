import assert from 'node:assert/strict';
import {preview} from 'astro';
import {firefox} from '@playwright/test';

const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4648}});
const baseURL=process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port;
const browser=await firefox.launch();
try{
  const page=await browser.newPage({baseURL,viewport:{width:1280,height:950},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  // Hold the production module until the cursor is already on the first
  // card. Aim inside the overlap before and after the filter bar opens.
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/Seal.astro*',async route=>{await gate;await route.continue()},{times:1});
  const links=page.locator('.catalogue a.course');
  const first=links.first(),badge=first.locator('.seal');
  let original;
  try{
    await page.goto('/courses/',{waitUntil:'commit'});
    await page.waitForFunction(()=>document.readyState==='interactive');
    await page.waitForTimeout(300);
    original=await badge.innerHTML();
    const box=await first.boundingBox();
    await page.mouse.move(box.x+box.width*.35,box.y+box.height*.93);
    assert(await first.evaluate(a=>a.matches(':hover')));
  }finally{release()}
  await page.waitForLoadState('load');
  assert(await first.evaluate(a=>a.matches(':hover')),'pointer left during filter restoration');
  await page.waitForFunction(html=>document.querySelector('.course .seal').innerHTML!==html,original);
  await page.mouse.move(1,1);
  await page.waitForFunction(html=>document.querySelector('.course .seal').innerHTML===html,original);
  console.log('Pointer present before script, filter layout and return OK');

  const records=new Map();
  async function inspect(link,subject){
    const svg=link.locator('svg[data-emblem]');
    const id=await svg.getAttribute('data-emblem');
    const initial=await svg.evaluate(el=>el.outerHTML);
    assert(await svg.locator('[data-track]').count()>0,id);
    if(subject)records.set(id,{subject,initial});
    else assert.equal(initial,records.get(id).initial,id+' drawing or timeline differs');
    await svg.hover();
    await link.evaluate(async a=>{
      const icon=a.querySelector('.seal'),title=a.querySelector('.link-title');
      await Promise.all(a.getAnimations({subtree:true}).filter(e=>e instanceof CSSTransition).map(e=>e.finished));
      if(!a.matches(':hover')||getComputedStyle(icon).color!==getComputedStyle(title).color||
         getComputedStyle(title).getPropertyValue('--line-scale').trim()!=='1')throw Error('hover feedback '+icon.dataset.emblem);
    });
    assert(await svg.evaluate((el,rest)=>el.outerHTML!==rest,initial),id+' static');
    await page.mouse.move(1,1);
  }
  async function checkIds(){
    const ids=await page.locator('.catalogue svg [id],.catalogue svg[id]').evaluateAll(nodes=>nodes.map(n=>n.id));
    assert.equal(new Set(ids).size,ids.length);
  }
  await checkIds();
  for(const link of await links.all())await inspect(link,await link.getAttribute('data-subject'));
  for(const subject of new Set([...records.values()].map(r=>r.subject))){
    await page.goto('/disciplines/'+subject+'/');
    await checkIds();
    for(const link of await links.all()){
      const id=await link.locator('.seal').getAttribute('data-emblem');
      assert.equal(records.get(id).subject,subject);
      await inspect(link);
      records.get(id).checked=true;
    }
  }
  assert(records.size>0&&[...records.values()].every(r=>r.checked));
  assert.deepEqual(errors,[]);
  console.log(records.size,'matching pairs with real hover, tracks and title feedback');
}finally{await browser.close();await server?.stop()}
