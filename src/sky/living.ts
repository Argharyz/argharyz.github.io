import {PigRoll} from './roll.ts';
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

// Two wing planes meet the shoulder above the breast. Leading fingers
// start a stroke first. The membrane bows and the distal joints follow.
function dragon(mesh:Mesh,t:number,portrait:boolean,action=-1){
  const charge=ramp(0,1.55,action)*(1-ramp(1.55,2.25,action));
  const blow=ramp(1.5,2.12,action)*(1-ramp(4.14,5.02,action));
  const open=ramp(1.44,1.94,action)*(1-ramp(4.4,5.12,action));
  const bankAway=ramp(0,1.92,action)*(1-ramp(4.82,6.55,action));
  const recoil=ramp(1.66,1.96,action)*(1-ramp(1.96,2.45,action));
  // Slow on approach, catch up on the glide out. Keep the free flight
  // phase continuous underneath the accent stroke.
  const turn=(t-.8*charge-.8*blow)*tau/15,beat=turn*7+.34*sin(turn*2);
  const zoom=1-(portrait?.26:.21)*bankAway;
  const power=.62+.38*cos(turn-.5), bank=.07*sin(turn+.3);
  const pitch=bank+.024*sin(beat-.5)*power;
  const c=cos(pitch)*zoom,s=sin(pitch)*zoom;
  const dx=21*sin(turn)+6*sin(turn*2)-100*bankAway-9*recoil,dy=11*sin(turn*2)-14*power*sin(beat-.7)+14*charge-17*recoil;
  const nod=.09*sin(turn*2+.6)+.024*sin(beat-1)-.21*charge+.085*blow;
  for(let col=0;col<columns;col++){
    const x=col*step-border;
    const far=ramp(548,634,x);
    const span=abs(x-596);
    const fraction=Math.min(1,span/(far>.5?325:492));
    const phase=beat-.0027*span+far*.18;
    const stroke=sin(4.75*(action-1.72)-.0016*span);
    const lift=ramp(.22,1.35,action)*(1-ramp(1.48,1.97,action));
    const down=power*(.4+.6*sin(phase))*(1-lift)*(1-blow)-.29*lift+blow*(.41+.56*stroke);
    const chest=ramp(471,586,x)*ramp(750,625,x)*charge;
    const switchback=ramp(438,72,x);
    const ripple=sin(6*(action-1.76)-.011*(486-x))*switchback*blow;
    const reach=1.05-.21*down+.10*cos(phase)*power;
    const tail=sin(turn*4-(480-x)*.012)*switchback;
    const head=ramp(677,826,x);
    const claws=cos(beat-.9)*ramp(300,600,x);
    for(let row=0;row<rows;row++){
      const y=step*row-border;
      const membrane=ramp(278,135,y)*(1-far)+ramp(198,65,y)*far;
      const fold=ramp(265,112,y)*ramp(584,486,x)+ramp(219,65,y)*far;
      const load=power*sin(phase-.006*(y-55));
      const angle=membrane*(down-.24)*.23;
      const stern=ramp(208,342,y);
      const jaw=head*ramp(121,185,y);
      const claw=ramp(327,426,y);
      const lower=ramp(850,933,x)*ramp(226,258,y)*open;
      const extension=ramp(630,814,x)*ramp(78,164,y);
      const u=x+(x-594)*membrane*(reach-1)*.59+(y-228)*angle
        +stern*tail*12-(y-218)*jaw*nod+claw*claws*12+extension*(22*blow-24*charge)-lower*7;
      const v=y+(232-y)*fold*(down-.22)*.32
        +membrane*(fraction*(57-26*far)*(down-.24)+load*11+bank*(x-596)*.46)
        +stern*(tail*41+switchback*8*sin(turn*4-x*.015))+(x-741)*jaw*nod+claw*claws*7
        +chest*ramp(185,344,y)*17+lower*28+stern*ripple*17;
      place(mesh,row*stride+col*2,u,v,c,s,dx,dy);
    }
  }
}

