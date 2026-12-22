// A bounded pointer field in CSS pixels. Pointer events only replace the
// latest sample. The renderer consumes at most one sample per frame.
export type Displacement = { dx:number; dy:number; vx:number; vy:number };

export class LocalFlow {
  private x = 0;
  private y = 0;
  private previousX = 0;
  private previousY = 0;
  private dragX = 0;
  private dragY = 0;
  private inside = false;
  private sampled = false;
  private pressure = 0;
  private radius = 1;
  private strength = 0;
  private xx = 1;
  private xv = 0;
  private vx = 0;
  private vv = 1;
  private intensity = 0;
  private remaining = 0;
  get active() { return this.remaining>0 }

  point(x:number, y:number, press=false) {
    if(x!==this.x || y!==this.y || press || !this.inside) this.remaining=.75;
    this.x=x;
    this.y=y;
    this.inside=true;
    if (press) this.pressure=1;
  }

  leave() {
    if(this.inside)this.remaining=.75;
    this.inside=false;
    this.sampled=false;
  }

  reset() {
    this.leave();
    this.remaining=0;
    this.pressure=this.dragX=this.dragY=this.intensity=0;
  }

  advance(dt:number, scale:number) {
    this.remaining=Math.max(0,this.remaining-dt);
    // A decaying touch impulse survives a short tap, confined to the same radius.
    this.radius=Math.min(135,Math.max(58,96*scale));
    this.strength=(this.inside ? 1 : 0)+this.pressure*.8;
    this.pressure*=Math.exp(-dt*7);
    if (this.pressure<.002) this.pressure=0;
    let dx=0,dy=0;
    if(this.inside && this.sampled) {
      dx=this.x-this.previousX;
      dy=this.y-this.previousY;
    }
    this.previousX=this.x;
    this.previousY=this.y;
    this.sampled=this.inside;
    const velocityScale=1/Math.max(1,dt*800,Math.sqrt(dx*dx+dy*dy));
    const follow=1-Math.exp(-dt*15);
    this.dragX+=(dx*velocityScale-this.dragX)*follow;
    this.dragY+=(dy*velocityScale-this.dragY)*follow;
    if(Math.abs(this.dragX)+Math.abs(this.dragY)<.0001) this.dragX=this.dragY=0;
    this.intensity+=(Math.min(1,this.strength)-this.intensity)*follow;

    // Exact damped spring step for a constant target over dt. With decay
    // 14/s and oscillation 11 rad/s, overshoot is less than 2%.
    const decay=Math.exp(-14*dt);
    const s=decay*Math.sin(11*dt)/11;
    const c=decay*Math.cos(11*dt);
    this.xx=c+14*s;
    this.xv=s;
    this.vx=-317*s;
    this.vv=c-14*s;
  }

  displace(p:Displacement,x:number,y:number) {
    let tx=0,ty=0;
    if(this.strength>0) {
      const u=x-this.x,v=y-this.y;
      const falloff=1-(u*u+v*v)/(this.radius*this.radius);
      if(falloff>0) {
        // Force vanishes at the perimeter and has no singularity at the pointer.
        const weight=falloff*falloff*falloff;
        const push=weight*this.strength;
        tx=(u*.39-v*.11)*push+weight*this.radius*.088*this.dragX;
        ty=(v*.39+u*.11)*push+weight*this.radius*.088*this.dragY;
      }
    }
    if(tx===0 && ty===0 && p.dx===0 && p.dy===0 && p.vx===0 && p.vy===0) return;
    const ex=p.dx-tx,ey=p.dy-ty;
    p.dx=tx+this.xx*ex+this.xv*p.vx;
    p.dy=ty+this.xx*ey+this.xv*p.vy;
    p.vx=this.vx*ex+this.vv*p.vx;
    p.vy=this.vx*ey+this.vv*p.vy;
    if(Math.abs(p.dx-tx)+Math.abs(p.dy-ty)<.003 && Math.abs(p.vx)+Math.abs(p.vy)<.04) {
      p.dx=tx;p.dy=ty;p.vx=p.vy=0;
    }
  }

  marker(ctx:CanvasRenderingContext2D, gold:string) {
    if(this.intensity<.01) return;
    ctx.strokeStyle=gold;
    ctx.globalAlpha=.58*this.intensity;
    ctx.lineWidth=.85;
    ctx.beginPath();
    ctx.arc(this.x,this.y,13+this.pressure*3,0,2*Math.PI);
    ctx.stroke();
    ctx.globalAlpha=1;
  }
}
