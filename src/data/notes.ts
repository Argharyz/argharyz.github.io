import {getCollection} from 'astro:content';
import {courses} from './catalog';

export async function notesFor(slug?:string){
  return (await getCollection('notes')).map(entry=>{
    const [id,name]=entry.id.split('/');
    const course=courses.find(c=>c.slug===id);
    if(!course || !/^[a-z0-9-]+$/.test(name))
      throw Error('Check course and filename for '+entry.id);
    const source=entry.filePath!;
    const filename=entry.data.filename || source.split('/').pop()!;
    return {course,entry,name,source,filename,raw:'/originals/'+id+'/'+name+'.'+source.split('.').pop(),href:course.href+name+'/'};
  }).filter(n=>!slug || n.course.slug===slug)
    .sort((a,b)=>b.entry.data.updated.localeCompare(a.entry.data.updated) || a.name.localeCompare(b.name));
}
