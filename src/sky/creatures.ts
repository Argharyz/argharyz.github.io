import type {Point} from './figures';

type Fill=(d:string,density?:number)=>void;
type Line=(d:string,width:number,ink?:string)=>void;
const gold='#ffff00', shade='#190000';

// Only a sampling field. Bright ribs and low-density bands separate the
// fingers of the membrane where the two wings overlap the torso.
export function dragonField(fill:Fill,line:Line){
  const far='M504 274Q577 129 665 57L696 21 693 44Q801 35 919 108Q799 68 759 116Q713 85 678 149Q644 123 598 245Z';
  fill(far,112);
  line(far,6);
  line('M688 48Q746 62 759 116M688 48Q707 96 678 149M688 48Q639 114 592 232',8,shade);
  line('M688 48Q746 62 759 116M688 48Q707 96 678 149M521 245Q578 137 686 44Q797 36 907 104',4,gold);

  // Recurved tail, spear-shaped fin and the two distant legs.
  const tail='M507 261C363 238 324 371 224 371C123 371 178 251 80 279L98 295 24 317 60 253 66 271C178 217 147 346 226 341C303 334 352 199 516 242Z';
  fill(tail,202);
  line(tail,4);
  line('M30 312 77 278C165 242 142 362 224 360S365 229 500 250',4,gold);
  fill('M471 294Q409 313 432 364L399 407 345 420 368 426 356 439 381 429 398 435 446 395 482 351 515 318Z M625 289 668 368 709 379 724 401 719 371 696 351 695 317 679 280Z',108);

  // Spines become progressively larger along the nape.
  const body='M337 302Q415 214 521 224C631 246 651 227 715 196Q760 171 808 189L815 228C732 218 731 297 646 332Q601 357 511 318Q424 268 337 302Z';
  fill(body,228);
  fill('M623 237 635 194 657 219 679 172 696 204 714 156 734 190 743 158 760 183 793 182 698 249Z',213);
  line('M374 284Q457 244 536 284C654 337 708 184 799 206',10,shade);
  line('M412 260Q462 246 539 271C646 316 701 173 799 202',4,gold);
  fill('M516 300Q611 355 688 263Q747 191 801 212L815 227C731 224 735 295 646 332Q600 354 516 300Z',56);
  line('M522 302Q614 363 696 263Q742 207 799 217M539 320Q621 375 714 258Q747 217 800 225',5,gold);
  for(let i=0;i<8;i++){
    const x=599+i*19,y=321-104*(1-Math.cos(i*.39))*.5;
    line('M'+x+' '+y+'l11 12',3);
  }
  // Swept horns, brow, beak and parted lower jaw. Leave sky around the eye.
  fill('M839 186Q809 159 787 103Q781 147 800 177L727 134 786 206 812 235 844 250 872 281 929 270 943 254 890 258 865 219 938 229 966 211 953 190 896 184 869 154 840 167 821 119Z',243);
  line('M739 144 823 197 865 177 887 195 949 196M787 114 818 180',7,gold);
  line('M884 221 894 236 900 223M922 225 928 236 934 225',4);
  fill('M829 189 871 188 887 207 852 212Z M923 202 946 204 933 214Z',0);
  line('M846 196 867 201',7,gold);

  // Foreshortened haunch, reaching foreclaw and hooked talons.
  fill('M471 264Q394 278 477 347L422 387 386 383 342 406 382 397 365 414 398 399 413 410 478 382 519 356Q536 302 498 281Z',212);
  line('M466 275Q415 298 495 347L423 397 386 390',4,gold);
  fill('M569 300Q565 374 628 399L692 410 704 436 702 414 729 432 716 403 749 415 726 387 652 379 631 309Z',222);
  line('M585 316Q582 371 642 390L707 400',5,gold);

  const wing='M603 257Q528 163 502 75L511 18 481 46Q263 52 91 183Q212 91 228 219Q329 102 358 213Q417 143 466 219Q507 185 563 274Z';
  fill(wing,164);
  line(wing,7);
  const ribs='M486 53Q314 103 228 219M486 53Q379 125 358 213M486 53Q435 112 466 219M486 53Q473 163 566 262';
  line(ribs,22,shade);
  line(ribs,6,gold);
  line('M107 173Q274 55 486 55Q513 162 593 250',11);
  line('M109 174Q275 54 486 54Q512 157 590 248',5,gold);

}

