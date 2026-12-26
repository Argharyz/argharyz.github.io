import { form, randomStream } from './figures';
import {StarFire} from './breath';
import { Rig } from './living';
import { particleLayer } from './discs';
import { LocalFlow } from './flow';
import { drawSky, star, type Ink } from './sky';

type Field = {landmarks:number; rig:Rig; mask:Uint8Array; radius:Float32Array; gold:Uint8Array};
const tau=2*Math.PI;

export function mountSky(root:HTMLElement) {
  const canvas=root.querySelector<HTMLCanvasElement>('.swarm')!;
  const sky=root.querySelector<HTMLCanvasElement>('.sky')!;
  const field=root.querySelector<HTMLCanvasElement>('.dust')!;
  const ctx=canvas.getContext('2d')!;
  const backdrop=sky.getContext('2d')!;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pause=root.querySelector<HTMLButtonElement>('.pause')!;
  const count=innerWidth<650?7400:innerWidth<1050||navigator.hardwareConcurrency<=4?14800:22600;
  const rnd=randomStream(9322);
  const seeds=Array.from({length:count},()=>({
    r:.5+Math.pow(rnd(),3)*1.66, phase:rnd()*tau,
    jitter:rnd()**6*7, twinkle:rnd(), dx:0,dy:0,vx:0,vy:0,
  }));

  // Keep the exact seeded positions and inks. Slightly reduce the radius of
  // overlapping discs once per formation, without a per-frame neighbour pass.
  function prepare(index:number):Field {
    const {points,mask}=form(index,count);
    // Exchange positions, never particles. The face stays legible even
    // when a large twinkling star would land on an eye or a nostril.
    if(index===3||index===4){
      let spare=25;
      for(let i=25;i<count;i++){
        if(seeds[i].twinkle<=.99)continue;
        if(index===4?(points[i].x>518||points[i].y<183||points[i].y>350):points[i].x<780)continue;
        while(spare<count&&(seeds[spare].twinkle>.99||(index===4?points[spare].x<532:points[spare].x>=760)))spare++;
        if(spare===count)break;
        const p=points[i];points[i]=points[spare];points[spare++]=p;
      }
    }
    const radius=new Float32Array(count);
    const heads=new Int32Array(280*160).fill(-1);
    const next=new Int32Array(count);
    for(let i=0;i<count;i++) {
      const p=points[i];
      const bin=Math.floor((p.x+56)/4)+280*Math.floor((p.y+64)/4);
      let overlap=0;
      for(let row=bin-280;row<=bin+280;row+=280) {
        for(let b=row-1;b<=row+1;b++){
          for(let j=heads[b];j>=0;j=next[j]) {
            const q=points[j],sum=seeds[i].r+seeds[j].r;
            const d2=(p.x-q.x)**2+(p.y-q.y)**2;
            overlap=Math.max(overlap,1-d2/(sum*sum));
          }
        }
      }
      radius[i]=seeds[i].r*(1-.16*overlap);
      next[i]=heads[bin];heads[bin]=i;
    }
    return {landmarks:index===0?21:25,rig:new Rig(index,points),mask,radius,gold:Uint8Array.from(points,p=>+p.gold)};
  }
  const forms:Field[]=[prepare(0)];
  let figure=0,target=forms[0],origin=target;
  let w=0,h=0,cx=0,cy=0,scale=1,cos=1,sin=0;
  let ink:Ink, dust:ReturnType<typeof particleLayer>, lights:ReturnType<typeof drawSky>;
  const flow=new LocalFlow();
  const glints=new Float32Array(count*4);
  const trails=new Float32Array(24*4);
  const dots=new Float32Array(count*4);
  const dotAlpha=new Float32Array(count),starAlpha=new Float32Array(count);
  let visible=false,focused=true,paused=false,reduced=motion.matches,dirty=true;
  let request=0,last=-1,elapsed=0,transition=1,cost=9;
  let fire:StarFire|undefined,ignition=0,pigStart=0;
  let resizePending=true,lastDpr=0,densityCheck=0;
  const canAnimate=()=>visible && focused && !document.hidden && !reduced && !paused;

  function schedule() {
    if(!request && !document.hidden && (canAnimate() || (visible && dirty))) {
      request=requestAnimationFrame(draw);
    }
  }
  function sync() {
    if(densityCheck) {clearInterval(densityCheck);densityCheck=0}
    if(!canAnimate()) {
      cancelAnimationFrame(request);
      request=0;last=-1;
      flow.reset();
      // Some displays change scale without firing resize or resolution events.
      // A still, visible canvas has no animation frames to detect that change.
      if(visible && focused && !document.hidden) {
        densityCheck=window.setInterval(()=>{
          if(window.devicePixelRatio!==lastDpr) queueResize();
        },800);
      }
    }
    schedule();
  }
  function queueResize() {
    resizePending=dirty=true;
    schedule();
  }
  function resize() {
    const box=root.getBoundingClientRect();
    w=box.width;h=box.height;
    const portrait=w<700 && h>w;
    cx=w*.5;cy=h*(portrait?.426:.465);
    scale=Math.min(w*(portrait?.00101:.00081),h*(h<500?.0011:.00119),1.65);
    const tilt=portrait?-.36:0;
    cos=Math.cos(tilt)*scale;sin=Math.sin(tilt)*scale;

    // Browser zoom is reflected in DPR. Pinch zoom is separate. Limit only
    // that extra magnification so it never reduces native screen resolution.
    const native=window.devicePixelRatio||1;
    lastDpr=native;
    const pinch=window.visualViewport?.scale||1;
    const ratio=Math.max(native,Math.min(native*pinch,Math.sqrt(12_000_000/(w*h))));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    const sx=width/w,sy=height/h;
    for(const layer of [canvas,sky,field]) {
      if(layer.width!==width) layer.width=width;
      if(layer.height!==height) layer.height=height;
      const context=layer.getContext('2d')!;
      context.setTransform(sx,0,0,sy,cx*sx,cy*sy);
      context.clearRect(-cx-1,-cy-1,w+2,h+2);
    }
    ink=document.documentElement.dataset.theme==='dark' ?
      {blue:'#c2dafa',gold:'#f5c669',paper:'#091728',pale:'#8bb1d8'} :
      {blue:'#082855',gold:'#bb882e',paper:'#fdfbf6',pale:'#44628b'};
    lights=drawSky(backdrop,w,h,scale,ink);
    dust=particleLayer(field,scale,cx,cy,sx,sy,portrait,[ink.blue,ink.gold,ink.pale]);
    flow.reset();
    resizePending=false;
  }

  // The first glints are the same landmark stars used for constellation lines.
  function drawAccents(fading:boolean,n:number,landmarks:number,size:number,trailCount:number) {
    ctx.lineWidth=.85;
    ctx.strokeStyle=ink.gold;
    for(let i=0;i<landmarks;i++) {
      const k=i*4,x=glints[k],y=glints[k+1];
      let nearest=-1,distance=(130*scale)**2;
      for(let j=k+4;j<landmarks*4;j+=4) {
        const d=(x-glints[j])**2+(y-glints[j+1])**2;
        if(d<distance) {nearest=j;distance=d}
      }
      if(nearest>=0) {
        ctx.globalAlpha=.35+.095*Math.sin(elapsed*(.55+i*.032)+i);
        if(fading)ctx.globalAlpha*=starAlpha[i]*starAlpha[nearest>>2];
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(glints[nearest],glints[nearest+1]);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    for(let i=0;i<n;i+=4) {
      const x=glints[i],y=glints[i+1],r=glints[i+2];
      if(fading)ctx.globalAlpha=starAlpha[i>>2];
      if(r>4*size) {
        ctx.fillStyle=ink.paper;ctx.beginPath();ctx.arc(x,y,r*.68,0,tau);ctx.fill();
      }
      star(ctx,x,y,r,glints[i+3]?ink.gold:ink.blue);
    }
    ctx.fillStyle=ink.gold;
    for(let i=0;i<trailCount;i+=4) {
      const x=trails[i],y=trails[i+1],u=trails[i+2],v=trails[i+3];
      for(let j=1;j<=3;j++){
        ctx.globalAlpha=(4-j)*.13;
        ctx.beginPath();ctx.arc(x-u*j,y-v*j,(1.3-.24*j)*size,0,tau);ctx.fill();
      }
    }
    ctx.globalAlpha=1;
    flow.marker(ctx,ink.gold);
  }

  let prevLeft=Infinity,prevTop=Infinity,prevRight=-Infinity,prevBottom=-Infinity;
  function draw(now:number) {
    request=0;
    const running=canAnimate();
    if(!visible || document.hidden || (!dirty && !running))return;
    if(lastDpr!==window.devicePixelRatio) resizePending=dirty=true;
    if(resizePending) resize();
    const delta=last<0?0:now-last;
    // Give slower devices room for input and layout between expensive paints.
    const interval=cost>13?30:transition<1||flow.active||figure>=2?14:19;
    if(!dirty && last>=0 && delta<interval) {
      schedule();return;
    }
    const started=performance.now();
    const dt=running?Math.max(0,Math.min(.08,delta*.001)):0;
    last=running?now:-1;
    elapsed+=dt;
    transition=Math.min(1,transition+dt/1.0);
    flow.advance(dt,scale);
    const mix=transition*transition*(3-2*transition),scatter=transition<1?Math.sin(mix*Math.PI):0;
    const size=Math.max(.58,scale),time=elapsed*.99;
    const landmarks=transition===1?target.landmarks:Math.max(origin.landmarks,target.landmarks);
    if(figure===3&&elapsed-ignition>6.6)ignition+=12+8*Math.random();
    const action=elapsed-ignition;
    const pigTime=Math.max(0,elapsed-pigStart);
    target.rig.update(figure===4?pigTime:elapsed,reduced,count,sin!==0,action);
    if(transition<1)origin.rig.update(origin===forms[4]?pigTime:elapsed,false,count,sin!==0,action);
    const to=target.rig.positions,from=origin.rig.positions;
    const toAlpha=target.rig.opacity,fromAlpha=transition<1?origin.rig.opacity:undefined;
    const fading=!!(toAlpha||fromAlpha);
    let n=0,trailCount=0,dotCount=0;
    // Clear the previous footprint too, including the last frame of a morph.
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    ctx.clearRect(-cx-1,-cy-1,w+2,h+2);
    for(let i=0;i<count;i++){
      const seed=seeds[i],k=i*2;
      const alpha=fading?(toAlpha?.[i]??1)*mix+(fromAlpha?.[i]??1)*(1-mix):1;
      const gold=mix>=seed.twinkle?target.gold[i]:origin.gold[i];
      const beacon=i<landmarks;
      const glint=seed.twinkle>.99 || beacon;
      const x0=to[k]+(from[k]-to[k])*(1-mix);
      const y0=to[k+1]+(from[k+1]-to[k+1])*(1-mix);
      const a=seed.phase+time*(.64+.5*seed.twinkle);
      // Each disc orbits its original seeded position, independent of pointer forces.
      const drift=reduced?0:1.7*(glint?seed.jitter*.32+.37:.68+seed.jitter*.28);
      const swirl=drift+scatter*(seed.twinkle*94+14);
      // A sparse current travels down the body or out toward the wingtips.
      const stream=!reduced&&!glint&&seed.twinkle<.085?
        Math.sin((figure===2?Math.abs(x0):-x0)*.014-time*2.4)*7*(1-scatter):0;
      const fx=x0+Math.cos(a)*swirl+(figure===2?Math.max(-1,Math.min(1,x0/60)):1)*stream;
      const fy=y0+Math.sin(a)*swirl-stream*.32;
      let x=fx*cos-fy*sin,y=fy*cos+fx*sin;
      if(running)flow.displace(seed,x,y);
      if(!reduced) {x+=seed.dx;y+=seed.dy}
      const light=reduced||!glint?1:1+.064*Math.sin(a*2+time);
      const r=(origin.radius[i]+(target.radius[i]-origin.radius[i])*mix)*size*light;
      if(glint) {
        if(fading)starAlpha[n>>2]=alpha;
        glints[n++]=x;glints[n++]=y;
        // Four extra beacons grow out of ordinary discs on the way out
        // of the whale, then return to disc size on the last transition.
        const strength=i<Math.min(origin.landmarks,target.landmarks)?1:i<target.landmarks?mix:1-mix;
        const bright=(i%5===4?15:6+seed.r*2)*size*light;
        glints[n++]=beacon?r+(bright-r)*strength:r*3.7;
        glints[n++]=gold||beacon?1:0;
      } else {
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        if(fading)dotAlpha[dotCount>>2]=alpha;
        dots[dotCount++]=x;dots[dotCount++]=y;dots[dotCount++]=r;
        dots[dotCount++]=gold?1:seed.twinkle<.18?2:0;
        if(gold && alpha>.9 && i%7===0 && trailCount<trails.length && !reduced &&
            seed.vx*seed.vx+seed.vy*seed.vy>580) {
          trails[trailCount++]=x;trails[trailCount++]=y;
          trails[trailCount++]=seed.vx*.044;trails[trailCount++]=seed.vy*.044;
        }
      }
    }
    const pad=2.2*size+2;
    if(dust.begin(Math.min(left,prevLeft)-pad,Math.min(top,prevTop)-pad,
                  Math.max(right,prevRight)+pad,Math.max(bottom,prevBottom)+pad)) {
      for(let i=0;i<dotCount;i+=4) dust.dot(dots[i],dots[i+1],dots[i+2],dots[i+3],fading?dotAlpha[i>>2]:1);
      dust.paint();
    }
    prevLeft=left;prevTop=top;prevRight=right;prevBottom=bottom;
    lights(ctx,elapsed);
    drawAccents(fading,n,landmarks,size,trailCount);
    if(figure===3&&!reduced)fire?.paint(ctx,target.rig,action,w,h,cos,sin);
    cost+=.08*(performance.now()-started-cost);
    dirty=false;
    if(running)schedule();
  }

  function pointer(event:PointerEvent) {
    if(!event.isPrimary || !canAnimate())return;
    flow.point(event.offsetX-cx,event.offsetY-cy,event.type==='pointerdown');
  }
  // Undo viewport rotation and scale before inverting the current pose.
  function hit(e:PointerEvent){
    if(transition<1 && canAnimate())return false;
    const x=e.offsetX-cx,y=e.offsetY-cy;
    return target.rig.hit((x*cos+y*sin)/(scale*scale),(y*cos-x*sin)/(scale*scale),target.mask);
  }
  let pressed=-1,startX=0,startY=0;
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!hit(e))return;
    pressed=e.pointerId;startX=e.clientX;startY=e.clientY;
  });
  canvas.addEventListener('pointermove',e=>{
    canvas.style.cursor=hit(e)?'pointer':'';
    if((e.clientX-startX)**2+(e.clientY-startY)**2>64)pressed=-1;
  },{passive:true});
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId===pressed && e.button===0 && (e.clientX-startX)**2+(e.clientY-startY)**2<=64)canvas.dispatchEvent(new Event('advance'));
    pressed=-1;
  });
  const leave=()=>{pressed=-1;flow.leave()};
  canvas.addEventListener('pointermove',pointer,{passive:true});
  canvas.addEventListener('pointerdown',pointer,{passive:true});
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointercancel',leave);
  canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()});
  window.addEventListener('scroll',leave,{passive:true});
  window.addEventListener('blur',()=>{focused=false;sync()});
  window.addEventListener('focus',()=>{focused=true;sync()});
  // A visible tab may load or return from the back/forward cache before focus.
  function resumeVisible() {
    if(!document.hidden)focused=true;
    sync();
  }
  document.addEventListener('visibilitychange',resumeVisible);
  window.addEventListener('pageshow',resumeVisible);
  function updatePause() {
    pause.hidden=false;
    const stopped=paused || reduced;
    pause.setAttribute('aria-label',stopped?'Play animation':'Pause animation');
    pause.dataset.paused=String(stopped);
    sync();
  }
  pause.onclick=()=>{
    paused=!(paused || reduced);
    reduced=false;
    updatePause();
  };
  motion.addEventListener('change',()=>{
    reduced=motion.matches;
    for(const p of seeds) p.dx=p.dy=p.vx=p.vy=0;
    transition=1;dirty=true;updatePause();
  });
  const sizes=new ResizeObserver(queueResize);
  if('devicePixelContentBoxSize' in ResizeObserverEntry.prototype) {
    sizes.observe(root,{box:'device-pixel-content-box'});
  } else sizes.observe(root);
  window.addEventListener('resize',queueResize);
  new MutationObserver(queueResize).observe(document.documentElement,{attributeFilter:['data-theme']});
  new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;sync()}).observe(root);
  window.visualViewport?.addEventListener('resize',queueResize);
  updatePause();
  return (index:number)=>{
    if(index===figure || (transition<1 && canAnimate()))return false;
    forms[index]??=prepare(index);
    if(index===3){
      ignition=elapsed+3.4;
      fire??=new StarFire(count<=7400?540:count<=14800?880:1320);
    }
    if(index===4)pigStart=elapsed+.9;
    figure=index;
    origin=target;target=forms[index];
    transition=canAnimate()?0:1;
    dirty=true;
    schedule();
    return true;
  };
}