// Feet meet a common ground line. A short crouch launches a ballistic hop,
// then the ears and tail settle after the feet. The smile flattens in a blink.
function pig(mesh:Mesh,t:number){
  const phase=t%8.4,beat=phase*tau/8.4,breath=sin(beat*3);
  const flight=Math.max(0,Math.min(1,(phase-1.08)/.82));
  const airborne=4*flight*(1-flight);
  const squash=.083*Math.exp(-(((phase-1.03)/.15)**2))+
    .061*Math.exp(-(((phase-1.96)/.135)**2));
  const stretch=.035*airborne-squash+.013*breath;
  const trot=ramp(7.35,7.65,phase)*ramp(8.32,8.05,phase);
  const stridePhase=beat*11;
  const pitch=.022*sin(beat*2+.4)+.086*sin(tau*flight)*airborne;
  const c=cos(pitch),s=sin(pitch);
  const dx=18*sin(beat)+9*sin(beat*3)*trot,dy=15-69*airborne-6*trot*abs(sin(stridePhase));
  const flutter=.23*airborne*sin(5*flight)+.15*Math.exp(-(((phase-2.12)/.23)**2))+.042*sin(beat*5);
  const wag=.29*sin(beat*8)+.14*sin(beat*13)+.28*airborne;
  const blink=Math.exp(-(((phase-2.6)/.096)**2))+.78*Math.exp(-(((phase-5.18)/.095)**2));
  for(let col=0;col<columns;col++){
    const x=col*step-border;
    const curl=ramp(722,817,x);
    const side=x<380?-1:1;
    const hinge=side<0?310:467;
    const eye=ramp(58,30,Math.min(abs(x-282),abs(x-450)));
    const leg=cos((x-307)*.024);
    for(let row=0;row<rows;row++){
      const y=step*row-border;
      const ear=ramp(215,167,y)*ramp(100,139,y)*ramp(95,44,abs(x-(side<0?269:520)));
      const lid=blink*eye*ramp(39,13,abs(y-222));
      const foot=ramp(349,432,y);
      const tail=curl*ramp(284,133,y);
      const u=x-(x-485)*stretch*.57-(y-125)*ear*side*flutter-(y-146)*tail*wag+
        foot*(21*trot*leg*sin(stridePhase)+airborne*(x-485)*.113);
      const v=y+(y-425)*stretch+(x-hinge)*ear*side*flutter+Math.min(114,x-752)*tail*wag+
        lid*(234-y)*.72-foot*(trot*18*Math.max(0,leg*cos(stridePhase))+airborne*12);
      place(mesh,row*stride+col*2,u,v,c,s,dx,dy);
    }
  }
}

const poses=[whale,swan,butterfly,dragon,pig];
export class Rig {
  readonly positions:Float32Array;
  private mesh=new Float32Array(stride*rows);
  private cells:Uint16Array;
  private weights:Float32Array;
  private pose:(typeof poses)[number];
  private roll?:PigRoll;
  get opacity(){return this.roll?.active?this.roll.opacity:undefined}
  constructor(index:number,points:Point[]){
    this.pose=poses[index];
    if(index===4)this.roll=new PigRoll(points);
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
  update(t:number,still:boolean,count:number,portrait=false,action=-1){
    const m=this.mesh;
    if(still){
      for(let i=0;i<m.length;i+=2){
        m[i]=(i%stride)*step/2-border-500;
        m[i+1]=Math.floor(i/stride)*step-border-250;
      }
    }else this.pose(m,t,portrait,action);
    for(let i=0;i<count;i++){
      const a=this.cells[i],b=a+stride,j=i*2;
      const u=this.weights[j],v=this.weights[j+1];
      const x=m[a]+(m[a+2]-m[a])*u,y=m[a+1]+(m[a+3]-m[a+1])*u;
      this.positions[j]=x+(m[b]+(m[b+2]-m[b])*u-x)*v;
      this.positions[j+1]=y+(m[b+1]+(m[b+3]-m[b+1])*u-y)*v;
    }
    this.roll?.apply(this.positions,t,still,count);
  }

  // Sample the same lattice that drives the upper lip, jaw and throat.
  anchor(x:number,y:number,out:Float32Array,i:number){
    const a=(y+border)/step*stride+(x+border)/step*2;
    out[i]=this.mesh[a];out[i+1]=this.mesh[a+1];
  }

  // Invert only the grid cell under the pointer, then sample the original
  // density mask. A folded wing leaves the vacated background unclickable.
  hit(x:number,y:number,mask:Uint8Array){
    if(this.roll?.active){
      // Several depths project onto the same cell mid-roll. Hit the
      // projected cloud instead of inverting a singular planar projection.
      let near=0;
      for(let i=0;i<this.positions.length;i+=2){
        if(this.roll.opacity[i]<.15)continue;
        const d=(this.positions[i]-x)**2+(this.positions[i+1]-y)**2;
        if(d<1e-5||d<225&&++near>=3)return true;
      }
      return false;
    }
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
