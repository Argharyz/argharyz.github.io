import {zipSync} from 'fflate';
import {courses,purposes,requireInput} from './core.mjs';

export async function batch(db,form){
  const get=k=>String(form.get(k)||'').trim();
  const ids=[...new Set(form.getAll('ids'))],op=get('batch');
  requireInput(['zip','edit','move','delete'].includes(op));
  requireInput(ids.length&&ids.length<=(op==='zip'?20:100),'每次最多处理 100 份，ZIP 最多 20 份');
  if(op==='delete')requireInput(get('confirm')==='删除 '+ids.length,'请再次确认数量');
  if(op==='move')requireInput(courses.includes(get('target')));
  const purpose=get('purpose'),date=get('date'),tags=[...new Set(get('tags').split(/[,，]/).map(x=>x.trim()).filter(Boolean))];
  if(op==='edit'){
    requireInput(purpose||date||get('tags')||get('clearTags'),'请选择修改内容');
    requireInput(!purpose||purposes.includes(purpose));
    requireInput(!date||(Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date));
    requireInput(tags.length<=24&&tags.every(t=>t.length<=40));
  }
  const list=structuredClone(db.list),results=[],deletions=[],files=Object.create(null);
  let bytes=0;
  for(const id of ids){
    const r=list.find(x=>x.id===id&&!x.deleted);
    const result={id,name:r?.name||String(id),ok:false};
    results.push(result);
    if(!r||!courses.includes(r.course)){result.error='资料不存在';continue}
    if(op==='zip'){
      if(!Number.isSafeInteger(r.bytes)||r.bytes<1||bytes+r.bytes>8*1024*1024){result.error='超出 8 MiB 限制或大小未知';continue}
      if(!/^\/(originals\/[a-z-]+|materials|figures|uploads)\/[\w-]+\.\w+$/.test(r.raw)){result.error='路径不支持';continue}
      try{
        const path=r.raw.startsWith('/originals/')?r.raw.replace('/originals/','src/notes/'):'static'+r.raw;
        const content=await db.read(path,db.head,true);
        if(content.length!==r.bytes)throw Error();
        bytes+=content.length;
        files[r.course+'/'+results.length+'-'+r.name.replace(/[\\/:*?"<>|]/g,'_')]=content;
      }catch{result.error='读取失败或大小不一致';continue}
    }else{
      if(op==='move'){
        const target=get('target');
        if(list.some(x=>!x.deleted&&x.course===target&&x.name.normalize().toLowerCase()===r.name.normalize().toLowerCase())){
          result.error='已在目标课程或存在同名资料';continue;
        }
        r.course=target;
      }
      if(op==='edit'){
        if(purpose)r.purpose=purpose;
        if(date)r.date=date;
        if(tags.length||get('clearTags'))r.tags=tags;
      }
      if(op==='delete'){
        if(/^\/uploads\/[0-9a-f-]{36}\.\w+$/.test(r.raw))deletions.push('static'+r.raw);
        r.deleted=true;
      }
      r.modified=new Date().toISOString();
    }
    result.ok=true;
  }
  if(!results.some(r=>r.ok))return Response.json({results});
  if(op==='zip'){
    const failed=results.filter(r=>!r.ok).map(r=>ids.indexOf(r.id));
    return new Response(zipSync(files,{level:0}),{headers:{'Content-Type':'application/zip','Cache-Control':'no-store','X-Failed':failed.join(',')}});
  }
  const additions=[{path:'src/data/materials.json',bytes:new TextEncoder().encode(JSON.stringify(list,null,2)+'\n')}];
  const sha=await db.commit({additions,deletions,list});
  return Response.json({results,sha});
}
