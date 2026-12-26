export const limit=100*1024*1024;
export const directLimit=20*1024*1024;
export const partSize=4*1024*1024;

export function paths(row){
  if(!/^\/uploads\/[0-9a-f-]{36}\.[a-z]+$/.test(row.raw))return [];
  if(!row.parts)return ['static'+row.raw];
  return row.parts.map((_,i)=>'archive-parts/'+row.raw.slice(9)+'/'+i+'.part');
}
export const courses=['calculus','linear-algebra','college-english','problem-solving','republic','suns','regional-ecology'];
export const purposes=['笔记','习题','讲义','教材','试卷','参考答案','其他'];
export const formats=['pdf','png','jpg','jpeg','webp','gif','md','mdx','tex','txt','docx','pptx','zip'];
export function requireInput(ok,message='资料格式不正确',status=400){
  if(!ok)throw Object.assign(new Error(message),{status});
}
const extension=name=>name.split('.').pop().toLowerCase();
export function validateFile(file,bytes){
  const ext=extension(file.name);
  requireInput(formats.includes(ext),'不支持此文件格式');
  const header=String.fromCharCode(...bytes.subarray(0,12));
  const signatures={pdf:'%PDF-',jpg:'\xff\xd8\xff',jpeg:'\xff\xd8\xff',gif:'GIF8',png:'\x89PNG\r\n\x1a\n',docx:'PK\x03\x04',pptx:'PK\x03\x04',zip:'PK',webp:'RIFF'};
  if(signatures[ext]){
    requireInput(header.startsWith(signatures[ext])&&(ext!=='webp'||header.endsWith('WEBP')),'文件头与扩展名不符');
  }else{
    try{new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{requireInput(false,'文本须为 UTF-8')}
    requireInput(!bytes.includes(0));
  }
}
export async function change(records,form,staged){
  const get=k=>String(form.get(k)??'').trim();
  const course=get('course'),id=get('id'),op=get('action');
  requireInput(courses.includes(course)&&['create','update','delete'].includes(op));
  const list=structuredClone(records);
  const old=list.find(r=>r.id===id&&r.course===course&&!r.deleted);
  requireInput(op==='create'?!id:!!old,'找不到资料',404);
  const additions=[],deletions=[];
  const remove=()=>deletions.push(...paths(old));
  if(op==='delete'){
    requireInput(get('confirm')===old.name,'请输入完整显示名称确认删除');
    remove();
    old.deleted=true;
  }else{
    requireInput(get('public')==='yes','请确认资料会公开');
    const name=get('name'),date=get('date'),description=get('description'),purpose=get('purpose');
    const tags=[...new Set(get('tags').split(/[,，]/).map(t=>t.trim()).filter(Boolean))];
    const valid=s=>s.length>0&&s.length<=160&&!/[\\/\x00-\x1f]/.test(s);
    requireInput(valid(name)&&purposes.includes(purpose)&&description.length<=2000);
    requireInput(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'日期无效');
    requireInput(tags.length<=24&&tags.every(t=>t.length<=40),'标签过多或过长');
    const row=old||{id:crypto.randomUUID(),course,base:''};
    const file=form.get('file');
    if(staged){
      requireInput(valid(staged.original)&&staged.original.includes('.'));
      if(old)remove();
      row.original=staged.original;
      row.raw='/uploads/'+crypto.randomUUID()+'.'+extension(row.original);
      row.uploaded=new Date().toISOString();
      row.bytes=staged.bytes;
      row.parts=staged.parts;
      paths(row).forEach((path,i)=>additions.push({path,sha:row.parts[i]}));
    }else if(file instanceof File && file.name){
      requireInput(file.size<=directLimit,'请刷新后使用分片上传，单文件最大 100 MiB',413);
      requireInput(file.size>0,'不能上传空文件');
      requireInput(valid(file.name)&&file.name.includes('.'),'文件名无效');
      const bytes=new Uint8Array(await file.arrayBuffer());
      validateFile(file,bytes);
      if(old)remove();
      delete row.parts;
      row.original=file.name;
      row.raw='/uploads/'+crypto.randomUUID()+'.'+extension(file.name);
      row.uploaded=new Date().toISOString();
      row.bytes=bytes.length;
      additions.push({path:'static'+row.raw,bytes});
    }
    requireInput(row.raw&&name.toLowerCase().endsWith('.'+extension(row.raw)),'请选择文件并保留扩展名');
    Object.assign(row,{modified:new Date().toISOString(),name,description,tags,purpose,date});
    if(!old)list.push(row);
  }
  additions.push({path:'src/data/materials.json',bytes:new TextEncoder().encode(JSON.stringify(list,null,2)+'\n')});
  return {additions,deletions,list};
}
