import {firefox} from '@playwright/test';
import assert from 'node:assert/strict';
import {preview} from 'astro';
import {mkdir} from 'node:fs/promises';

const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4648}});
const browser=await firefox.launch();
try{
  await mkdir('.local/living',{recursive:true});
  const page=await browser.newPage({viewport:{width:1320,height:820},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const proto=CanvasRenderingContext2D.prototype,paint=proto.putImageData;
    window.frames=[];
    proto.putImageData=function(...args){
      if(this.canvas.classList.contains('dust'))window.frames.push(performance.now());
      return paint.apply(this,args);
    };
  });
  await page.goto(process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port);
  const canvas=page.locator('.swarm'),pause=page.locator('.pause');
  await pause.waitFor();
  for(let i=0;i<3;i++)await canvas.press('Enter');
  await page.waitForTimeout(200);
  const sample=()=>page.evaluate(()=>{
    let hash=0,hot=0;
    for(const layer of ['.swarm','.dust']){
      const c=document.querySelector(layer);
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      for(let i=0;i<rgba.length;i+=4){
        hash=Math.imul(hash,31)+rgba[i+3]|0;
        if(layer==='.swarm'&&rgba[i+3]>40&&rgba[i]>213&&rgba[i+1]<180&&rgba[i+2]<75)hot++;
      }
    }
    return {hash,hot};
  });
  const still=await sample();
  await page.waitForTimeout(300);
  assert.deepEqual(await sample(),still);
  assert.equal(still.hot,0);
  await pause.click();
  for(const name of ['Dragon','Pig']){
    await page.waitForFunction(name=>document.querySelector('.swarm').ariaLabel.startsWith('The '+name),name);
    await page.evaluate(()=>window.frames.length=0);
    await page.waitForTimeout(name==='Dragon'?5880:4530);
    await pause.click();
    const frozen=await sample();
    if(name==='Dragon')assert(frozen.hot>90,'flame visible');
    else assert.equal(frozen.hot,0,'no leftover flame');
    await page.screenshot({path:'.local/living/'+name+'-action.jpg',quality:94});
    await page.waitForTimeout(180);
    assert.deepEqual(await sample(),frozen);
    const fps=await page.evaluate(()=>1000*(window.frames.length-1)/(window.frames.at(-1)-window.frames[0]));
    console.log(name,fps.toFixed(1),'canvas paints/s',frozen.hot,'amber pixels');
    await pause.click();
    await page.waitForTimeout(180);
    assert.notEqual((await sample()).hash,frozen.hash);
    // Click an occupied patch of the actual projected figure, not the flame.
    const point=await page.locator('.dust').evaluate(c=>{
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let peak=0,pos;
      for(let y=290;y<480;y+=24)for(let x=470;x<752;x+=24){
        let total=0;
        for(let j=y-12;j<y+12;j++)for(let i=x-12;i<x+12;i++)total+=pixels[4*(j*c.width+i)+3];
        if(total>peak){peak=total;pos=[x,y]}
      }
      return pos;
    });
    assert(point);
    await page.mouse.click(...point);
    await page.waitForTimeout(120);
    assert.equal((await sample()).hot,0);
    assert((await canvas.getAttribute('aria-label')).includes(name==='Dragon'?'Pig':'Whale'));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server?.stop()}
