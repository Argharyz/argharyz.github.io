import {draw,phase,round,seq,xy,type Track} from './geometry';

// All horizontal sections of the leaf share a quadratic arch. Both ends
// on the gutter are fixed, including at the edge-on instant of the turn.
export function leaf(t:number){
  const a=Math.PI*phase(t,0,.8), w=44*Math.cos(a), lift=16*Math.sin(a);
  const edge=-32-lift, ctrl=-42-lift*.68;
  return 'M0-20 Q'+xy(w*.46,ctrl)+' '+xy(w,edge)+' l0 57 Q'+xy(w*.46,ctrl+57)+' 0 37Z';
}
export function scriptLine(i:number,side:number){
  const y=-18+i*8, end=i===4?29:37;
  return 'M'+xy(8*side,y)+' Q'+xy(20*side,y-8)+' '+xy(end*side,y-6);
}

// Flatten a two-armed logarithmic spiral into the plane of the plate.
// At any orientation its projection is no larger than its original radius.
export function arm(r:number,side:number,offset=0){
  const a=2.8*Math.log(r/8)+.36+side*Math.PI+offset;
  return xy(r*Math.cos(a),.62*r*Math.sin(a));
}
export function lane(side:number,offset=0){
  return seq(56).map(i=>(i?'L':'M')+arm(6+i*.96,side,offset)).join('');
}
export function dust(band:number){
  return seq(52).map(i=>{
    const r=7+((i*37+band*13)%53), jitter=.36*Math.sin(i*43+band*8);
    const s=round(.55+.34*band+.22*Math.sin(i));
    return 'M'+arm(r,i%2,jitter)+'m-'+s+' 0h'+round(s*2);
  }).join('');
}
// Diffuse outer flecks use a separate distribution from the bright knots.
export function halo(band:number){
  return seq(65).map(i=>{
    const r=6+((29*i+band*9)%54);
    return 'M'+arm(r,i%2,.78*Math.sin(2.43*i+band))+'h.32';
  }).join('');
}
export function spark(t:number,i:number){
  const u=phase(t,(i%5)*.046,.76+(i%5)*.06);
  const r=57-(i%8)*4-(7+(i%4)*2)*u;
  const k=phase(t,.03*(i%12),.48+.035*(i%12));
  const size=(i%3===0?4.7:2.7)*(.56+.52*k+.13*Math.sin(Math.PI*u));
  return {transform:'translate('+arm(r,i%2,.12*Math.sin(5*i))+') scale('+round(size)+')',opacity:round(.49+.51*k)};
}

// Column vectors in SVG coordinates. This matrix acts on the entire basis,
// grid, arrows and cell. Its determinant stays positive throughout.
export function basis(t:number){
  const a=phase(t,0,.76), b=phase(t,.22,1);
  return 'matrix('+xy(1+.09*b,-.14*b)+' '+xy(-.42*a,1-.09*b)+' 0 0)';
}

export const classics:Record<string,Track>={
  leaf:t=>({d:leaf(t)}),
  inkFade:(t,i)=>{
    const a=Math.PI*phase(t,0,.8);
    const width=Math.cos(a),y=-18+i*8,lift=16*Math.sin(a);
    return {d:'M'+xy(8*width,y-lift*.24)+' Q'+xy(20*width,y-8-lift*.65)+' '+xy((i===4?29:37)*width,y-6-lift*.91),
      opacity:round((i===0?.96:.6)*(1-.93*phase(t,.12,.4)+.93*phase(t,.57,.89)))};
  },
  letters:(t,i)=>draw(phase(t,.34+.075*i,.66+.075*i)),
  glimmer:(t,i)=>spark(t,i),
  starlight:t=>({opacity:round(.22+.72*phase(t,.1,.95))}),
  core:t=>({transform:'scale('+round(1+.27*phase(t,.48,1))+')'}),
  basis:t=>({transform:basis(t)}),
  // Twin walls withdraw toward the rim. Static outer rock strata frame
  // the opening, with no mask or clipping path.
  cave:t=>{
    const a=phase(t,0,.71);
    return {d:'M-46 33 Q-63 1-47-31 L-30-48 -18-50 -30-32 L'+
      xy(-15-13*a,-21)+' '+xy(-25-11*a,-5)+' '+xy(-17-16*a,14)+' -24 33Z '+
      'M46 33Q61 5 49-30L36-43 31-41 38-26 '+xy(19+13*a,-16)+' '+
      xy(27+12*a,0)+' '+xy(20+13*a,20)+' 23 33Z'};
  },
  sunbeam:t=>draw(phase(t,.18,.66)),
  light:t=>({opacity:round(.04+.22*phase(t,.12,.8))}),
  shadow:t=>{
    const a=phase(t,.28,.96);
    return {d:'M-25 35H-18 L'+xy(-26-12*(1-a),39+6*(1-a))+' -30 39Z',opacity:round(.72-.68*a)};
  },
  step:(t,i)=>draw(phase(t,.35+.08*i,.66+.08*i)),
};
