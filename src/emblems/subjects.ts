import {draw,phase,round,seq,tau,trail,xy,type Track} from './geometry';

export const traces=seq(6).map(i=>{
  const side=i<3?-1:1, y=i%3-1;
  const terminals:[number,number][]=[[side*(y?44:56),y*33],[side*36,y*12],[side*20,y*12]];
  return trail(side<0?terminals:terminals.reverse());
});
function charge(t:number,i:number){
  const delay=i<3?.06*(i%3):.48+.05*(i%3);
  return traces[i](phase(t,delay,delay+.41));
}

// One projected double helix. Each base pair joins samples of both
// backbones at the same height and phase.
function strandX(i:number,t:number){
  return 20*Math.sin(tau*(1.5*i/60-.11+.43*phase(t)));
}
function strand(i:number,t:number){
  return seq(61).map(j=>(j?'L':'M')+xy((i?-1:1)*strandX(j,t),1.7*j-51)).join('');
}

function voyage(t:number){
  const u=phase(t,.04,.89);
  // First part of the quadratic arc (-29,12) → (-8,-35) → (29,-8).
  const x=-29+42*u+16*u*u,y=12-94*u+74*u*u;
  return {d:'M-29 12Q'+xy(-29+21*u,12-47*u)+' '+xy(x,y),cx:round(x),cy:round(y)};
}

export const subjects:Record<string,Track>={
  compass:t=>({transform:'rotate('+round(360*phase(t,0,.83))+')'}),
  circumscribe:t=>draw(phase(t,0,.83)),
  chord:(t,i)=>draw(phase(t,[.33,.52,.83][i],[.53,.83,1][i])),
  signal:(t,i)=>({d:charge(t,i).d}),
  pulse:(t,i)=>{
    const {cx,cy}=charge(t,i);
    return {cx,cy,opacity:round(i<3?1-phase(t,.44,.53):phase(t,.44,.53))};
  },
  logic:t=>({opacity:round(.14+.86*phase(t,.35,.55))}),
  kindle:t=>{
    const u=phase(t,0,.68),bend=5*Math.sin(Math.PI*u);
    return {d:'M-36-8 C-51-16 '+xy(-36+bend,-24-8*u)+' '+xy(-38+bend,-34-14*u)+
      ' C'+xy(-31+bend,-25-12*u)+' -18-18-36-8Z'};
  },
  insight:(t,i)=>draw(phase(t,.22+i*.075,.61+i*.075)),
  strand:(t,i)=>({d:strand(i,t)}),
  pair:(t,i)=>{
    const x=strandX(3*i,t);
    return {d:'M'+xy(-x,5.1*i-51)+'H'+round(x)};
  },
  nucleotide:(t,i)=>({cx:round(strandX(3*i,t)),cy:round(5.1*i-51)}),
  voyage:t=>({d:voyage(t).d}),
  navigator:t=>{
    const {cx,cy}=voyage(t);
    return {cx,cy};
  },
  landfall:t=>({opacity:round(.23+.77*phase(t,.7,1)),transform:'translate(29 -8) scale('+round(5+5*phase(t,.73,1))+')'}),
};