export function pigField(fill:Fill,line:Line,part:(id:number)=>void){
  part(32);
  const coil='M737 178C835 103 828 32 786 58C739 88 838 144 861 68';
  line(coil,17);
  line(coil,5,gold);
  part(0);
  // Far feet are lighter and a little shorter than the front pair.
  fill('M269 298L276 405C276 446 339 446 340 405L351 328Z M542 306L556 388C558 425 616 423 620 385L632 297Z',136);
  const body='M276 198C318 47 604 21 715 119C801 192 761 283 737 328L729 402C725 447 659 444 653 405L645 351Q567 372 490 374L480 426C472 473 404 470 402 427L398 361Q269 328 276 198Z';
  fill(body,160);
  line(body,7);
  line('M325 155C435 41 655 50 727 154M654 351Q713 326 727 281M497 360Q566 368 637 344',6,gold);
  fill('M539 102Q665 96 712 193Q665 141 539 102Z',44);
  line('M422 421Q440 431 460 419M669 402Q694 415 720 399M285 401Q308 414 334 399M567 388Q590 400 612 388',6,gold);

  // Cheeks, folded ears, eyes drawn with negative space and an oval snout.
  part(96);
  const head='M205 223C227 141 311 99 414 116C514 127 589 209 559 297C533 371 426 390 316 367C213 343 181 287 205 223Z';
  line(head,29,'#080000');
  fill(head,65);
  line(head,8);
  line('M201 255Q210 146 349 117M365 376Q539 381 559 281',5,gold);
  part(160);
  const ears='M326 128C305 71 249 102 221 168C204 209 286 200 307 151 M455 132C476 74 568 119 575 183C581 232 491 207 464 151';
  line(ears,29,shade);
  fill(ears,204);
  line(ears,8,gold);
  line('M251 172Q266 132 303 121M481 132Q495 176 552 186',9,shade);
  const smile='M252 236C256 197 305 195 311 232M418 234C428 192 480 204 481 243';
  line(smile,47,'#020000');
  part(240);
  line(smile,16);
  part(96);
  const snout='M278 288C285 244 417 240 427 294C439 359 266 355 278 288Z';
  line(snout,27,'#080000');
  fill(snout,4);
  line(snout,11,gold);
  fill('M317 293a12 19-8 1 0 24 2a12 19-8 1 0-24-2M368 295a12 19 8 1 0 24 2a12 19 8 1 0-24-2',255);
  line('M233 266l-7 12M248 266l-7 13M263 267l-7 12M453 271l-7 13M469 272l-7 14M485 273l-7 12',8,gold);
}

// Same constellation budget as the swan. Keep large glints off the face.
const dragonStars=[
  [110,174],[259,109],[368,77],[436,64],[488,56],[512,128],[557,202],[318,147],[390,153],[228,216],
  [358,208],[458,193],[685,49],[790,59],[891,96],[660,185],[851,199],[769,207],[641,283],[579,295],
  [620,377],[466,315],[402,262],[223,360],[78,279]
];
const pigStars=[
  [238,171],[312,113],[391,103],[479,79],[555,76],[628,84],[693,108],[728,157],[802,96],[753,211],
  [714,276],[674,326],[609,341],[566,303],[632,182],[530,179],[552,244],[507,336],[470,373],[442,429],
  [311,405],[269,340],[214,299],[213,217],[590,393]
];
const pigParts=[160,160,0,0,0,0,0,0,32,0,0,0,0,96,0,160,96,96,96,0,0,0,96,96,0];
export function landmarks(index:number,points:Point[]){
  (index===3?dragonStars:pigStars).forEach(([x,y],i)=>{
    const part=index===4?pigParts[i]:0;
    points[i]={x,y,gold:true,part};
  });
}
