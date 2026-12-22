import type {PDFDocumentLoadingTask,PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const dialog=document.querySelector<HTMLDialogElement>('#preview')!;
const surface=dialog.querySelector<HTMLElement>('#surface')!;
const tools=dialog.querySelector<HTMLElement>('#tools')!;
const pages=dialog.querySelector<HTMLElement>('#pages')!;
const download=dialog.querySelector('a')!;
const [prev,next,minus,plus]=tools.querySelectorAll('button');
const [position,percent]=tools.querySelectorAll('output');
let task:PDFDocumentLoadingTask|undefined,pdf:PDFDocumentProxy|undefined,paint:RenderTask|undefined;
let picture:HTMLImageElement|undefined;
let page=1,zoom=1,session=0,frame=0;
let controller:AbortController|undefined;

function message(value:string){
  const p=document.createElement('p');
  p.setAttribute('role','status');
  p.textContent=value;
  surface.replaceChildren(p);
}
function dispose(){
  session++;frame++;
  controller?.abort();
  paint?.cancel();
  void task?.destroy();
  pdf=task=paint=picture=controller=undefined;
  surface.replaceChildren();
}
async function draw(){
  if(!dialog.open || (!pdf && !picture))return;
  const current=++frame;
  paint?.cancel();
  percent.value=Math.round(zoom*100)+'%';
  minus.disabled=zoom<=.5;plus.disabled=zoom>=4;
  const width=Math.max(1,Math.floor(surface.clientWidth*zoom));
  if(picture){picture.style.width=width+'px';return}
  if(!pdf)return;
  position.value=page+' / '+pdf.numPages;
  prev.disabled=page===1;next.disabled=page===pdf.numPages;
  try{
    const sheet=await pdf.getPage(page);
    if(current!==frame)return;
    const base=sheet.getViewport({scale:1});
    const height=width*base.height/base.width;
    const density=Math.min(devicePixelRatio||1,Math.sqrt(14000000/(width*height)));
    const viewport=sheet.getViewport({scale:width*density/base.width});
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width);
    canvas.height=Math.ceil(viewport.height);
    canvas.style.width=width+'px';
    paint=sheet.render({canvas,viewport});
    await paint.promise;
    if(current===frame)surface.replaceChildren(canvas);
  }catch{if(current===frame)message('无法显示此页，请下载原件。')}
}
async function show(button:HTMLButtonElement){
  dispose();
  const current=session;
  const link=button.parentElement!.querySelector('a')!;
  const kind=button.dataset.kind;
  dialog.querySelector('strong')!.textContent=link.download;
  download.href=link.href;download.download=link.download;
  zoom=page=1;
  tools.hidden=true;
  pages.hidden=kind!=='pdf';
  message('正在打开…');
  dialog.showModal();
  try{
    if(kind==='text'||kind==='markdown'){
      controller=new AbortController();
      const response=await fetch(link.href,{signal:controller.signal});
      if(!response.ok)throw Error();
      const pre=document.createElement('pre');
      pre.textContent=await response.text();
      if(kind==='markdown'){
        const {renderNote}=await import('./renderNote');
        if(session===current)surface.replaceChildren(renderNote(pre.textContent));
      }else if(session===current)surface.replaceChildren(pre);
      return;
    }
    if(kind==='image'){
      const image=new Image();
      image.alt=link.download;
      image.src=link.href;
      await image.decode();
      if(session!==current)return;
      picture=image;surface.replaceChildren(image);
    }else{
      const engine=await import('pdfjs-dist');
      if(session!==current)return;
      engine.GlobalWorkerOptions.workerSrc=worker;
      task=engine.getDocument({
        url:link.href,
        cMapUrl:new URL('/cmaps/',location.origin).href,
        cMapPacked:true,
      });
      const loaded=await task.promise;
      if(session!==current)return;
      pdf=loaded;
    }
    tools.hidden=false;
    void draw();
  }catch{if(session===current)message('无法在线预览，请下载原件。')}
}
prev.onclick=()=>{page--;surface.scrollTop=0;void draw()};
next.onclick=()=>{page++;surface.scrollTop=0;void draw()};
minus.onclick=()=>{zoom-=.25;void draw()};
plus.onclick=()=>{zoom+=.25;void draw()};
dialog.querySelector('button')!.onclick=()=>dialog.close();
dialog.onclose=dispose;
let lastWidth=0;
new ResizeObserver(()=>{
  if(lastWidth!==surface.clientWidth){
    lastWidth=surface.clientWidth;
    void draw();
  }
}).observe(surface);
for(const button of document.querySelectorAll<HTMLButtonElement>('.file-list button[data-kind]')){
  button.onclick=()=>void show(button);
}
