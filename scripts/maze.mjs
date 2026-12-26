import assert from 'node:assert/strict';
import {grid,maze,engrave} from '../src/emblems/maze.ts';

const path=maze.route.slice(1).split('L').map(pair=>pair.split(' ').map(Number));
assert.deepEqual(path[0],[-42,24]);
assert.equal(path.at(-1).join(' '),maze.exit);
assert.equal(new Set(path.map(String)).size,path.length);
const walls=(maze.rim+maze.walls).split('M').slice(1).map(d=>d.split(/[L ]/).map(Number));
const gap=(p,a,b)=>Math.max(0,a-p,p-b);
let clearance=Infinity;
for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i];
  assert.equal(Math.hypot(u-x,v-y),6);
  // Check the rendered segments, including the round moving tip and wall caps.
  for(let t=0;t<=12;t++){
    const a=x+(u-x)*t/12,b=y+(v-y)*t/12;
    assert(Math.abs(a)<=42&&Math.abs(b)<=42);
    for(const [left,top,right,bottom] of walls){
      clearance=Math.min(clearance,Math.hypot(gap(a,left,right),gap(b,top,bottom)));
    }
  }
}
assert(clearance>2.8+2.7/2);

// Independent cell-level walk through the passages. A connected tree
// has only one simple solution and no sealed cells.
const cells=[[1,11]],seen=new Set(['1,11']);
let edges=0;
for(const [x,y] of cells){
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(grid[y+dy][x+dx]!==' ')continue;
    const next=[x+2*dx,y+2*dy];
    edges++;
    if(!seen.has(String(next))){
      seen.add(String(next));
      cells.push(next);
    }
  }
}
assert.equal(seen.size,49);
assert.equal(edges/2,48);
assert.equal(walls.length,63);
const blocked=grid.slice();
blocked[8]=blocked[8].slice(0,7)+'-'+blocked[8].slice(8);
assert.throws(()=>engrave(blocked),/Unreachable/);
console.log(seen.size,'cells connected,',path.length-1,'half-steps, minimum centreline clearance',clearance);
