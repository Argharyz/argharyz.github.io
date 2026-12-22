import { randomStream } from './figures';
export type Ink = {blue:string; gold:string; paper:string; pale:string};
type Context = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const beacons = [
    [-405,-115,14],[-261,-207,6],[-122,-237,9],[0,-266,16],
    [221,148,10],[365,109,24],[490,38,7],[-240,164,8],[-510,-30,6],
    [-318,-146,5],[426,-28,10],[106,244,7]
  ];
const satellites=[
  {rx:524,ry:135,tilt:-.27,phase:2.33,period:142,r:2.4,color:'gold'},
  {rx:282,ry:282,tilt:0,phase:5.06,period:176,r:1.8,color:'blue'},
  {rx:410,ry:198,tilt:.19,phase:.97,period:214,r:2.2,color:'gold'},
];
export function star(ctx:Context,x:number,y:number,r:number,color:string) {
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
export function drawSky(ctx:Context, w:number, h:number, scale:number, ink:Ink) {
  const rnd=randomStream(719);
  const lights:{x:number;y:number;r:number;color:string;alpha:number}[]=[];
  const s=Math.max(.58,scale);
  ctx.save();
  for(let i=0;i<Math.min(1350,w*h/900);i++) {
    const x=(rnd()-.5)*w, y=(rnd()-.5)*h*.8;
    const fade=Math.max(0,Math.min(1,(h*.38-Math.abs(y))/(h*.11)));
    ctx.globalAlpha=(.15+rnd()*.6)*fade;
    const color=rnd()>.55?ink.gold:ink.blue;
    const r=(.4+Math.pow(rnd(),6)*2.3)*s;
    if(r>1.6) lights.push({x,y,r:r*1.8,color,alpha:ctx.globalAlpha});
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
  for(const [x,y,r] of beacons) {
    if(r>=14) {
      ctx.strokeStyle=ink.gold;ctx.lineWidth=thin;ctx.globalAlpha=.7;
      ctx.beginPath();ctx.arc(x,y,r*.62,0,tau);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x,y-r*1.6);ctx.lineTo(x,y+r*1.6);
      ctx.moveTo(x-r*1.4,y);ctx.lineTo(x+r*1.4,y);ctx.stroke();
    }
  }
  ctx.restore();

  // Cache the orbit engraving on the back canvas. Only lights breathe or move.
  return (front:Context,time:number)=>{
    front.save();
    front.globalCompositeOperation='destination-over';
    for(let i=0;i<lights.length;i++) {
      const p=lights[i];
      const phase=Math.sin(i*2.41+time*(.49+(i%13)*.044));
      front.globalAlpha=p.alpha*(1+.13*phase);
      star(front,p.x,p.y,p.r*(1+.064*phase),p.color);
    }
    if(w<700 && h>w) front.rotate(-.25);
    front.scale(scale,scale);
    for(let i=0;i<beacons.length;i++){
      const p=beacons[i];
      const pulse=Math.sin(time*(.58+.041*i)+i*2.19);
      front.globalAlpha=.922+.071*pulse;
      star(front,p[0],p[1],p[2]*(1+.042*pulse),p[2]>9?ink.gold:ink.blue);
    }
    for(let i=0;i<satellites.length;i++) {
      const body=satellites[i];
      const a=body.phase+time*tau/body.period;
      const u=body.rx*Math.cos(a),v=body.ry*Math.sin(a);
      const c=Math.cos(body.tilt),s=Math.sin(body.tilt);
      front.globalAlpha=.72;
      front.fillStyle=body.color==='blue'?ink.blue:ink.gold;
      front.beginPath();
      front.arc(u*c-v*s,v*c+u*s,body.r,0,tau);
      front.fill();
    }
    front.restore();
  };
}
