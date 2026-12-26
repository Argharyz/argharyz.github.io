// Red controls sampling density, green marks gold ink.
// The field is never displayed. Each visible star is drawn independently.
import { dragonField, pigField, landmarks } from './creatures';
export const names = ['The Whale', 'The Swan', 'The Butterfly', 'The Dragon', 'The Pig'];
export type Point = { x: number; y: number; gold: boolean; part?: number };
export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function density(index: number) {
  const map = document.createElement('canvas');
  map.width = 1000;
  map.height = 500;
  const ctx = map.getContext('2d')!;
  let part=0; // Blue identifies independently posed pig features.
  const fill = (d: string, amount = 180) => {
    ctx.fillStyle = 'rgb('+amount+',0,'+part+')';
    ctx.fill(new Path2D(d));
  };
  function line(d: string, width: number, ink = '#ff0000') {
    ctx.lineWidth = width;
    ctx.strokeStyle = part?ink.slice(0,5)+part.toString(16):ink;
    ctx.stroke(new Path2D(d));
  }
  const gold = '#ffff00';
  if (index === 0) {
    // Distant flipper, tail flukes, dorsal ridge and upper jaw.
    fill('M684 239 Q754 297 826 289 Q846 288 820 281 Q764 259 754 203Z',125);
    const whale = 'M218 294 C166 298 135 264 92 230 Q60 203 19 210 C55 224 64 286 126 302 L146 309 C89 330 95 389 47 422 Q117 414 159 359 Q189 327 232 327 C377 328 450 384 651 293 Q755 270 868 201 Q968 133 962 71 C945 25 771 43 650 84 Q546 113 452 193 C416 218 393 191 337 218 Q374 220 368 242 Q313 289 218 294Z';
    fill(whale,205);
    line(whale, 3.2);
    fill('M49 223 Q111 285 159 306 Q115 296 87 263Z M71 407 Q113 377 122 345 Q156 312 211 312 Q147 321 71 407',74);
    fill('M205 308 C417 309 486 270 586 182 Q711 61 929 66 Q701 55 566 175 Q421 296 205 308',28);
    fill('M268 323 Q485 336 608 216 Q722 115 838 127 Q683 157 608 251 Q503 343 268 323',42);
    // Individually curved ventral grooves.
    fill('M492 333 Q653 245 753 207 Q903 164 961 76 C955 147 862 217 740 266 Q583 328 492 333Z',4);
    for(let i=0;i<9;i++){
      line(`M${960-i*2} ${77+i*6} Q${909-i*3} ${159+i*9} ${744-i*4} ${207+i*7} Q${610+i*4} ${252+i*7} 492 333`, 3, i===2||i===7 ? gold : '#dd0000');
    }
    line('M959 75 Q899 177 751 204 Q728 207 709 216', 5, gold);
    line('M956 70 C877 28 730 65 619 99', 2.5, gold);
    fill('M706 231 Q624 240 550 326 C509 378 463 407 362 447 Q336 461 373 459 C468 450 552 433 599 382 Q653 320 706 231Z',0);
    fill('M702 223 C623 249 578 277 539 329 Q487 399 358 455 Q336 467 378 464 C499 451 563 416 608 370 Q650 327 702 223Z',212);
    line('M700 226 Q613 259 540 341 T363 457',4,gold);
    line('M685 249 Q571 415 409 445',4,'#470000');
    line('M151 314 Q317 336 499 239',2.5,gold);
    fill('M730 183a10 8 -15 1 0 20 -4a10 8 -15 1 0 -20 4',0);
  } else if (index === 1) {
    fill('M481 286 Q470 176 639 84 L829 17 Q819 42 735 84 L806 57 Q792 88 731 111 L775 98 Q735 146 699 143 L733 135 Q693 189 630 209 L582 285Z',110);
    fill('M82 307 C183 329 294 278 347 256 Q433 219 538 274 Q577 316 674 261 C757 220 809 175 861 186 Q895 186 905 213 L971 235 L885 225 Q866 210 841 215 Q792 218 727 282 Q648 369 528 392 Q376 438 259 356 L150 380 L190 359 L114 349 L154 342Z',201);
    fill('M270 318 Q318 298 365 252 C290 229 224 164 187 107 L151 28 Q200 62 293 84 Q516 119 556 325 Q430 397 270 318Z',185);
    for (let i=0;i<10;i++) {
      const x=145-6*i, y=20+25*i;
      fill(`M${x} ${y} Q${x+91} ${y+29} 349 ${110+21*i} L407 ${175+16*i} Q${x+65} ${y+96} ${x} ${y}`,175);
      line(`M${x} ${y} Q${x+70} ${y+72} 432 ${176+19*i}`,6,i%3===0?gold:'#240000');
    }
    line('M268 353 Q480 470 670 321 Q832 164 889 215',5,gold);
    line('M169 33 Q467 125 535 284',6,gold);
    line('M889 216 L968 235',12,gold);
  } else if(index===2) {
    for (let side=0;side<2;side++) {
      ctx.setTransform(side ? -1:1,0,0,1,side?1000:0,0);
      const wing = 'M498 263 C411 105 244 51 108 31 C75 105 144 190 198 213 Q254 236 283 243 C172 278 212 402 302 394 Q314 403 292 457 Q329 447 354 382 Q416 400 496 267Z';
      fill(wing,177);
      line(wing,7,gold);
      for(let i=0;i<7;i++) {
        const x=114+3*i*i, y=49+i*34;
        line(`M492 259 Q${340-i*12} ${85+i*37} ${x} ${y}`,9,'#2b0000');
        line(`M492 259 Q${340-i*12} ${78+i*37} ${x} ${y}`,3,gold);
      }
      for(let i=0;i<6;i++) line(`M490 263 Q${282+i*31} ${276+i*4} ${236+i*30} ${316+i*(25-3*i)}`,5,'#260000');
      line('M500 242 Q469 105 402 104',3,gold);
      line('M490 263 Q325 272 294 451',5,gold);
    }
    fill('M500 199 Q476 228 500 363 Q524 228 500 199',255);
  }
  if(index===3)dragonField(fill,line);
  if(index===4)pigField(fill,line,value=>part=value);
  return ctx.getImageData(0,0,1000,500).data;
}
export function form(index:number, count:number) {
  const field = density(index);
  const random = randomStream(557+index);
  const points: Point[] = [];
  while(points.length<count) {
    const x=random()*1000, y=random()*500;
    const p = (Math.floor(y)*1000+Math.floor(x))*4;
    if (random()*255 >= field[p]) continue;
    const detail=index===4&&x<538&&y>170&&y<366||index===3&&x>769;
    const spread = Math.pow(random(),12)*(detail?14:92) + .95;
    points.push({part:field[p+2],x:x+spread*(random()-.5),y:y+spread*(random()-.5),gold:!!field[p+1] || random()<.054});
  }
  // Place the brightest stars along the back, head and leading edge of the flipper.
  if(index===0) {
    const ridge=[
      [63,236],[151,301],[103,378],[229,310],[314,284],[390,269],[402,217],
      [463,248],[526,167],[628,131],[688,99],[786,87],[869,61],[929,107],
      [740,181],[650,191],[574,240],[500,302],[602,291],[546,361],[464,426],
    ];
    ridge.forEach(([x,y],i)=>{points[i]={x,y,gold:true}});
  }
  if(index>=3)landmarks(index,points);
  const mask=new Uint8Array(1000*500);
  for(let i=0;i<mask.length;i++)mask[i]=field[i*4];
  return {points,mask};
}
