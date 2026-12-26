import assert from 'node:assert/strict';
import {preview} from 'astro';
import {firefox} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

const server=await preview({server:{host:'127.0.0.1',port:4631}});
const browser=await firefox.launch();
try{
  await mkdir('.local/living',{recursive:true});
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  const inspect=a=>a.evaluate(el=>{
    const svg=el.querySelector('.seal'),label=el.querySelector('.link-title');
    const style=getComputedStyle(label);
    const {width,height}=svg.getBoundingClientRect();
    return {color:getComputedStyle(svg).color,title:style.color,line:style.backgroundSize,width,height,
      parts:[...svg.querySelectorAll('.gesture,.trace')].map(g=>getComputedStyle(g).transform+' '+getComputedStyle(g).strokeDashoffset)};
  });
  for(const route of ['disciplines','courses']){
    await p.goto('http://127.0.0.1:'+server.port+'/'+route+'/');
    await p.evaluate(()=>document.fonts.ready);
    const links=p.locator('.fields a,.catalogue a.course');
    for(const link of await links.all()){
      await p.mouse.move(1,1);
      await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
      const before=await inspect(link);
      await link.locator('.seal').hover();
      await p.waitForTimeout(380);
      const after=await inspect(link);
      const path=await link.getAttribute('href');
      assert.notEqual(after.color,before.color,path);
      assert.notEqual(after.title,before.title,path);
      assert.notEqual(after.line,before.line,path);
      assert.notDeepEqual(after.parts,before.parts,path);
      assert.equal(before.width,after.width);
      assert.equal(before.height,after.height);
      if(path.includes('regional-ecology'))await link.screenshot({path:'.local/living/ecology-hover.png'});
    }
    await p.mouse.move(1,1);
    await p.keyboard.press('Tab');
    await links.first().focus();
    await p.waitForTimeout(370);
    const focus=await inspect(links.first());
    assert.equal(focus.color,focus.title);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.mouse.move(1,1);
    await p.locator('#find').focus();
    const still=await inspect(links.first());
    await links.first().hover();
    const hover=await inspect(links.first());
    assert.notEqual(still.color,hover.color);
    assert.deepEqual(still.parts,hover.parts);
    await p.emulateMedia({reducedMotion:'no-preference'});
    console.log(route,await links.count(),'hover, title rule, keyboard and reduced motion OK');
  }
}finally{await browser.close();await server.stop()}
