import {chromium} from '@playwright/test';
import {preview} from 'astro';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4365}});
const baseURL=process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port;
const browser=await chromium.launch({channel:'chrome'});
await mkdir('.local/revision',{recursive:true});
try{
 for(const [width,height,dpr] of [[1440,900,1],[390,844,2]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,reducedMotion:'no-preference'});
  page.setDefaultTimeout(7000);
  await page.goto('/');
  await page.waitForFunction(()=>document.querySelector('.dust').width===innerWidth*devicePixelRatio);
  const label=page.locator('.caption em');
  await page.mouse.click(15,height*.55);
  assert.equal(await label.innerText(),'The Whale');
  const target=()=>page.locator('.dust').evaluate(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let best=0,bx=0,by=0;
    const r=10*devicePixelRatio;
    for(let y=r;y<c.height-r;y+=r)for(let x=r;x<c.width-r;x+=r){
      let sum=0;
      for(let j=y-r;j<y+r;j++)for(let i=x-r;i<x+r;i++)sum+=data[4*(j*c.width+i)+3];
      if(sum>best){best=sum;bx=x;by=y}
    }
    return [bx/devicePixelRatio,by/devicePixelRatio];
  });
  for(const name of ['Swan','Butterfly','Whale']){
    const [x,y]=await target();
    if(width<600)await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await page.waitForFunction(n=>document.querySelector('.caption em').textContent==='The '+n,name);
    await page.waitForTimeout(1650);
    await page.screenshot({path:'.local/revision/'+width+name+'.jpg',quality:93});
    console.log(width,name);
  }
  const [x,y]=await target();
  await page.mouse.move(x,y);
  await page.mouse.down();await page.mouse.move(x+22,y);await page.mouse.move(x,y);await page.mouse.up();
  assert.equal(await label.innerText(),'The Whale');
  await page.close();
 }
}finally{await browser.close();await server?.stop()}
