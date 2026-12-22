import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.ARCHIVE_URL ?? 'http://127.0.0.1:4321';
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true});
const errors = [];
await mkdir('.local', {recursive:true});
try {
  for (const [width,height] of [[1440,900],[390,844],[320,568],[768,1024],[1366,768],[844,390],[375,667],[430,932]]) {
    const page = await browser.newPage({baseURL, viewport:{width,height},hasTouch:width<700,reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    if (!process.env.ARCHIVE_URL) {
      await page.route(baseURL+'/**', route => {
        const path = new URL(route.request().url()).pathname;
        return route.fulfill({path: 'dist'+path+(path.endsWith('/') ? 'index.html' : '')});
      });
    }
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => {if (res.status() >= 400) errors.push(res.url())});
    const visit = async url => {
      const res = await page.goto(url);
      assert(res.ok(), url);
      await page.evaluate(() => document.fonts.ready);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url+' overflows at '+width);
    };
    await visit('/');
    await page.waitForFunction(()=>document.querySelector('canvas.dust')?.width === Math.round(innerWidth * devicePixelRatio));
    const shoot = suffix => page.screenshot({path:'.local/atlas-'+width+suffix+'.jpg',quality:92});
    await shoot('');
    assert.equal(await page.locator('img,picture').count(),0);
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    if (width===1440 || width===390) {
      for (const id of ['02','03','01']) {
        await page.getByLabel('Next formation').click();
        await page.locator('.caption b',{hasText:id}).waitFor();
        if(id!=='01') await shoot('-'+id);
      }
      await page.getByLabel('Previous formation').click();
      await page.locator('.caption b',{hasText:'03'}).waitFor();
      await page.getByLabel('Next formation').click();
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.getByLabel('Pause animation').waitFor();
      const surface = (layer='.dust') => page.locator(layer).evaluate(c=>new Promise(resolve=>requestAnimationFrame(()=>{
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let sum=0;
        for(let i=3;i<pixels.length;i+=4) sum+=pixels[i];
        resolve(sum);
      })));
      const before=await surface();
      if(width===390) await page.touchscreen.tap(215,328);
      else await page.mouse.move(775,365);
      await page.waitForTimeout(200);
      assert(before>0);
      assert.notEqual(await surface(),before,'star field should react');
      await shoot('-interaction');
      await page.getByLabel('Pause animation').click();
      await page.getByLabel('Play animation').waitFor();
      const paused=await surface('.swarm');
      await page.waitForTimeout(125);
      assert.equal(paused,await surface('.swarm'),'paused animation should remain still');
      await page.getByLabel('Play animation').click();
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.enter').click();
      await page.waitForURL('**/#overview');
      await shoot('-overview');
      await page.locator('#theme').click();
      await shoot('-dark');
      await page.locator('#find').click();
      await page.locator('input').fill('armillary');
      await page.locator('input').press('Enter');
      await page.waitForURL('**/library/#sphere');
      assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
      await page.locator('#theme').click();
      if (width===390) {
        await page.locator('#toggle').click();
        await page.locator('nav a[href="/courses/"]').click();
        await page.waitForURL('**/courses/');
      }
      for (const section of ['courses','library','journal','about']) {
        await visit('/'+section+'/');
        if(section==='courses') await shoot('-courses');
      }
    }
    await page.close();
    console.log('Passed '+width+' x '+height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
