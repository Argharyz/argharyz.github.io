import { z } from 'astro/zod';

export const subjects = {
  mathematics: 'Mathematics',
  'computer-science': 'Computer Science',
  languages: 'Languages',
  philosophy: 'Philosophy',
  'natural-sciences': 'Natural Sciences',
  'general-education': 'General Education',
};
const text = z.string().trim().min(1);
const schema = z.object({
  public: z.literal(true), sample: z.boolean(), title:text, zh:text,
  subject:z.enum(Object.keys(subjects) as (keyof typeof subjects)[]),
  year:text, term:text, status:z.enum(['Current','Planned','Archived']),
  updated:z.iso.date(), summary:text, topics:z.array(text).optional(), question:text.optional(),
  files:z.array(z.object({
    path:z.string().regex(/^(materials|figures)\/[^/\\?#:]+\.[a-zA-Z0-9]+$/),
    name:text.optional(), category:z.enum(['笔记','习题','其他资料']),updated:z.iso.date()
  }).strict()).optional()
}).strict();

const source = import.meta.glob('./courses/*.json',{eager:true,import:'default'});
export const courses = Object.entries(source).flatMap(([path,data])=>{
  if (!(data as {public?:boolean})?.public) return [];
  const slug=z.string().regex(/^[a-z0-9-]+$/).parse(path.split('/').pop()!.slice(0,-5));
  return [{...schema.parse(data),slug,href:'/courses/'+slug+'/'}];
}).sort((a,b)=>['Current','Planned','Archived'].indexOf(a.status)-['Current','Planned','Archived'].indexOf(b.status) || a.title.localeCompare(b.title));

export type Course = typeof courses[number];
const introductions:Record<string,string>={
  mathematics:'Explore limits, linear maps and the arguments that connect geometry with algebra.',
  'computer-science':'Study how problems become algorithms, from an initial representation to a proof of correctness.',
  languages:'Read academic prose closely and practise building clear arguments in another language.',
  philosophy:'Follow questions of justice, knowledge and the good life through close readings of philosophical texts.',
  'natural-sciences':'Connect physical models with observations of stars, galaxies and the changing universe.',
  'general-education':'Explore questions shared by the arts, sciences and society through interdisciplinary study.'
};
export const disciplines=Object.entries(subjects).map(([id,name])=>({
  id,name,intro:introductions[id],href:'/disciplines/'+id+'/',count:courses.filter(c=>c.subject===id).length
}));
export const current=courses.filter(c=>c.status==='Current');
export const recent=[...courses].sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,3);
