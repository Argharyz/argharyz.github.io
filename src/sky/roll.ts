import type {Point} from './figures';

const {sin,cos,abs,PI}=Math;
function ease(a:number,b:number,t:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
const bell=(x:number)=>Math.exp(-x*x);

// Shoulder and hip pairs in rest space. +z points at the viewer. The
// diagonal body axis is a little higher at the rump than at the cheeks.
const joints=[
  {x:308,axis:240,y:322,z:-70,r:34},
  {x:443,axis:230,y:330,z: 76,r:43},
  {x:586,axis:224,y:324,z:-68,r:34},
  {x:692,axis:225,y:307,z: 74,r:42}
];

// Only the exposed sections of the legs are drawn in the standing mask.
// Bind once, extending each section up to its joint under the coat.
function legAt(x:number,y:number){
  if(y>=361&&x<346)return 0;
  if(y>=371&&x>393&&x<490)return 1;
  if(y>=363&&x>548&&x<625)return 2;
  if(y>=345&&x>644)return 3;
  return -1;
}
const seam=[361,371,363,345];

// Soft intersection with the front of an ellipsoid. Fade before the
// silhouette so that a receding foot never produces a hard cutout.
function transmission(x:number,y:number,z:number,depth:number){
  const section=1-x*x-y*y;
  // Round off the grazing-angle singularity of sqrt(section).
  const front=depth*Math.sqrt((section+Math.sqrt(section*section+.04))*.5);
  return 1-ease(-.38,.36,section)*(1-ease(-48,48,z-front));
}

export class PigRoll {
  private readonly bind:Float32Array;
  private readonly legs:Int8Array;
  private readonly angles=new Float32Array(4*6);
  readonly opacity:Float32Array;
  active=false;
  constructor(points:Point[]){
    this.bind=new Float32Array(points.length*6);
    this.legs=new Int8Array(points.length).fill(-1);
    this.opacity=new Float32Array(points.length).fill(1);
    for(let i=0;i<points.length;i++){
      const {x,y,part=0}=points[i],j=i*6;
      const leg=part===0?legAt(x,y):-1;
      this.legs[i]=leg;
      const b=this.bind;
      b[j]=x;b[j+1]=y;b[j+2]=part;
      if(leg>=0){
        const joint=joints[leg],localX=x-joint.x;
        const dist=y-seam[leg];
        // A round section remains visible end-on. No depth resampling.
        b[j+3]=joint.r*Math.sqrt(Math.max(0,1-(localX/joint.r)**2))*sin(i*1.721);
        b[j+4]=localX;
        b[j+5]=dist+(seam[leg]-joint.y)*ease(0,56,dist);
      }else{
        // The diffuse fringe lies outside the nominal ellipsoid. Give
        // it thickness too, or those samples collapse edge-on.
        const depth=Math.sqrt(Math.max(.065,1-((x-517)/267)**2-((y-220)/160)**2));
        const r=13.5*Math.sqrt((i*.754877666)%1),a=i*2.399963;
        b[j+3]=depth*146*sin(i*1.721);
        b[j+4]=(x<370?282:450)+r*cos(a);
        b[j+5]=221+r*sin(a);
      }
    }
  }
  apply(out:Float32Array,t:number,still:boolean,count:number){
    const p=t%8.4;
    const blend=ease(2,2.30,p)*ease(7.45,7.03,p);
    this.active=!still&&blend>0;
    if(!this.active)return;
    // The reference rocks onto its back, smiles, opens its eyes, then
    // pushes off on the last half swing. Head and ears follow the ribs.
    const back=ease(2.3,3.19,p)-ease(6.12,7.01,p);
    const turn=ease(2.4,3.23,p)-ease(6.2,7.03,p);
    const wave=(p-3.16)*4.55;
    const rock=sin(wave)*back;
    const toss=bell((p-6.15)/.25);
    const roll=PI*back+.22*rock-.19*toss;
    // The face turns toward the viewer with a small lag at the neck.
    const face=PI*turn+.18*sin(wave-.42)*back-.14*toss;
    const ca=cos(face),sa=sin(face),cr=cos(roll),sr=sin(roll);
    const lean=.085*rock-.09*toss+.05*sin(back*PI);
    const c=cos(lean),s=sin(lean);
    const impact=bell((p-3.19)/.16)+bell((p-7.02)/.12);
    const crouch=bell((p-2.34)/.19)+bell((p-6.96)/.16);
    const stretch=1-.074*impact+.03*bell((p-7.22)/.12)+.016*rock-.065*crouch;
    const dx=18*rock+26*sr,dy=15+31*back+24*abs(sr)-160*(stretch-1)+10*crouch;
    // The smile is fully drawn on landing and stays through the last sway.
    const open=ease(2.03,2.3,p)-ease(2.86,3.13,p)+ease(6.36,6.6,p)-ease(7.06,7.36,p);
    const flap=11*sin(wave-.8)*back+15*sin(PI*turn);
    const wag=1.33*back+.19*sin(2*wave-.6)+.17*sr;
    const cw=cos(wag),sw=sin(wag);
    const b=this.bind,angles=this.angles;
    // Flexion precedes the roll. The weight-bearing pair folds more.
    // Upper and lower shafts meet at the same knee in local space.
    for(let l=0;l<4;l++){
      const k=l*6,side=l<2?1:-1;
      const fold=Math.min(1,.8*crouch+abs(sr)*(l%2?.95:.67));
      const kick=.23*back*sin(2*wave+l*2.24);
      const upper=side*fold*.68+kick;
      const lower=kick-side*(fold*.92+.12*back);
      angles[k]=sin(upper);angles[k+1]=cos(upper);
      angles[k+2]=sin(lower);angles[k+3]=cos(lower);
      angles[k+4]=.13*back*cos(wave*2+l*2.24);
      angles[k+5]=side*back*12;
    }
    for(let i=0;i<count;i++){
      const j=i*6,k=i*2,x=b[j],y=b[j+1],part=b[j+2],leg=this.legs[i];
      let u=x,v=y;
      if(leg>=0){
        const joint=joints[leg],m=leg*6;
        const across=b[j+4],length=b[j+5],thigh=Math.min(53,length);
        const shin=length-thigh,hinge=ease(35,71,length);
        const bend=angles[m]+(angles[m+2]-angles[m])*hinge;
        const along=thigh*angles[m+1]+shin*angles[m+3]-across*bend;
        const localY=joint.y-joint.axis+along;
        const localZ=joint.z+b[j+3]+angles[m+4]*length;
        // Rigid rotation in the transverse plane, followed by projection.
        const z=localZ*cr-localY*sr;
        const scale=1/(1-(z-joint.z)/1850);
        u=joint.x+angles[m+5]+scale*(across+thigh*angles[m]+shin*angles[m+2]);
        v=joint.axis+scale*(localY*cr+localZ*sr);
        const body=transmission((u-520)/247,(v-225)/147,z,130);
        const cheek=transmission((u-378)/183,(v-246)/130,z-48,121);
        // Far feet pass behind the barrel even where the face mask is sparse.
        const visible=body*cheek*(1-ease(20,104,-z)*ease(.47,.94,sr));
        this.opacity[i]=1+blend*(visible-1);
      }else if(part>=64){
        if(part>207){
          u+=(b[j+4]-u)*open;
          v+=(b[j+5]-v)*open;
        }else if(part>127){
          const hinge=x<380?310:467;
          const tip=ease(0,92,abs(x-hinge));
          v+=flap*tip;
          u+=(x<380?1:-1)*flap*tip*.48;
        }
        const a=u-378,h=v-246;
        u=378+4*turn+a*ca-1.23*h*sa;
        v=246-6*turn+a*sa/1.23+h*ca+11*sin(wave-.45)*back;
      }else if(part>15){
        const a=x-737,h=y-178;
        u=737-27*back+a*cw-h*sw-12*sr;
        v=226-48*cr+12*sr+a*sw+h*cw;
      }else{
        // The barrel shares the limb rotation. At the neck only the
        // crescent behind the cheek is exposed, so taper to its surface.
        const flank=x>=564;
        const depth=b[j+3],height=y-220;
        const rotated=height*cr+depth*sr;
        const z=depth*cr-height*sr;
        const neck=24*back*ease(195,103,y)*ease(730,583,x)+depth*sr*.33;
        const overlap=flank?58*abs(sr)+36*back:36*back;
        u=x-overlap*ease(725,541,x)*ease(305,510,x)+sr*(height*.06+(flank?z*.035:0));
        v=(flank?220+rotated:y+neck)+rock*(x-530)*.041;
        const behindFace=ease(1.28,.79,((u-378)/184)**2+((v-246)/135)**2);
        this.opacity[i]=1-.76*behindFace*blend*abs(sr);
      }
      const X=(u-500)*(1+(1-stretch)*.53),Y=(v-250)*stretch;
      // Only crossfade into/out of the standing mesh before/after rotation.
      out[k]+=blend*(X*c-Y*s+dx-out[k]);
      out[k+1]+=blend*(Y*c+X*s+dy-out[k+1]);
    }
  }
}
