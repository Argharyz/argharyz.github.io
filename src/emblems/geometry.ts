export type Track = (progress:number, index:number)=>Record<string,string|number>;
export const seq=(n:number)=>Array.from({length:n},(_,i)=>i);
export const tau=2*Math.PI;
export const round=(v:number)=>Math.round(v*1000)/1000;
export const xy=(x:number,y:number)=>round(x)+' '+round(y);
export function phase(t:number,start=0,end=1){
  const u=Math.min(1,Math.max(0,(t-start)/(end-start)));
  return u*u*(3-2*u);
}
export function draw(u:number){
  return {'stroke-dashoffset':round(1-u),opacity:u>0?1:0};
}
export const polar=(r:number,a:number)=>xy(r*Math.cos(a),r*Math.sin(a));
export const star='M0-1Q.08-.09 .84 0Q.08 .09 0 1Q-.08 .09-.84 0Q-.08-.09 0-1Z';

export type Point=[number,number];
// Return a path and its exact tip. Both come from the same arc length,
// so a travelling dot never overtakes a corner of its own trail.
export function trail(points:Point[]){
  const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
  const total=lengths.reduce((a,b)=>a+b,0);
  return (u:number)=>{
    let left=total*u,d='M'+xy(...points[0]),[x,y]=points[0];
    for(let i=0;i<lengths.length;i++){
      const w=Math.min(1,left/lengths[i]);
      x+=(points[i+1][0]-x)*w;
      y+=(points[i+1][1]-y)*w;
      d+='L'+xy(x,y);
      left-=lengths[i];
      if(left<=0)break;
    }
    return {d,cx:round(x),cy:round(y)};
  };
}
