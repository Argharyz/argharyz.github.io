const form=document.querySelector('form:not(#logout)'),status=document.querySelector('output');
const field=k=>form.elements.namedItem(k);
const course=field('course'),item=field('id'),upload=field('file');
const body=document.querySelector('#body'),edit=document.querySelector('#edit'),remove=document.querySelector('#remove');
let data,current,busy=false;
function today(){
  const d=new Date();
  return new Date(d.getTime()-60000*d.getTimezoneOffset()).toISOString().slice(0,10);
}
function select(){
  current=data.list.find(r=>r.id===item.value&&r.course===course.value);
  upload.value='';upload.setCustomValidity('');upload.required=!current;
  field('public').checked=false;
  for(const k of ['name','description','tags','date','purpose'])
    field(k).value=current?.[k]??(k==='date'?today():k==='purpose'?'笔记':'');
  body.hidden=true;body.value='';
  edit.hidden=!current||!(/\.(mdx?|txt|tex)$/i.test(current.original));
  remove.hidden=!current;
  document.querySelector('#info').textContent=current?.original||'';
}
function refresh(){
  item.replaceChildren(new Option('＋ 新资料',''));
  for(const r of data.list.filter(r=>!r.deleted&&r.course===course.value))item.add(new Option(r.name,r.id));
  select();
}
async function request(path,options){
  const res=await fetch(path,options);
  const value=await res.json();
  if(!res.ok)throw Error(value.error||'访问失败');
  return value;
}
async function load(){
  const selected=course.value||new URLSearchParams(location.search).get('course');
  data=await request('/api');
  course.replaceChildren(...data.courses.map(s=>new Option(s,s)));
  if(data.courses.includes(selected))course.value=selected;
  field('purpose').replaceChildren(...data.purposes.map(s=>new Option(s,s)));
  refresh();form.hidden=false;
}
course.onchange=refresh;item.onchange=select;
upload.onchange=()=>{
  const file=upload.files[0];
  if(!file){select();return}
  upload.setCustomValidity(file.size>5242880?'请选择不超过 5 MiB 的文件':'');
  field('name').value=file.name;
  document.querySelector('#info').textContent=file.name+' · '+(file.type||file.name.split('.').pop())+' · '+file.size+' B · '+today();
  body.hidden=edit.hidden=true;
  field('public').checked=false;
};
edit.onclick=async()=>{
  const row=current;
  try{
    const value=await request('/api?source='+encodeURIComponent(row.id)+'&course='+course.value+'&head='+data.head);
    if(current===row&&!upload.files.length){body.value=value.text;body.hidden=false;edit.hidden=true}
  }catch(e){status.textContent=e.message;scrollTo(0,0)}
};
async function save(action,confirmation){
  if(busy)return;
  busy=true;
  const args=new FormData(form);
  args.set('head',data.head);args.set('action',action);
  if(!upload.files.length)args.delete('file');
  if(action==='delete'){args.set('confirm',confirmation);args.delete('file')}
  else if(!body.hidden)args.set('file',new File([body.value],current.original));
  status.textContent='正在提交…';scrollTo(0,0);
  try{
    const result=await request('/api',{method:'POST',body:args,headers:{'X-Archive-Action':'save'}});
    form.hidden=true;
    status.textContent='已提交 '+result.sha.slice(0,8)+'，等待 Pages 构建。';
    await load();
  }catch(e){status.textContent=e.message}
  finally{busy=false}
}
form.onsubmit=e=>{e.preventDefault();save(current?'update':'create')};
remove.onclick=()=>{
  if(!current||!confirm('确认删除 '+current.name+'？已有示例仅撤下列表，Git 历史仍保留。'))return;
  const typed=prompt('再次确认，请输入完整显示名称：'+current.name);
  if(typed===current.name)save('delete',typed);
};
load().then(()=>status.textContent='已验证管理员身份').catch(e=>status.textContent=e.message);
