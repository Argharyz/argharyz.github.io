import {getCollection} from 'astro:content';
import {courses} from './catalog';

export async function notesFor(slug?:string){
  return (await getCollection('notes')).map(entry=>{
    const [id,name]=entry.id.split('/');
    const course=courses.find(c=>c.slug===id);
    if(!course || !course.topics[entry.data.chapter-1] || !/^[a-z0-9-]+$/.test(name))
      throw Error('Check course, chapter and filename for '+entry.id);
    return {course,entry,name,href:course.href+name+'/'};
  }).filter(n=>!slug || n.course.slug===slug)
    .sort((a,b)=>a.entry.data.chapter-b.entry.data.chapter || a.entry.data.order-b.entry.data.order || a.name.localeCompare(b.name));
}
