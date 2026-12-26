// One map for both the engraving and BFS. Dots are cell centres, spaces
// are open edges. S is the gate and E the destination in the central cell.
export const grid=[
  '+-+-+-+-+-+-+-+',
  '|.|. . .|. .|.|',
  '+ +-+-+ + +-+ +',
  '|. .|. . . .|.|',
  '+ + +-+ +-+ + +',
  '|.|. . .|. .|.|',
  '+-+ +-+-+ + + +',
  '|. .|.|E|.|. .|',
  '+ + + + +-+-+ +',
  '|.|.|. . . . .|',
  '+ + +-+ +-+ + +',
  'S.|. .|. .|.|.|',
  '+-+ +-+-+ +-+ +',
  '|. .|. . . .|.|',
  '+-+-+-+-+-+-+-+',
];

export function engrave(rows:readonly string[]){
  const width=rows[0].length,height=rows.length;
  const step=84/(Math.max(width,height)-1);
  const map=rows.join('');
  const start=map.indexOf('S'),end=map.indexOf('E');
  if(rows.some(row=>row.length!==width)||start<0||end<0||
     start!==map.lastIndexOf('S')||end!==map.lastIndexOf('E')){
    throw Error('Invalid Problem Solving maze');
  }
  const location=(i:number)=>[(i%width-(width-1)/2)*step,(Math.floor(i/width)-(height-1)/2)*step].join(' ');
  let rim='',walls='';
  for(let i=0;i<map.length;i++){
    if(map[i]!=='-'&&map[i]!=='|')continue;
    const offset=map[i]==='-'?1:width;
    const segment='M'+location(i-offset)+'L'+location(i+offset);
    if(i<width||i>=map.length-width||i%width===0||i%width===width-1)rim+=segment;
    else walls+=segment;
  }

  const parent=new Int32Array(map.length).fill(-1);
  parent[start]=start;
  const queue=[start];
  for(const i of queue){
    for(const next of [i-width,i+width,i-1,i+1]){
      if(next<0||next>=map.length||parent[next]!==-1)continue;
      if(Math.abs(i%width-next%width)>1||!'. E'.includes(map[next]))continue;
      parent[next]=i;
      queue.push(next);
    }
  }
  if(parent[end]<0)throw Error('Unreachable Problem Solving exit');
  const route=[end];
  for(let i=end;i!==start;i=parent[i])route.push(parent[i]);
  return {rim,walls,route:'M'+route.reverse().map(location).join('L'),exit:location(end)};
}

// This module is only imported by the Astro template, never the hover script.
export const maze=engrave(grid);
