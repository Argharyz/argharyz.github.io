import assert from 'node:assert/strict';
import {Rig} from '../src/sky/living.ts';

// The landmarks describe the two extremities, an anchor and a moving joint.
// Compare distances within each body to detect rigid translation or rotation.
const cases=[
  ['Whale',14.4,[[19,210],[957,65],[685,235],[361,455],[147,309],[49,421]]],
  ['Swan',13.2,[[145,20],[968,235],[602,304],[856,203],[827,18],[84,307]]],
  ['Butterfly',9.6,[[108,31],[892,31],[500,265],[292,455],[500,350],[708,455]]],
  ['Dragon',15,[[91,183],[919,108],[592,254],[486,54],[24,317],[966,211],[787,103],[694,22],[228,219],[617,385]]],
  ['Pig',8.4,[[221,168],[861,68],[482,239],[442,446],[265,220],[761,110],[318,297],[695,417],[567,181],[415,70]]]
];
for(const [index,[name,period,anchors]] of cases.entries()){
  if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
  const points=anchors.map(([x,y],i)=>({x:x+.45,y:y+.45,
    part:name==='Pig'?[160,32,240,0,240,32,96,0,160,0][i]:0}));
  const mask=new Uint8Array(500000);
  for(const [x,y] of anchors)mask[y*1000+x]=1;
  const rig=new Rig(index,points);
  for(const portrait of [true,false]){
    const positions=rig.positions;
    const distance=(a,b)=>Math.hypot(positions[2*a]-positions[2*b],positions[2*a+1]-positions[2*b+1]);
    const spans=[],ratios=[];
    const angle=portrait?-.36:0;
    rig.update(0,true,points.length,portrait);
    const rest=positions.slice();
    rig.update(0,false,points.length,portrait);
    const start=positions.slice();
    let last=positions.slice();
    for(let frame=0;frame<=period*60;frame++){
      rig.update(frame/60,false,points.length,portrait,frame/60-3.4);
      for(let i=0;i<positions.length;i+=2){
        const x=positions[i],y=positions[i+1];
        const screenX=x*Math.cos(angle)-y*Math.sin(angle);
        assert(Math.abs(screenX)<(portrait?495:562),name+' horizontal bounds');
        assert(Math.abs(y)<305,name+' vertical bounds');
        if(frame%10===0 && (rig.opacity?.[i/2]??1)>.15)
          assert(rig.hit(x,y,mask),name+' deformed hit test');
        assert(Math.hypot(x-last[i],y-last[i+1])<30,name+' continuous motion');
      }
      last.set(positions);
      spans.push(distance(0,1));
      ratios.push(distance(0,2)/distance(2,3));
    }
    const range=a=>Math.max(...a)-Math.min(...a);
    assert(range(spans)>10&&range(ratios)>.02,name+' independent joints');
    assert(positions.every((x,i)=>Math.abs(x-start[i])<.001),name+' seamless cycle');
    rig.update(3,true,points.length,portrait);
    assert.deepEqual(positions,rest);
    assert(!rig.hit(0,-249,mask));
    console.log(name,portrait?'portrait':'landscape',period+'s','span change',range(spans).toFixed(1));
  }
}

if(process.argv.length===2||process.argv.slice(2).includes('Pig')){
  // Isolated leg samples let us distinguish the far pair, even where
  // the real body would also intercept the pointer.
  const points=[];
  for(const [x,y,length] of [[308,361,70],[443,371,86],[586,363,49],[692,345,88]]){
    for(let j=0;j<=10;j++)for(let i=-2;i<=2;i++)
      points.push({x:x+i*10,y:y+j*length/10,part:0});
  }
  const rig=new Rig(4,points),last=rig.positions.slice();
  const prior=new Float32Array(points.length).fill(1);
  const mask=new Uint8Array(500000);
  const pose=t=>rig.update(t,false,points.length);
  let maxStep=0,maxFade=0;
  for(let frame=0;frame<=504;frame++){
    pose(frame/60);
    for(let i=0;i<points.length;i++){
      const a=rig.opacity?.[i]??1;
      assert(a>=0&&a<=1);
      maxFade=Math.max(maxFade,Math.abs(a-prior[i]));
      prior[i]=a;
      if(frame>0)maxStep=Math.max(maxStep,Math.hypot(
        rig.positions[2*i]-last[2*i],rig.positions[2*i+1]-last[2*i+1]));
    }
    last.set(rig.positions);
  }
  assert(maxStep<30&&maxFade<.45,'no single-frame leg jumps');
  for(const start of [2.3,6.12]){
    for(const u of [0,.25,.5,.75,1]){
      pose(start+.89*u);
      const weight=[0,0,0,0];
      rig.opacity.forEach((v,i)=>weight[Math.floor(i/55)]+=v/55);
      if(u===.5){
        assert(Math.max(...weight)<.05,'legs concealed behind the barrel');
        assert(!rig.hit(rig.positions[0],rig.positions[1],mask));
      }else if(u===0||u===1)assert(Math.min(...weight)>.18,'all four feet emerge');
      else{
        const near=weight[1]+weight[3],far=weight[0]+weight[2];
        assert((start<3)===(u===.25)?near>far:far>near,'pair depth order');
      }
    }
  }
  console.log('Pig limb projection, occlusion, reversal OK',maxStep.toFixed(2),maxFade.toFixed(3));
}
