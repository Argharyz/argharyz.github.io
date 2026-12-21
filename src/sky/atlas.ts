import { form, randomStream, type Point } from './figures';

type Ink = {blue:string; gold:string; paper:string; pale:string};
type Context = CanvasRenderingContext2D;
const tau = 2 * Math.PI;

// Stamp small, antialiased discs into a single pixel buffer. Precomputing the
// footprints avoids thousands of separate Canvas paths and colour changes.
function particleLayer(canvas:HTMLCanvasElement, ratio:number, cx:number, cy:number, ink:Ink) {
  const {width,height}=canvas;
  const image=new ImageData(width,height);
  const pixels=new Uint32Array(image.data.buffer);
  const colors=[ink.blue,ink.gold,ink.pale].map(hex=>{
    const rgb=parseInt(hex.slice(1),16);
    return ((rgb&255)<<16) | (rgb&0xff00) | (rgb>>>16);
  });
  const stamps=Array.from({length:32},(_,i)=>{
    const r=(i+1)/4;
    const offsets=[], opacity=[];
    for(let y=-8;y<=8;y++) for(let x=-8;x<=8;x++) {
      const coverage=Math.min(1,r+.47-Math.hypot(x,y));
      if(coverage<=0) continue;
      offsets.push(x+y*width);
      opacity.push(Math.round(coverage*255));
    }
    return {offsets,opacity};
  });
  return {
    clear:()=>pixels.fill(0),
    paint:(ctx:Context)=>ctx.putImageData(image,0,0),
    dot(x:number,y:number,r:number,color:number) {
      const u=Math.round((x+cx)*ratio),v=Math.round((y+cy)*ratio);
      if(u<8||v<8||u>=width-8||v>=height-8)return;
      const start=v*width+u;
      const {offsets,opacity}=stamps[Math.min(31,Math.max(0,Math.round(r*ratio*4)-1))];
      for(let k=0;k<offsets.length;k++) {
        const at=start+offsets[k];
        if((pixels[at]>>>24)<=opacity[k]) pixels[at]=(opacity[k]<<24)|colors[color];
      }
    }
  };
}

function star(ctx:Context,x:number,y:number,r:number,color:string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x,y-r);
  ctx.quadraticCurveTo(x+r*.09,y-r*.08,x+r*.82,y);
  ctx.quadraticCurveTo(x+r*.09,y+r*.08,x,y+r);
  ctx.quadraticCurveTo(x-r*.09,y+r*.08,x-r*.82,y);
  ctx.quadraticCurveTo(x-r*.09,y-r*.08,x,y-r);
  ctx.fill();
  if(r<9) return;
  ctx.beginPath();
  for(let j=0;j<4;j++) {
    const a=(j+.5)*Math.PI/2;
    ctx.moveTo(x,y);
    ctx.lineTo(x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55);
  }
  ctx.strokeStyle=color;
  ctx.lineWidth=.7;
  ctx.stroke();
}

