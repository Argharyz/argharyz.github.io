import {firefox} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await firefox.launch({headless:true});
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
  assert(idle[0]>0 && next[0]>0 && idle[1]>0 && next[1]>0,'both layers must keep moving');
  // A moving body can cover more pixels in a long idle interval than during
  // a short pointer sample. Compare the same pose with and without input.
  await page.addInitScript(()=>{
    let t=0;
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(()=>fn(t));
    window.stepFrame=()=>new Promise(resolve=>{t+=40;raf(()=>raf(resolve))});
  });
  async function trace(pointer){
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('.dust').width===innerWidth*devicePixelRatio);
    return page.evaluate(async pointer=>{
      const c=document.querySelector('.dust'),surface=document.querySelector('.swarm');
      const x=innerWidth<700?215:775,y=innerWidth<700?328:365;
      const sample=()=>{
        const hash=(x,y,r)=>{
          const d=devicePixelRatio;
          const data=c.getContext('2d').getImageData((x-r)*d,(y-r)*d,2*r*d,2*r*d).data;
          let total=0;
          for(let i=3;i<data.length;i+=4)total=Math.imul(total,31)+data[i]|0;
          return total;
        };
        return [hash(x,y,32),hash(innerWidth*.27,innerHeight*.54,25)];
      };
      await window.stepFrame();
      if(pointer)surface.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,isPrimary:true}));
      for(let i=0;i<5;i++)await window.stepFrame();
      const moved=sample();
      surface.dispatchEvent(new PointerEvent('pointerleave'));
      for(let i=0;i<25;i++)await window.stepFrame();
      return [moved,sample()];
    },pointer);
  }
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
  await page.emulateMedia({reducedMotion:'no-preference'});
  const control=await trace(false),interaction=await trace(true);
  assert.notEqual(control[0][0],interaction[0][0],'local response');
  assert.equal(control[0][1],interaction[0][1],'distant area unchanged');
  assert.deepEqual(control[1],interaction[1],'pointer displacement fully settled');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Motion checks passed',width);
 }
} finally {await browser.close()}
