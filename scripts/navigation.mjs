import assert from 'node:assert/strict';
import {firefox} from '@playwright/test';
import {preview} from 'astro';

const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4638}});
const baseURL=process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port;
const browser=await firefox.launch();
try{
  for(const mobile of process.argv.includes('--mobile')?[true]:[false,true]){
    const page=await browser.newPage({baseURL,viewport:mobile?{width:390,height:844}:{width:1280,height:820},
      hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference'});
    page.setDefaultTimeout(6000);
    await page.goto('/');
    await page.evaluate(()=>document.fonts.ready);
    if(mobile)await page.locator('#toggle').tap();
    const controls=page.locator('header :is(a,button):visible');
    const inspect=el=>el.evaluate(node=>{
      const s=getComputedStyle(node);
      const line=getComputedStyle(node.querySelector('span')??node,'::before');
      const accent=getComputedStyle(node).getPropertyValue('--accent').trim().slice(1);
      const rgb=accent.match(/../g).map(v=>parseInt(v,16)).join(', ');
      return {background:s.backgroundColor,image:s.backgroundImage,shadow:s.boxShadow,
        isGold:s.color==='rgb('+rgb+')',focus:node.matches(':focus-visible'),outline:s.outlineStyle,
        underline:line.content!=='none'&&new DOMMatrix(line.transform).a>.99};
    });
    const transparent=state=>{
      assert.equal(state.background,'rgba(0, 0, 0, 0)');
      assert.equal(state.image,'none');
      assert.equal(state.shadow,'none');
    };
    // Keep this page for the full set of press states.
    await page.evaluate(()=>document.querySelector('header').addEventListener('click',window.suppressClick=event=>{event.preventDefault();event.stopPropagation()},true));
    for(const el of await controls.all()){
      const isLink=await el.evaluate(node=>node.matches('a'));
      const rest=await inspect(el);
      transparent(rest);
      if(await el.getAttribute('aria-current'))assert(rest.underline&&rest.isGold);
      await el.hover();
      await page.waitForTimeout(mobile?20:300);
      const hover=await inspect(el);
      transparent(hover);
      assert(hover.isGold&&(!isLink||hover.underline));
      await page.mouse.down();
      await page.waitForTimeout(mobile?20:180);
      transparent(await inspect(el));
      await page.mouse.up();
      await page.mouse.move(2,300);
      await page.keyboard.press('Tab');
      await el.focus();
      await page.waitForTimeout(mobile?25:300);
      const focus=await inspect(el);
      transparent(focus);
      assert(focus.focus&&focus.outline==='solid'&&focus.isGold&&(!isLink||focus.underline));
    }
    if(mobile){
      await page.evaluate(()=>document.querySelector('header').removeEventListener('click',window.suppressClick,true));
      await page.locator('header nav a[href="/disciplines/"]').tap();
      await page.waitForURL('**/disciplines/');
      await page.locator('#toggle').tap();
      const current=await inspect(page.locator('header nav [aria-current]'));
      transparent(current);
      assert(current.isGold&&current.underline);
    }
    console.log(mobile?'390 touch':'1280 desktop',await controls.count(),'transparent hover, press, focus, current OK');
    await page.close();
  }
}finally{await browser.close();await server?.stop()}
