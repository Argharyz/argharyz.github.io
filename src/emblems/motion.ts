import {classics} from './classics';
import {subjects} from './subjects';
import {studies} from './studies';
import type {Track} from './geometry';

const tracks:Record<string,Track>={...classics,...subjects,...studies};

// Astro renders the same t=0 pose used by the client. The static plate
// is complete even if scripts never run or motion is disabled.
export function mark(name:string,index=0){
  return {'data-track':name,'data-index':index,...tracks[name](0,index)};
}

export function enableEmblems(){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const hover=matchMedia('(hover: hover)');
  for(const svg of document.querySelectorAll<SVGSVGElement>('svg[data-emblem]')){
    const link=svg.closest('a');
    const trigger=link??svg;
    const parts=Array.from(svg.querySelectorAll<SVGElement>('[data-track]'),node=>({
      node,track:tracks[node.dataset.track!],index:Number(node.dataset.index)
    }));
    if(!parts.length)continue;
    const duration=Number(svg.dataset.duration);
    let frame=0,last=0,t=0,goal=0,inside=false;
    function paint(){
      for(const {node,track,index} of parts){
        const attrs=track(t,index);
        for(const name in attrs)node.setAttribute(name,String(attrs[name]));
      }
    }
    function tick(now:number){
      const delta=Math.max(0,Math.min(64,now-last));
      last=now;
      t=goal?Math.min(1,t+delta/duration):Math.max(0,t-delta/Math.min(950,duration*.65));
      paint();
      frame=t===goal?0:requestAnimationFrame(tick);
    }
    function sync(){
      if(reduced.matches||document.hidden){
        cancelAnimationFrame(frame);
        frame=last=t=goal=0;
        paint();
        return;
      }
      goal=inside||link?.matches(':focus-visible')?1:0;
      if(!frame&&t!==goal){
        last=performance.now();
        frame=requestAnimationFrame(tick);
      }
    }
    trigger.addEventListener('pointerenter',e=>{
      if((e as PointerEvent).pointerType!=='touch'&&hover.matches){inside=true;sync()}
    });
    const leave=()=>{inside=false;sync()};
    trigger.addEventListener('pointerleave',leave);
    trigger.addEventListener('pointercancel',leave);
    link?.addEventListener('focus',sync);
    link?.addEventListener('blur',sync);
    reduced.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
  }
}
