import type { Point } from './figures';

// Bind each point once to a 20-unit lattice in the original 1000 × 500 drawing.
// The extra border carries the diffuse fringe along with the silhouette.
const step=20, border=60, columns=57, rows=32, stride=columns*2;
const tau=2*Math.PI;
const {sin,cos,abs}=Math;
function ramp(a:number,b:number,x:number) {
  const u=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

type Mesh=Float32Array;
function place(mesh:Mesh,i:number,x:number,y:number,c:number,s:number,dx:number,dy:number){
  mesh[i]=(x-500)*c-(y-250)*s+dx;
  mesh[i+1]=(y-250)*c+(x-500)*s+dy;
}

// Head leads the stroke. Its wave propagates down the spine and grows towards
// the peduncle. The flukes trail that bend, while the pectorals steer separately.
function whale(mesh:Mesh,t:number,portrait:boolean){
  const beat=t*tau/4.8, tide=t*tau/14.4;
  const heading=.037*sin(tide+.3)+.012*sin(beat);
  const c=cos(heading),s=sin(heading);
  // The portrait tilt puts the outer fluke at the very edge during the upstroke.
  const dx=(portrait?13:0)+16*sin(tide)+4*sin(beat-.4),dy=13*sin(2*tide+.2)-5*sin(beat);
  const sweep=.117*sin(beat-.75)+.033*sin(tide);
  const roll=.16*sin(beat-3.55);
  for(let col=0;col<columns;col++){
    const x=step*col-border;
    const tail=ramp(545,95,x),fluke=ramp(222,85,x);
    const phase=beat-(935-x)*.0048;
    const bend=(6+42*tail)*sin(phase)+fluke*13*sin(phase-.95);
    const twist=fluke*roll;
    for(let row=0;row<rows;row++){
      const y=step*row-border;
      const fin=ramp(312,397,y)*ramp(310,395,x)*ramp(680,570,x);
      const far=ramp(216,285,y)*ramp(714,795,x);
      const pitch=fin*sweep;
      const u=x-.32*bend-(y-310)*twist-(y-245)*pitch+far*6*sin(beat);
      const v=y+bend+(x-680)*pitch+far*16*sin(beat+.6)
        +fluke*(y-310)*.085*cos(phase);
      place(mesh,row*stride+col*2,u,v,c,s,dx,dy);
    }
  }
}

// An occasional wing stretch interrupts the glide. Both wings pivot from the
// shoulder, with a small delay at the primaries. The bill follows the neck.
function swan(mesh:Mesh,t:number){
  const glide=t*tau/13.2, breath=glide*3;
  const heading=.019*sin(glide)+.008*sin(breath+.8);
  const c=cos(heading),s=sin(heading);
  const dx=20*sin(glide-.5)+4*sin(2*glide),dy=8*sin(breath)+4*sin(glide);
  const neckAngle=.105*sin(2*glide+.4)+.028*sin(breath);
  const nod=.12*sin(breath-.9);
  for(let col=0;col<columns;col++){
    const x=step*col-border;
    const neck=ramp(590,825,x),head=ramp(795,867,x);
    const lag=abs(x-510)*.00125;
    const stretch=((1-cos(glide-lag))*.5)**10;
    const lift=.035*sin(breath-lag)+.106*stretch;
    for(let row=0;row<rows;row++){
      const y=step*row-border;
      const near=ramp(330,185,y)*ramp(570,420,x);
      const distant=ramp(264,147,y)*ramp(460,620,x)*ramp(200,125,y+(x-725)*.42);
      const throat=neck*ramp(115,190,y);
      const tail=ramp(272,94,x)*ramp(247,336,y);
      const fan=near*lift-distant*(lift*.72+.016*sin(breath+.6));
      const u=x-(y-294)*fan-(y-304)*neckAngle*throat-(y-207)*nod*head;
      const v=y+(x-505)*fan+(x-618)*neckAngle*throat+(x-862)*nod*head
        +tail*13*sin(breath-x*.006);
      place(mesh,row*stride+col*2,u,v,c,s,dx,dy);
    }
  }
}

// Project each half-wing around the thorax. Trailing edges lag the downstroke;
// differential depth and a bank change the chord and span independently.
function butterfly(mesh:Mesh,t:number){
  const glide=t*tau/9.6, beat=glide*8+.43*sin(3*glide);
  const bank=.108*sin(glide*2-.5);
  const heading=.063*sin(glide+.6)+.027*sin(glide*3);
  const c=cos(heading),s=sin(heading);
  const dx=23*sin(glide)+7*sin(3*glide),dy=9+15*sin(2*glide+.3)-8*sin(beat-.52);
  for(let row=0;row<rows;row++){
    const y=step*row-border;
    const hind=ramp(215,434,y);
    for(let col=0;col<columns;col++){
      const x=step*col-border;
      const side=x<500?-1:1;
      const span=Math.max(0,abs(x-500)-10);
      const wing=ramp(0,54,span);
      const phase=beat-.48*hind-.001*span;
      const angle=.32-.65*cos(phase)+side*bank+.105*sin(phase*2);
      const depth=span*sin(angle)*wing;
      const perspective=1650/(1650-depth*.33);
      const u=x+side*span*wing*(cos(angle)*perspective-1)+depth*bank*.36;
      const v=y+(y-260)*(perspective-1)-depth*.079
        +wing*(hind*12+span*.024)*sin(phase-.5);
      place(mesh,row*stride+col*2,u,v,c,s,dx,dy);
    }
  }
}

const poses=[whale,swan,butterfly];
export class Rig {
  readonly positions:Float32Array;
  private mesh=new Float32Array(stride*rows);
  private cells:Uint16Array;
  private weights:Float32Array;
  private pose:typeof whale;
  constructor(index:number,points:Point[]){
    this.pose=poses[index];
    this.positions=new Float32Array(points.length*2);
    this.cells=new Uint16Array(points.length);
    this.weights=new Float32Array(points.length*2);
    for(let i=0;i<points.length;i++){
      const u=(points[i].x+border)/step,v=(points[i].y+border)/step;
      const col=Math.floor(u),row=Math.floor(v);
      this.cells[i]=row*stride+col*2;
      this.weights[2*i]=u-col;
      this.weights[2*i+1]=v-row;
    }
  }
  update(t:number,still:boolean,count:number,portrait=false){
    const m=this.mesh;
    if(still){
      for(let i=0;i<m.length;i+=2){
        m[i]=(i%stride)*step/2-border-500;
        m[i+1]=Math.floor(i/stride)*step-border-250;
      }
    }else this.pose(m,t,portrait);
    for(let i=0;i<count;i++){
      const a=this.cells[i],b=a+stride,j=i*2;
      const u=this.weights[j],v=this.weights[j+1];
      const x=m[a]+(m[a+2]-m[a])*u,y=m[a+1]+(m[a+3]-m[a+1])*u;
      this.positions[j]=x+(m[b]+(m[b+2]-m[b])*u-x)*v;
      this.positions[j+1]=y+(m[b+1]+(m[b+3]-m[b+1])*u-y)*v;
    }
  }

  // Invert only the grid cell under the pointer, then sample the original
  // density mask. A folded wing leaves the vacated background unclickable.
  hit(x:number,y:number,mask:Uint8Array){
    const m=this.mesh;
    for(let row=0;row<rows-1;row++){
      for(let col=0;col<columns-1;col++){
        const a=row*stride+2*col,b=a+stride;
        if(x<Math.min(m[a],m[a+2],m[b],m[b+2])||x>Math.max(m[a],m[a+2],m[b],m[b+2])||
           y<Math.min(m[a+1],m[a+3],m[b+1],m[b+3])||y>Math.max(m[a+1],m[a+3],m[b+1],m[b+3]))continue;
        const hx=m[a+2]-m[a],hy=m[a+3]-m[a+1],vx=m[b]-m[a],vy=m[b+1]-m[a+1];
        const wx=m[b+2]-m[b]-hx,wy=m[b+3]-m[b+1]-hy;
        let u=.5,v=.5;
        for(let k=0;k<4;k++){
          const dx=x-m[a]-hx*u-vx*v-wx*u*v,dy=y-m[a+1]-hy*u-vy*v-wy*u*v;
          const ax=hx+wx*v,ay=hy+wy*v,bx=vx+wx*u,by=vy+wy*u;
          const det=ax*by-ay*bx;
          u+=(dx*by-dy*bx)/det;
          v+=(ax*dy-ay*dx)/det;
        }
        if(u<0||u>1||v<0||v>1)continue;
        const px=Math.floor((col+u)*step-border),py=Math.floor((row+v)*step-border);
        if(px>=0&&px<1000&&py>=0&&py<500&&mask[py*1000+px]>0)return true;
      }
    }
    return false;
  }
}