// Fine engraved meridians and graduated arcs surrounding the moving figure.
function drawSky(ctx:Context, w:number, h:number, scale:number, ink:Ink) {
  const rnd=randomStream(719);
  const s=Math.max(.58,scale);
  ctx.save();
  for(let i=0;i<Math.min(1350,w*h/900);i++) {
    const x=(rnd()-.5)*w, y=(rnd()-.5)*h*.8;
    const fade=Math.max(0,Math.min(1,(h*.38-Math.abs(y))/(h*.11)));
    ctx.globalAlpha=(.15+rnd()*.6)*fade;
    const color=rnd()>.55?ink.gold:ink.blue;
    const r=(.4+Math.pow(rnd(),6)*2.3)*s;
    if(r>1.6) star(ctx,x,y,1.8*r,color);
    else { ctx.beginPath();ctx.arc(x,y,r*.64,0,tau);ctx.fillStyle=color;ctx.fill() }
  }
  if(w<700 && h>w) ctx.rotate(-.25);
  ctx.scale(scale,scale);
  const thin=.68/Math.min(1,scale*1.5);
  function orbit(rx:number,ry:number,tilt:number,start:number,end:number,ticks=false) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.strokeStyle=ink.gold;
    ctx.lineWidth=thin;
    ctx.globalAlpha=ticks?.55:.42;
    ctx.beginPath();
    ctx.ellipse(0,0,rx,ry,0,start,end);
    ctx.stroke();
    if(ticks) {
      ctx.beginPath();
      for(let i=0;i<240;i++) {
        const a=tau*i/240;
        if (a<start || a>end) continue;
        const length=i%10===0 ? 9 : i%5===0 ? 5 : 2.5;
        ctx.moveTo(rx*Math.cos(a),ry*Math.sin(a));
        ctx.lineTo((rx+length)*Math.cos(a),(ry+length)*Math.sin(a));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  orbit(524,135,-.27,0,tau);
  orbit(531,141,-.27,.1,2.6);
  orbit(531,141,-.27,3.13,4.8);
  if (h>w*1.55) {
    orbit(478,478,0,.4,2.84,true);
    orbit(478,478,0,3.48,5.95,true);
  }
  orbit(266,266,0,.12,2.25,true);
  orbit(266,266,0,3.05,5.31,true);
  ctx.setLineDash([1.3,4.2]);
  orbit(282,282,0,0,tau);
  orbit(410,198,.19,0,tau);
  ctx.setLineDash([]);
  const beacons = [
    [-405,-115,14],[-261,-207,6],[-122,-237,9],[0,-266,16],
    [221,148,10],[365,109,24],[490,38,7],[-240,164,8],[-510,-30,6],
    [-318,-146,5],[426,-28,10],[106,244,7]
  ];
  for(const [x,y,r] of beacons) {
    ctx.globalAlpha=.96;
    const color = r>9 ? ink.gold : ink.blue;
    star(ctx,x,y,r,color);
    if(r>=14) {
      ctx.strokeStyle=ink.gold;ctx.lineWidth=thin;ctx.globalAlpha=.7;
      ctx.beginPath();ctx.arc(x,y,r*.62,0,tau);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x,y-r*1.6);ctx.lineTo(x,y+r*1.6);
      ctx.moveTo(x-r*1.4,y);ctx.lineTo(x+r*1.4,y);ctx.stroke();
    }
  }
  ctx.restore();
}

export function mountSky(root:HTMLElement) {
  const canvas=root.querySelector<HTMLCanvasElement>('.swarm')!;
  const sky=root.querySelector<HTMLCanvasElement>('.sky')!;
  const ctx=canvas.getContext('2d')!;
  const backdrop=sky.getContext('2d')!;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const count=innerWidth<650?7400:22600;
  const rnd=randomStream(9322);
  const seeds=Array.from({length:count},()=>({
    r:.5+Math.pow(rnd(),3)*1.66, phase:rnd()*tau,
    jitter:rnd()**6*7, twinkle:rnd(), dx:0,dy:0,
  }));
  const forms: Point[][]=[form(0,count)];
  let figure=0, target=forms[0], origin=target, began=-2000;
  let w=0,h=0,scale=1,cx=0,cy=0;
  let ink:Ink;
  let dust:ReturnType<typeof particleLayer>;
  let active=false, paused=false, request=0,last=-100,elapsed=0;
  let cursor=false, px=0,py=0, pulseStart=-2000, pulseX=0,pulseY=0;
  const pause=root.querySelector<HTMLButtonElement>('.pause')!;
  const still=()=>paused||motion.matches;
  function schedule() {
    if (!request && active && !document.hidden) request=requestAnimationFrame(draw);
  }
  function resize() {
    w=root.clientWidth;h=root.clientHeight;
    const dpr=Math.min(2,Math.max(1.15,devicePixelRatio),Math.sqrt(1920000/(w*h)));
    cx=w*.5;
    cy=h*(w<700 && h>w ? .426 : .465);
    scale=Math.min(w*(w<700 && h>w ? .00101 : .00081),h*(h<500 ? .0011 : .00119),1.65);
    ink=document.documentElement.dataset.theme==='dark' ?
      {blue:'#c2dafa',gold:'#f5c669',paper:'#091728',pale:'#8bb1d8'} :
      {blue:'#082855',gold:'#bb882e',paper:'#fdfbf6',pale:'#44628b'};
    for(const c of [canvas,sky]) {
      c.width=Math.round(w*dpr); c.height=Math.round(h*dpr);
      c.getContext('2d')!.setTransform(dpr,0,0,dpr,cx*dpr,cy*dpr);
    }
    drawSky(backdrop,w,h,scale,ink);
    dust=particleLayer(canvas,dpr,cx,cy,ink);
    schedule();
  }
  function draw(now:number) {
    request=0;
    if(!active||document.hidden) return;
    const frozen=still();
    const progress=frozen?1:Math.min(1,(now-began)/1350);
    const wave=frozen?1:Math.min(1,(now-pulseStart)/1050);
    if(!frozen && !cursor && wave===1 && progress===1 && now-last<32) {schedule();return}
    const dt=Math.min(48,now-last);
    last=now;
    if(!frozen) elapsed+=dt*.001;
    dust.clear();
    const mix=progress*progress*(3-2*progress), scatter=Math.sin(mix*Math.PI);
    const tilt=w<700 && h>w ? -.36 : 0;
    const cos=Math.cos(tilt)*scale,sin=Math.sin(tilt)*scale;
    const size=Math.max(.58,scale);
    const range=Math.max(70,104*scale);
    const ease=1-Math.exp(-dt/85);
    const lines:number[][]=[];
    const ripples=wave<1;
    const radius=wave*Math.min(w*.66,525);
    const waveHeight=45*(1-wave);
    const glints:number[][]=[];
    const time=elapsed*.66;
    for(let i=0;i<count;i++){
      const p=target[i], seed=seeds[i];
      const a=seed.phase+time;
      const x0=origin[i].x+(p.x-origin[i].x)*mix-500;
      const y0=origin[i].y+(p.y-origin[i].y)*mix-250;
      const drift=frozen?0:seed.jitter+1.25;
      const swirl=drift+scatter*(seed.twinkle*94+14);
      const fx=x0+Math.cos(a)*swirl;
      const fy=y0+Math.sin(a)*swirl+(frozen?0:Math.sin(time+x0*.006)*5);
      let x=fx*cos-fy*sin,y=fy*cos+fx*sin;
      let glow=0,dx=0,dy=0;
      if(cursor) {
        const vx=x-px,vy=y-py,d2=vx*vx+vy*vy;
        if(d2<range*range) {
          const d=Math.sqrt(d2)+.001;
          glow=(1-d/range)**2;
          const force=range*.5*glow/d;
          dx=(vx-vy*.35)*force;dy=(vy+vx*.35)*force;
        }
      }
      if(ripples) {
        const vx=x-pulseX,vy=y-pulseY,d=Math.sqrt(vx*vx+vy*vy)+.01;
        const q=Math.max(0,1-Math.abs(d-radius)/65);
        const force=q*q*waveHeight/d;
        dx+=vx*force;dy+=vy*force;
        glow+=q;
      }
      if (!frozen) {
        seed.dx+=(dx-seed.dx)*ease;seed.dy+=(dy-seed.dy)*ease;
        x+=seed.dx;y+=seed.dy;
      }
      const light=frozen?1:.96+.14*Math.sin(a*2+time);
      const r=seed.r*size*(light+glow*.9);
      const highlight=seed.twinkle>.99;
      const color=p.gold||glow>.15 ? 1 : seed.twinkle<.18?2:0;
      const beacon=i<(figure===0?21:25);
      if(highlight||beacon) {
        glints.push([x,y,beacon ? (i%5===4?15:6+seed.r*2)*size : r*3.7,p.gold||beacon?1:0]);
        if(beacon) lines.push([x,y]);
      } else {
        dust.dot(x,y,r,color);
      }
    }
    dust.paint(ctx);
    // Nearest neighbours trace small constellations within the silhouette.
    ctx.globalAlpha=.68;
    ctx.lineWidth=1;
    ctx.strokeStyle=ink.gold;
    ctx.beginPath();
    for(let i=0;i<lines.length;i++) {
      const [x,y]=lines[i];
      let nearest=-1;
      let distance=(130*scale)**2;
      for(let j=i+1;j<lines.length;j++) {
        const [u,v]=lines[j];
        const d=(x-u)**2+(y-v)**2;
        if(d<distance) {nearest=j;distance=d}
      }
      if(nearest>=0) {ctx.moveTo(x,y);ctx.lineTo(lines[nearest][0],lines[nearest][1])}
    }
    ctx.stroke();ctx.globalAlpha=1;
    for(const [x,y,r,gold] of glints) {
      if(r>4*size) {
        ctx.fillStyle=ink.paper;ctx.beginPath();ctx.arc(x,y,r*.68,0,tau);ctx.fill();
      }
      star(ctx,x,y,r,gold?ink.gold:ink.blue);
    }
    if(cursor||ripples) {
      const x=ripples?pulseX:px,y=ripples?pulseY:py;
      ctx.strokeStyle=ink.gold;ctx.lineWidth=.9;
      ctx.globalAlpha=ripples?1-wave:.8;
      ctx.beginPath();ctx.arc(x,y,ripples?radius:16,0,tau);ctx.stroke();
      star(ctx,x,y,9,ink.gold);
      ctx.globalAlpha=1;
    }
    if(!frozen) schedule();
  }
  function pointer(e:PointerEvent) {
    const bounds=canvas.getBoundingClientRect();
    px=e.clientX-bounds.left-cx;py=e.clientY-bounds.top-cy;
    cursor=e.target===canvas;
    schedule();
  }
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerdown',e=>{
    pointer(e);pulseStart=performance.now();pulseX=px;pulseY=py;
  });
  const leave=()=>{cursor=false;schedule()};
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointercancel',leave);
  canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') leave()});
  function togglePause() {
    pause.hidden=motion.matches;
    pause.setAttribute('aria-label',paused?'Play animation':'Pause animation');
    pause.dataset.paused=String(paused);
    schedule();
  }
  pause.onclick=()=>{paused=!paused;togglePause()};
  motion.addEventListener('change',togglePause);
  togglePause();
  new ResizeObserver(resize).observe(root);
  new MutationObserver(resize).observe(document.documentElement,{attributeFilter:['data-theme']});
  new IntersectionObserver(entries=>{active=entries[0].isIntersecting;schedule()}).observe(root);
  document.addEventListener('visibilitychange',schedule);
  resize();
  return (index:number)=>{
    if(index===figure)return;
    figure=index;
    forms[index]??=form(index,count);
    origin=target;target=forms[index];began=still()?-2000:performance.now();
    schedule();
  };
}
