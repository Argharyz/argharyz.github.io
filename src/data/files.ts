import {stat} from 'node:fs/promises';
import type {Course} from './catalog';
import {notesFor} from './notes';

export const categories=['全部','笔记','习题','其他资料'];
function preview(ext:string){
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
  const notes=(await notesFor(course.slug)).map(n=>({
    name:n.filename,category:n.entry.data.category,updated:n.entry.data.updated,raw:n.raw,
    source:n.source,view:n.href,kind:'note'
  }));
  const assets=(course.files||[]).map(f=>({
    name:f.name||f.path.split('/').pop()!,category:f.category,updated:f.updated,
    raw:'/'+f.path.split('/').map(encodeURIComponent).join('/'),source:'static/'+f.path,
    view:'',kind:preview(f.path.split('.').pop()!.toLowerCase())
  }));
  return Promise.all([...notes,...assets].map(async f=>{
    const type=f.source.split('.').pop()!.toUpperCase();
    if(!f.name.toUpperCase().endsWith('.'+type)||/[\\/]/.test(f.name))throw Error('Invalid download name '+f.name);
    return {...f,type,size:size((await stat(f.source)).size)};
  }));
}
