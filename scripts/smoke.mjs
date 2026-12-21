import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.ARCHIVE_URL ?? 'http://127.0.0.1:4321';
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true});
const errors = [];
await mkdir('.local', {recursive:true});
try {
  for (const [width,height] of [[1440,900],[390,844],[320,568],[768,1024],[1366,768],[844,390],[375,667],[430,932]]) {
    const page = await browser.newPage({baseURL, viewport:{width,height},reducedMotion:'reduce'});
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
    await page.locator('.current img').evaluate(img=>img.decode());
    const shoot = suffix => page.screenshot({path:'.local/'+width+suffix+'.jpg',quality:88});
    await shoot('');
    assert.equal(await page.locator('.art img[src]').count(),1);
    if (width===1440 || width===390) {
      for (const id of ['02','03','01']) {
        await page.getByLabel('Next artwork').click();
        await page.locator('.caption b',{hasText:id}).waitFor();
        if(id==='02') await shoot('-orbits');
      }
      await page.getByLabel('Previous artwork').click();
      await page.locator('.caption b',{hasText:'03'}).waitFor();
      await page.locator('.enter').click();
      await page.waitForURL('**/#overview');
      await shoot('-overview');
      await page.locator('#theme').click();
      await shoot('-light');
      await page.locator('#find').click();
      await page.locator('input').fill('armillary');
      await page.locator('input').press('Enter');
      await page.waitForURL('**/library/#sphere');
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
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
