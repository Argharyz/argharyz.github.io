// Run with Node 24. The same local field must settle independently of frame rate.
import assert from 'node:assert/strict';
import { LocalFlow } from '../src/sky/flow.ts';

for (const hz of [30,60,90,120]) {
  const field=new LocalFlow();
  const particles=Array.from({length:181},(_,x)=>({x,dx:0,dy:0,vx:0,vy:0}));
  let peak=0, far=0, step=0;
  const offset=p=>Math.hypot(p.dx,p.dy);
  const frame=()=>{
    field.advance(1/hz,1);
    for (const p of particles) {
      const {dx,dy}=p;
      field.displace(p,p.x,0);
      step=Math.max(step,Math.hypot(dx-p.dx,dy-p.dy));
      peak=Math.max(peak,offset(p));
      if (p.x>=96) far=Math.max(far,offset(p));
    }
  };
  field.point(0,0);
  for(let i=0;i<hz;i++) frame();
  assert(peak>7 && peak<11);
  assert.equal(far,0);
  assert(offset(particles[35])>offset(particles[80]));
  field.leave();
  for(let i=0;i<hz/2;i++) frame();
  const residual=Math.max(...particles.map(offset));
  assert(residual<.03);
  for(let i=0;i<hz/2;i++) frame();
  assert(particles.every(p=>offset(p)===0));
  assert(step<3);
  field.point(0,0,true);
  field.leave();
  for(let i=0;i<hz/6;i++) frame();
  assert(offset(particles[35])>.3);
  assert.equal(far,0);
  for(let i=0;i<2*hz;i++) frame();
  assert(particles.every(p=>offset(p)===0));
  console.log(hz+' Hz, peak '+peak.toFixed(2)+'px, maximum step '+step.toFixed(2)+'px, residual at 500ms '+residual.toFixed(3)+'px, outside 96px '+far+'px');
}
