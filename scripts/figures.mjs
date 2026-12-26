import {firefox} from '@playwright/test';
import {preview} from 'astro';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4365}});
const baseURL=process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port;
const browser=await firefox.launch({headless:true});
await mkdir('.local/living',{recursive:true});
try{
 for(const [width,height,dpr] of [[1440,900,1],[768,1024,1],[390,844,2]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,reducedMotion:'no-preference'});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const prototype=CanvasRenderingContext2D.prototype,paint=prototype.putImageData;
    window.paintTimes=[];
    prototype.putImageData=function(...args){
      if(this.canvas.classList.contains('dust'))window.paintTimes.push(performance.now());
      return paint.apply(this,args);
    };
  });
  await page.goto('/');
  await page.waitForFunction(()=>document.querySelector('.dust').width===innerWidth*devicePixelRatio);
  const label=()=>page.locator('.swarm').getAttribute('aria-label');
  const frame=()=>page.evaluate(()=>['.dust','.swarm'].map(layer=>{
    const c=document.querySelector(layer);
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let hash=0;
    for(let i=3;i<pixels.length;i+=4)hash=Math.imul(hash,31)+pixels[i]|0;
    return hash;
  }));
  await page.mouse.click(15,height*.55);
  assert.equal(await label(),'The Whale. Next particle formation');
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
  for(const name of ['Swan','Butterfly','Dragon','Pig','Whale']){
    const [x,y]=await target();
    if(width<900)await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await page.waitForFunction(n=>document.querySelector('.swarm').ariaLabel.startsWith('The '+n),name);
    await page.waitForTimeout(1450);
    if(name==='Dragon'||name==='Pig'){
      await page.evaluate(()=>window.paintTimes.length=0);
      await page.waitForTimeout(1400);
      const fps=await page.evaluate(()=>{
        const t=window.paintTimes;
        return (t.length-1)*1000/(t.at(-1)-t[0]);
      });
      assert(Number.isFinite(fps)&&fps>0,'no frames');
      console.log(width,name,'actual particle paints/s',fps.toFixed(1));
    }
    if(name==='Dragon'||name==='Pig')await page.screenshot({path:'.local/living/'+width+name+'.jpg',quality:93});
    await page.getByLabel('Pause animation').click();
    const frozen=await frame();
    await page.waitForTimeout(250);
    assert.deepEqual(await frame(),frozen,'both layers should pause');
    await page.getByLabel('Play animation').click();
    await page.waitForTimeout(300);
    const resumed=await frame();
    assert(resumed.every((value,i)=>value!==frozen[i]),'both layers should resume');
    console.log(width,name,'switch, pause and resume OK');
  }
  const [x,y]=await target();
  await page.mouse.move(x,y);
  await page.mouse.down();await page.mouse.move(x+22,y);await page.mouse.move(x,y);await page.mouse.up();
  assert.equal(await label(),'The Whale. Next particle formation');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByLabel('Play animation').waitFor();
  for(const name of ['Swan','Butterfly','Dragon','Pig','Whale']){
    await page.locator('.swarm').press(name==='Pig'?'Space':'Enter');
    await page.waitForTimeout(90);
    assert.equal(await label(),'The '+name+'. Next particle formation');
    if(name==='Dragon'||name==='Pig'){
      const snapshot=await frame();
      await page.waitForTimeout(180);
      assert.deepEqual(await frame(),snapshot,'reduced motion should be still');
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();await server?.stop()}
