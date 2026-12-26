import assert from 'node:assert/strict';
import {preview} from 'astro';
import {firefox} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

const server=process.env.ARCHIVE_URL?null:await preview({server:{host:'127.0.0.1',port:4631}});
const baseURL=process.env.ARCHIVE_URL||'http://127.0.0.1:'+server.port;
const browser=await firefox.launch();
const plates=[];
const selected=process.argv.slice(2);
try{
  const p=await browser.newPage({baseURL,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  for(const route of ['disciplines','courses']){
    await p.goto('/'+route+'/');
    await p.evaluate(()=>document.fonts.ready);
    const links=p.locator('.fields a,.catalogue a.course');
    for(const link of await links.all()){
      const id=await link.locator('.seal').getAttribute('data-emblem');
      if(selected.length&&!selected.includes(id))continue;
      await p.mouse.move(1,1);
      await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
      const result=await link.evaluate(a=>{
        const svg=a.querySelector('.seal'),ink=svg.querySelector('.engraving');
        const nodes=[...ink.querySelectorAll('*')].filter(n=>n instanceof SVGGeometryElement);
        const moving=nodes.filter(n=>n.closest('[data-track]'));
        const snapshot=()=>svg.outerHTML;
        const initial=snapshot(),duration=+svg.dataset.duration;
        const require=(test,why)=>{if(!test)throw Error(svg.dataset.emblem+' '+why)};
        require(moving.length>0,'missing motion');
        const pose=()=>[...ink.querySelectorAll('[data-track]')].map(n=>n.getAttributeNames().sort().map(k=>n.getAttribute(k)).join(' ')).join('|');
        const start=pose();

        let max=0,frames=0;
        // Include the transformed stroke envelope, also for hidden or dashed paths.
        function check(parts){
          for(const n of parts){
            const m=new DOMMatrix(),length=n.getTotalLength();
            for(let el=n;el!==ink;el=el.parentNode){
              const list=el.transform.baseVal;
              for(let j=list.numberOfItems-1;j>=0;j--){
                const a=list.getItem(j).matrix;
                m.preMultiplySelf(new DOMMatrix([a.a,a.b,a.c,a.d,a.e,a.f]));
              }
            }
            const axis=m.a*m.a+m.b*m.b+m.c*m.c+m.d*m.d;
            const det=m.a*m.d-m.b*m.c;
            const stretch=Math.sqrt(.5*(axis+Math.sqrt(Math.max(0,axis*axis-4*det*det))));
            const style=getComputedStyle(n);
            const stroke=style.stroke==='none'?0:parseFloat(style.strokeWidth)*stretch*.5;
            const steps=Math.max(1,Math.ceil(length*stretch/1.5));
            for(let k=0;k<=steps;k++){
              const point=n.getPointAtLength(length*k/steps);
              const x=m.a*point.x+m.c*point.y+m.e,y=m.b*point.x+m.d*point.y+m.f;
              const r=Math.hypot(x,y)+stroke;
              require(r<=65,'unsafe radius '+r+' '+n.outerHTML.slice(0,130));
              max=Math.max(max,r);
            }
          }
          const page=ink.querySelector('[data-track="leaf"]');
          if(page){
            for(const [f,y] of [[0,-20],[1,37]]){
              const pt=page.getPointAtLength(f?page.getTotalLength()-57:0);
              require(Math.hypot(pt.x,pt.y-y)<.05,'spine detached');
            }
          }
          frames++;
        }
        check(nodes);
        // Step only callbacks scheduled by this synchronous test, leaving other
        // browser frames and the production timeline untouched.
        const native=window.requestAnimationFrame;
        const queue=[];
        window.requestAnimationFrame=fn=>queue.push(fn);
        const point=inside=>a.dispatchEvent(new PointerEvent(inside?'pointerenter':'pointerleave',{pointerType:'mouse'}));
        const frame=()=>{require(queue.length===1,'unexpected animation count '+queue.length);queue.shift()(now+=1000/60)};
        let now=performance.now(),middle;
        try{
          point(true);
          for(let i=0;queue.length&&i<200;i++){
            frame();
            if(i===Math.round(duration*(svg.dataset.emblem==='languages'?.27:.36)*60/1000))middle=snapshot();
            check(moving);
          }
          const end=snapshot();
          require(middle&&pose()!==start&&!queue.length,'incomplete hover');
          point(false);
          while(queue.length&&frames<350){frame();check(moving)}
          require(pose()===start,'return mismatch');
          point(true);frame();frame();frame();
          const before=pose();
          point(false);point(true);point(false);
          require(pose()===before,'jump on reversal');
          for(let i=0;i<80&&queue.length;i++)frame();
          require(!queue.length&&pose()===start,'overlapping animation');
          return {initial,middle,end,max,frames};
        }finally{window.requestAnimationFrame=native}
      });
      const inspect=()=>link.evaluate(a=>{
        const svg=a.querySelector('.seal'),title=a.querySelector('.link-title');
        const {width,height}=svg.getBoundingClientRect();
        return {color:getComputedStyle(svg).color,title:getComputedStyle(title).color,
          line:getComputedStyle(title).backgroundSize,width,height,pose:svg.innerHTML};
      });
      const before=await inspect();
      await link.locator('.seal').hover();
      await p.waitForTimeout(340);
      const after=await inspect();
      for(const key of ['color','title','line','pose'])assert.notEqual(after[key],before[key],id+' '+key);
      assert.equal(after.width,before.width);
      assert.equal(after.height,before.height);
      await p.mouse.move(1,1);
      await p.waitForTimeout(330);
      await p.keyboard.press('Tab');
      await link.focus();
      await p.waitForTimeout(350);
      const focus=await inspect();
      assert.equal(focus.color,focus.title);
      assert.notEqual(focus.pose,before.pose,id+' focus');
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.locator('#find').focus();
      await p.waitForTimeout(60);
      const still=await inspect();
      await link.hover();
      const reduced=await inspect();
      assert.notEqual(still.color,reduced.color);
      assert.equal(still.pose,reduced.pose,id+' reduced motion');
      await p.mouse.move(1,1);
      await p.emulateMedia({reducedMotion:'no-preference'});
      plates.push({id,...result});
      console.log(id,result.frames,'poses, outer radius',result.max.toFixed(2));
    }
  }
  assert.deepEqual(errors,[]);
  assert.equal(plates.length,selected.length||13);
  if(process.env.PLATES){
    await mkdir('.local/emblems',{recursive:true});
    await p.evaluate(plates=>{
      const sheet=document.createElement('section');
      sheet.id='proof';
      const columns=Math.min(plates.length,5);
      sheet.style.cssText='width:'+columns*220+'px;display:grid;grid-template-columns:repeat('+columns+',220px);background:var(--base);padding:16px 0';
      for(const {id,initial,middle,end} of plates){
        const article=document.createElement('div');
        article.style.cssText='text-align:center;padding:10px 0;font:16px Manrope';
        article.textContent=id;
        for(const svg of [initial,middle,end]){
          const el=new DOMParser().parseFromString(svg,'text/html').body.firstElementChild;
          el.style.cssText='display:block;width:208px;margin:auto;'+(svg===initial?'':'color:var(--accent)');
          article.append(el);
        }
        sheet.append(article);
      }
      document.body.replaceChildren(sheet);
    },plates);
    await p.locator('#proof').screenshot({path:'.local/emblems/'+process.env.PLATES+'.png'});
  }
}finally{await browser.close();await server?.stop()}
