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
        if(frame%10===0)assert(rig.hit(x,y,mask),name+' deformed hit test');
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
