import {draw,phase,round,xy,type Point,type Track} from './geometry';

export const fixed=-16;
export const curve=(x:number)=>13-.022*x*x;
const moving=(t:number)=>35+(fixed-35)*phase(t,.02,.96);

// For y = 13 - k x² the divided difference is -k(a+b). This also
// gives f'(a) when b reaches a, without dividing by zero. Solve the
// line-circle intersection to keep its two ends on the same radius.
function secant(t:number){
  const b=moving(t),m=-.022*(fixed+b),c=13+.022*fixed*b;
  const den=1+m*m,delta=Math.sqrt(56*56*den-c*c);
  const x=(-m*c-delta)/den,y=(-m*c+delta)/den;
  return 'M'+xy(x,m*x+c)+'L'+xy(y,m*y+c);
}

// Both dashes follow the same normalized path; reserve the last 400 ms for the star.
const arrival=.83;
const progress=(t:number)=>phase(t,0,arrival);

// The quill follows the exact de Casteljau endpoint of the last stroke.
const letters:Point[][]=[
  [[-36,20],[-29,20],[-23,9]], [[-23,9],[-17,-2],[-24,4]],
  [[-24,4],[-36,17],[-28,20]], [[-28,20],[-24,22],[-16,12]],
  [[-16,12],[-24,25],[-13,19]], [[-13,19],[0,9],[-9,12]],
  [[-9,12],[-18,24],[-4,20]], [[-4,20],[4,18],[10,10]]
];
function flourish(t:number){
  const progress=phase(t)*letters.length;
  let x=-36,y=20,d='M-36 20';
  for(let i=0;i<letters.length;i++){
    const u=Math.max(0,Math.min(1,progress-i)),v=1-u;
    const [[a,b],[c,e],[f,g]]=letters[i];
    const cx=v*a+u*c,cy=v*b+u*e;
    x=v*cx+u*(v*c+u*f);
    y=v*cy+u*(v*e+u*g);
    d+='Q'+xy(cx,cy)+' '+xy(x,y);
    if(u<1)break;
  }
  return {d,x,y};
}

export const studies:Record<string,Track>={
  secant:t=>({d:secant(t)}),
  approach:t=>({cx:round(moving(t)),cy:round(curve(moving(t)))}),
  increment:t=>{
    const x=moving(t);
    return {d:'M'+xy(fixed,curve(fixed))+'H'+round(x)+'V'+round(curve(x)),opacity:round(1-phase(t,.72,.97))};
  },
  projection:t=>({d:'M'+xy(moving(t),curve(moving(t)))+'V27'}),
  solution:t=>draw(progress(t)),
  seeker:t=>({'stroke-dashoffset':-round(progress(t)),opacity:round(1-phase(t,arrival,.89))}),
  solved:t=>{
    const flash=phase(t,arrival,.9)-phase(t,.9,1);
    return {transform:'scale('+round(3.55+1.25*flash)+')',opacity:round(.82+.18*flash)};
  },
  pen:t=>{
    const {x,y}=flourish(t);
    return {transform:'translate('+xy(x,y)+')'};
  },
  calligraphy:t=>({d:flourish(t).d}),
  stream:t=>draw(phase(t,0,.63)),
  bank:(t,i)=>draw(phase(t,.18+i*.1,.56+i*.1)),
  grove:(t,i)=>{
    const u=phase(t,.28+i*.09,.63+i*.09);
    return {transform:'scale('+xy(.78+.22*u,.52+.48*u)+')'};
  },
  village:(t,i)=>draw(phase(t,.48+.13*i,.84+.13*i)),
};
