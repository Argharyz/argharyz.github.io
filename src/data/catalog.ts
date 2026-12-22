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
  updated:z.iso.date(), summary:text, topics:z.array(text).min(1), question:text,
  // Optional public resource identifiers for future readers. No local file paths.
  resources:z.array(z.object({kind:z.enum(['markdown','pdf']),id:z.string().regex(/^[a-z0-9-]+$/),category:text,title:text,description:text,tex:z.boolean().optional()})).optional()
}).strict();

const source = import.meta.glob('./courses/*.json',{eager:true,import:'default'});
export const courses = Object.entries(source).flatMap(([path,data])=>{
  if (!(data as {public?:boolean})?.public) return [];
  const slug=z.string().regex(/^[a-z0-9-]+$/).parse(path.split('/').pop()!.slice(0,-5));
  return [{...schema.parse(data),slug,href:'/courses/'+slug+'/'}];
}).sort((a,b)=>['Current','Planned','Archived'].indexOf(a.status)-['Current','Planned','Archived'].indexOf(b.status) || a.title.localeCompare(b.title));

export type Course = typeof courses[number];
export const disciplines=Object.entries(subjects).map(([id,name])=>({
  id,name,href:'/courses/?subject='+id,count:courses.filter(c=>c.subject===id).length
}));
export const current=courses.filter(c=>c.status==='Current');
export const recent=[...courses].sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,3);
