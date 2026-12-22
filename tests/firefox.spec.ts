import {test,expect} from '@playwright/test';
import {preview} from 'astro';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

let server: Awaited<ReturnType<typeof preview>>;
test.beforeAll(async()=>{
  server=await preview({server:{host:'127.0.0.1',port:4381}});
});
test.afterAll(async()=>{await server?.stop()});

test('Firefox: find a course PDF, filter, preview and download the original',async({browser,page})=>{
  expect(browser.browserType().name()).toBe('firefox');
  console.log('Firefox',browser.version());
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.port+'/courses/calculus/');
  const pdf=page.locator('.file-list li[data-kind="pdf"]').first();
  const name=await pdf.locator('strong').innerText();
  const search=page.locator('#lookup input[type=search]');
  await search.fill(name);
  await page.locator('[aria-controls=criteria]').click();
  await page.selectOption('#criteria [name=type]','PDF');
  const rows=page.locator('.file-list li:visible');
  await expect(rows.first()).toContainText(name);
  await rows.first().locator('button[data-kind=pdf]').click();
  const canvas=page.locator('#surface canvas');
  await expect(canvas).toBeVisible({timeout:15000});
  const width=await canvas.evaluate(el=>el.clientWidth);
  await page.locator('#zoom button:last-child').click();
  await expect.poll(()=>canvas.evaluate(el=>el.clientWidth)).toBeGreaterThan(width);
  const link=page.locator('#preview a[download]');
  const path=new URL(await link.evaluate(el=>(el as HTMLAnchorElement).href)).pathname;
  const pending=page.waitForEvent('download');
  await link.click();
  const file=await pending;
  expect(file.suggestedFilename()).toBe(name);
  expect((await readFile(await file.path())).equals(await readFile(join('dist',decodeURIComponent(path))))).toBe(true);
  await page.keyboard.press('Escape');
  await page.click('#clear-files');
  await expect(search).toHaveValue('');
  await expect(rows).toHaveCount(await page.locator('.file-list li').count());
  expect(errors).toEqual([]);
});
