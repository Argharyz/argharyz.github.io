// Render only the region occupied by the figure. Coordinates stay fractional
// until the final coverage calculation, even at non-integer browser zoom.
export function particleLayer(canvas:HTMLCanvasElement, scale:number, cx:number, cy:number,
  sx:number, sy:number, portrait:boolean, colors:string[]) {
  const palette=colors.map(hex=>{
    const rgb=parseInt(hex.slice(1),16);
    return ((rgb&255)<<16) | (rgb&0xff00) | (rgb>>>16);
  });
  // Include the drifting fringe. The wider region is used during shape changes.
  const halfX=portrait ? 612 : 562;
  const halfY=portrait ? 452 : 306;
  const left=Math.max(0,Math.floor((cx-halfX*scale-30)*sx));
  const top=Math.max(0,Math.floor((cy-halfY*scale-30)*sy));
  const width=Math.min(canvas.width-left,Math.ceil((halfX*scale+30)*2*sx)+2);
  const height=Math.min(canvas.height-top,Math.ceil((halfY*scale+30)*2*sy)+2);
  const ctx=canvas.getContext('2d')!;
  const image=new ImageData(width,height);
  const pixels=new Uint32Array(image.data.buffer);
  const ox=cx*sx-left-.5, oy=cy*sy-top-.5;
  let x1=0,y1=0,x2=width,y2=height;
  return {
    begin(minX:number,minY:number,maxX:number,maxY:number) {
      x1=Math.max(0,Math.floor(minX*sx+ox));
      y1=Math.max(0,Math.floor(minY*sy+oy));
      x2=Math.min(width,Math.ceil(maxX*sx+ox));
      y2=Math.min(height,Math.ceil(maxY*sy+oy));
      if(x2<=x1||y2<=y1)return false;
      if(x1===0 && x2===width) pixels.fill(0,y1*width,y2*width);
      else for(let y=y1;y<y2;y++) pixels.fill(0,y*width+x1,y*width+x2);
      return true;
    },
    paint() { ctx.putImageData(image,left,top,x1,y1,x2-x1,y2-y1) },
    dot(x:number,y:number,r:number,color:number,opacity=1) {
      if(opacity<=0)return;
      const u=x*sx+ox, v=y*sy+oy;
      const radius=r*sx, edge=radius+.5;
      const minX=Math.max(x1,Math.ceil(u-edge)), maxX=Math.min(x2-1,Math.floor(u+edge));
      const minY=Math.max(y1,Math.ceil(v-edge)), maxY=Math.min(y2-1,Math.floor(v+edge));
      const inner=Math.max(0,radius-.5)**2;
      const outer=edge*edge;
      const rgb=palette[color];
      for(let row=minY;row<=maxY;row++){
        const yy=(row-v)*(row-v);
        const start=row*width;
        for(let col=minX;col<=maxX;col++) {
          const dd=yy+(col-u)*(col-u);
          if(dd>=outer) continue;
          // The only feathering is a single physical pixel at the boundary.
          const alpha=Math.round(255*opacity*(dd<=inner?1:edge-Math.sqrt(dd)));
          const index=start+col;
          if((pixels[index]>>>24)<=alpha) pixels[index]=(alpha<<24)|rgb;
        }
      }
    },
  };
}
