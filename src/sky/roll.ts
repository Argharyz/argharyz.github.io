import type {Point} from './figures';

const {sin,cos,abs,PI}=Math;
function ease(a:number,b:number,t:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
const bell=(x:number)=>Math.exp(-x*x);

// Pose a rounded cheek disk independently of the rolling barrel. Sample depth once
// so the projection keeps its rounded profile during the turn.
export class PigRoll {
  private readonly bind:Float32Array;
  active=false;
  constructor(points:Point[]){
    this.bind=new Float32Array(points.length*6);
    for(let i=0;i<points.length;i++){
      const {x,y,part=0}=points[i],j=i*6;
      const depth=Math.sqrt(Math.max(0,1-((x-517)/255)**2-((y-220)/153)**2));
      const r=13.5*Math.sqrt((i*.754877666)%1),a=i*2.399963;
      this.bind[j]=x;
      this.bind[j+1]=y;
      this.bind[j+2]=part;
      this.bind[j+3]=depth*146*sin(i*1.721);
      this.bind[j+4]=(x<370?282:450)+r*cos(a);
      this.bind[j+5]=221+r*sin(a);
    }
  }
  apply(out:Float32Array,t:number,still:boolean,count:number){
    const p=t%8.4;
    const blend=ease(2,2.42,p)*ease(7.45,7.03,p);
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
    const face=PI*turn+.18*sin(wave-.42)*back-.14*toss;
    const ca=cos(face),sa=sin(face),cr=cos(roll),sr=sin(roll);
    const lean=.085*rock-.09*toss+.05*sin(back*PI);
    const c=cos(lean),s=sin(lean);
    const impact=bell((p-3.19)/.16)+bell((p-7.02)/.12);
    const stretch=1-.074*impact+.03*bell((p-7.22)/.12)+.016*rock;
    const dx=18*rock+12*sin(roll),dy=15+31*back-13*abs(sr)-160*(stretch-1);
    const open=ease(2.03,2.3,p)-ease(3.26,3.47,p)+ease(5.34,5.55,p)-ease(7.06,7.36,p);
    const flap=11*sin(wave-.8)*back+15*sin(PI*turn);
    const wag=1.33*back+.19*sin(2*wave-.6)+.17*sr;
    const cw=cos(wag),sw=sin(wag);
    const b=this.bind;
    for(let i=0;i<count;i++){
      const j=i*6,k=i*2,x=b[j],y=b[j+1],part=b[j+2];
      let u=x,v=y;
      if(part>=64){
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
        // The curl swivels from its root rather than flattening edge on.
        const a=x-737,h=y-178;
        u=737-27*back+a*cw-h*sw-12*sr;
        v=178+96*back+a*sw+h*cw;
      }else{
        const leg=x<375?0:x<520?1:x<630?2:3;
        const hip=leg===0?361:leg===1?371:leg===2?363:345;
        if(y>=hip && (x<346||x>393&&x<490||x>548&&x<625||x>644)){
          // Fold the feet over the body in two depth planes, keeping
          // each root inside the back even at full extension.
          const reach=y-hip;
          const top=leg===0?120:leg===1?82:leg===2?77:117;
          const kick=sin(2*wave+leg*2.24);
          const depth=(leg%2?1:-1)*(30+.63*reach);
          u=x+back*(leg===0?23:leg===3?-14:0)+reach*(.24*kick*back+.13*sr);
          const root=back*ease(55,0,reach)*(leg===2?53:36);
          v=hip+(top-hip)*back+reach*cr*(1+(leg%2?0:.18)*back)+root+depth*sr+back*8*cos(wave*2+leg*2.24);
        }else{
          // Keep the round torso behind the rotating face. A rolling
          // current crosses its surface independently of the silhouette.
          u=x-(28+28*ease(210,130,y))*back*ease(725,541,x)*ease(305,510,x)+sr*(y-222)*.06;
          v=y+24*back*ease(195,103,y)*ease(730,583,x)+b[j+3]*sr*.33+rock*(x-530)*.041;
        }
      }
      const X=(u-500)*(1+(1-stretch)*.53),Y=(v-250)*stretch;
      out[k]+=blend*(X*c-Y*s+dx-out[k]);
      out[k+1]+=blend*(Y*c+X*s+dy-out[k+1]);
    }
  }
}
