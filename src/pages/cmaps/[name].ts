import {readdir,readFile} from 'node:fs/promises';
import type {APIRoute} from 'astro';

const folder=new URL('.',import.meta.resolve('pdfjs-dist/cmaps/LICENSE'));
export async function getStaticPaths(){
  return (await readdir(folder))
    .filter(file=>file==='LICENSE'||/^[\w-]+\.bcmap$/.test(file))
    .map(file=>({params:{name:file==='LICENSE'?'LICENSE.txt':file},props:{file}}));
}
export const GET:APIRoute=async({props})=>{
  const bytes=await readFile(new URL(props.file,folder));
  return new Response(new Uint8Array(bytes),{headers:{
    'Content-Type':props.file==='LICENSE'?'text/plain':'application/octet-stream'
  }});
};
