import type {Rig} from './living';
import {randomStream} from './figures';

const {sin,cos,atan2,PI}=Math;
const palette=['#ffe19a','#dca53a','#c38022','#dc7026','#b88732'];
function ease(a:number,b:number,t:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

// Analytic particle ages: no wall-clock timers, no spawning during pause,
// no surviving embers after leaving the dragon.
export class StarFire {
  private readonly pool:Float32Array;
  private readonly joints=new Float32Array(8);
  constructor(count:number){
    const rand=randomStream(7541);
    this.pool=new Float32Array(count*5);
    for(let j=0;j<this.pool.length;j+=5){
      this.pool[j]=rand();
      this.pool[j+1]=.56+.73*rand();
      this.pool[j+2]=rand()*2-1;
      this.pool[j+3]=2*PI*rand();
      this.pool[j+4]=rand();
    }
  }
  paint(ctx:CanvasRenderingContext2D,rig:Rig,t:number,w:number,h:number,c:number,s:number){
    if(t<0||t>5.8)return;
    const a=this.joints;
    rig.anchor(940,220,a,0);rig.anchor(940,260,a,2);
    rig.anchor(860,220,a,4);rig.anchor(740,220,a,6);
    // Start inside the jaws, not at the outermost tooth.
    const x=(a[0]+a[2])*.35+a[4]*.30,y=(a[1]+a[3])*.35+a[5]*.30;
    const ox=c*x-s*y,oy=s*x+c*y;
    const scale=Math.hypot(c,s);
    const angle=atan2(s,c)+atan2(y-a[5],x-a[4]);
    const length=Math.min(336*scale,(w*.5-ox-9)/Math.max(.5,cos(angle)+.09),
      (h*.26-oy)/Math.max(.34,sin(angle)+.32));
    if(length<=0)return;
    const pool=this.pool,unit=Math.max(.57,scale);
    const gather=ease(0,1.54,t)*(1-ease(1.65,2.3,t));
    ctx.save();
    if(gather>0){
      ctx.fillStyle=palette[1];
      for(let j=0;j<pool.length*.16;j+=5){
        const u=(pool[j]+t*.94)%1;
        const q=1-u,z=pool[j+2]*q*31;
        const gx=q*q*a[6]+2*q*u*a[4]+u*u*x+z*cos(pool[j+3]+t*4);
        const gy=q*q*a[7]+2*q*u*a[5]+u*u*y+z*sin(pool[j+3]+t*4);
        ctx.globalAlpha=gather*sin(PI*u);
        ctx.beginPath();ctx.arc(c*gx-s*gy,s*gx+c*gy,(1+2*u)*unit,0,2*PI);ctx.fill();
      }
    }
    ctx.translate(ox,oy);
    ctx.rotate(angle);
    if(t>=1.62){
      for(let j=0;j<pool.length;j+=5){
        const life=pool[j+1],age=(pool[j]+t/life)%1;
        const birth=t-age*life;
        const pressure=ease(1.62,1.97,birth)*(1-ease(3.82,4.49,birth));
        if(pressure<=0)continue;
        const seed=pool[j+4],phase=pool[j+3],side=pool[j+2];
        const ember=ease(4.08,5.32,t);
        const u=age*(1.57-.57*age);
        const d=u*(.64+.36*seed)*(.56+.44*pressure);
        const curl=sin(13*d-t*7)+.54*sin(24*d-t*9+.8*side);
        const px=length*(d+.033*u*cos(phase+8*u));
        const py=unit*side*5+length*(u*(.21*side+.062*curl+.045*sin(phase+t*5))
          -u*u*(.105+.2*ember));
        const edge=Math.abs(side);
        const core=edge<.29&&age<.42;
        const radius=unit*(1.22+2.3*seed)*(1-age*.69)*(1-.46*ember);
        ctx.fillStyle=palette[ember>.35||age>.72?4:core?0:edge>.81&&seed>.42?3:seed>.42?1:2];
        ctx.globalAlpha=pressure*(1-ease(.44,1,age))*(.61+.38*seed);
        ctx.beginPath();ctx.arc(px,py,radius,0,2*PI);ctx.fill();
      }
    }
    ctx.restore();
  }
}
