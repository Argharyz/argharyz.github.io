import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const baseURL=process.env.ARCHIVE_URL || 'http://localhost:4321';
try {
 for (const [width,height,deviceScaleFactor] of [[1440,900,1],[390,844,2]]) {
  const page=await browser.newPage({baseURL,viewport:{width,height},deviceScaleFactor,hasTouch:width<700,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(!process.env.ARCHIVE_URL) await page.route(baseURL+'/**',route=>{
    const path=new URL(route.request().url()).pathname;
    return route.fulfill({path:'dist'+path+(path.endsWith('/')?'index.html':'')});
  });
  page.setDefaultTimeout(8000);
  await page.goto('/');
  await page.waitForFunction(()=>document.querySelector('.dust').width===innerWidth*devicePixelRatio);
  const measure=()=>page.evaluate(()=>{
    const read=selector=>{
      const c=document.querySelector(selector);
      return c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    };
    const compare=(layer,x,y,r)=>{
      const data=read(layer),prev=window[layer];
      window[layer]=data;
      if(!prev)return 0;
      const d=devicePixelRatio,w=innerWidth*d;
      let sum=0;
      for(let row=Math.floor((y-r)*d);row<(y+r)*d;row++)
        for(let col=Math.floor((x-r)*d);col<(x+r)*d;col++){
          const i=(row*w+col)*4+3;
          sum+=Math.abs(data[i]-prev[i]);
        }
      return Math.round(sum/(255*d*d));
    };
    const mobile=innerWidth<700;
    return [compare('.dust',mobile?215:775,mobile?328:365,mobile?40:75),
      compare('.swarm',innerWidth/2,innerHeight*.45,innerWidth*.25)];
  });
  await measure();
  const after=async ms=>{await page.waitForTimeout(ms);return measure()};
  const idle=await after(350);
  const next=await after(350);
  if(width<700)await page.touchscreen.tap(215,328);
  else await page.mouse.move(775,365);
  const active=await after(150);
  console.log({width,idle,next,active});
  assert(idle[0]>0 && next[0]>0 && idle[1]>0 && next[1]>0,'both layers must keep moving');
  assert(active[0]>idle[0],'pointer must increase local movement');
  await page.mouse.move(0,0);
  await page.waitForTimeout(1100);
  await measure();
  const settled=await after(150);
  console.log({settled});
  assert(settled[0]<active[0]);
  const scroll=y=>page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
  await scroll(height+100);
  await page.waitForTimeout(250);
  await measure();
  assert.deepEqual(await after(220),[0,0]);
  await scroll(0);
  await page.waitForTimeout(250);
  await measure();
  assert((await after(300))[0]>0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(200);
  await measure();
  assert.deepEqual(await after(250),[0,0]);
  await page.getByLabel('Play animation').click();
  assert((await after(350))[0]>0);
  await page.getByLabel('Pause animation').click();
  await measure();
  assert.deepEqual(await after(250),[0,0]);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Motion checks passed',width);
 }
} finally {await browser.close()}
