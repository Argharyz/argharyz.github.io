import {readFile} from 'node:fs/promises';
import {notesFor} from '../../../data/notes';
import type {APIRoute} from 'astro';

export async function getStaticPaths(){
  return (await notesFor()).map(n=>({
    params:{slug:n.course.slug,name:n.raw.split('/').pop()!},props:{source:n.source}
  }));
}
export const GET:APIRoute=async ({props})=>new Response(new Uint8Array(await readFile(props.source)));
