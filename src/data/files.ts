import records from './materials.json';
import {stat} from 'node:fs/promises';
import type {Course} from './catalog';
import {notesFor} from './notes';

export const categories=['全部','笔记','习题','其他资料'];
function preview(ext:string){
  if(ext==='md'||ext==='mdx')return 'markdown';
  if(ext==='pdf')return 'pdf';
  if(['png','jpg','jpeg','webp','gif','svg','avif'].includes(ext))return 'image';
  if(['tex','txt','csv','json','py','js','ts','c','cpp','css','xml','log'].includes(ext))return 'text';
  return '';
}
function size(bytes:number){
  if(bytes<1024)return bytes+' B';
  return bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB';
}
export async function listFiles(course:Course){
  const notes=(await notesFor()).map(n=>({
    name:n.filename,category:n.entry.data.category,updated:n.entry.data.updated,raw:n.raw,
    source:n.source,view:n.href,kind:'note'
  }));
  const assets=(course.files||[]).map(f=>({
    name:f.name||f.path.split('/').pop()!,category:f.category,updated:f.updated,
    raw:'/'+f.path.split('/').map(encodeURIComponent).join('/'),source:'static/'+f.path,
    view:'',kind:preview(f.path.split('.').pop()!.toLowerCase())
  }));
  type RecordRow={parts?:string[];bytes?:number;id:string;course:string;original:string;raw:string;name:string;purpose:string;tags:string[];description:string;date:string;uploaded:string;deleted?:boolean;base?:string};
  const entries:RecordRow[]=records;
  const indexed=entries.filter(r=>r.course===course.slug);
  const defaults=[...notes.filter(n=>n.view.startsWith(course.href)),...assets].filter(f=>!entries.some(r=>r.base===f.raw)).map(f=>({
    ...f,original:f.source.split('/').pop()!,description:'',purpose:f.category,tags:[] as string[],uploaded:f.updated,date:f.updated
  }));
  const listed=indexed.filter(r=>!r.deleted).map(r=>{
    const match=notes.find(n=>n.raw===r.raw);
    const source=match?.source||'static'+decodeURIComponent(r.raw);
    const category=['笔记','习题'].includes(r.purpose)?r.purpose:'其他资料';
    return {...r,category,source,view:match?.view||'',kind:match?.kind||preview(source.split('.').pop()!.toLowerCase())};
  });
  return Promise.all([...defaults,...listed].map(async f=>{
    const type=f.source.split('.').pop()!.toUpperCase();
    if(!f.name.toUpperCase().endsWith('.'+type))throw Error('Invalid download name '+f.name);
    const bytes='parts' in f&&f.parts&&f.bytes?f.bytes:(await stat(f.source)).size;
    return {...f,type,bytes,size:size(bytes)};
  }));
}
