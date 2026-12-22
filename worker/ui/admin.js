const params=new URLSearchParams(location.search);
const logout=document.querySelector('#logout');
logout.action='/logout?'+params;
function saved(){
  params.set('saved','1');
  logout.action='/logout?'+params;
  logout.querySelector('button').textContent='退出并返回资料列表';
}
window.onpageshow=e=>{if(e.persisted)location.reload()};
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
  refresh();form.hidden=false;setup();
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
  args.set('course',course.value);args.set('head',data.head);args.set('action',action);
  if(!upload.files.length)args.delete('file');
  if(action==='delete'){args.set('confirm',confirmation);args.delete('file')}
  else if(!body.hidden)args.set('file',new File([body.value],current.original));
  status.textContent='正在提交…';scrollTo(0,0);
  try{
    const result=await request('/api',{method:'POST',body:args,headers:{'X-Archive-Action':'save'}});
    saved();editor.close();form.hidden=true;
    status.textContent='已提交 '+result.sha.slice(0,8)+'，等待 Pages 构建。';
    await load();
  }catch(e){alert(e.message)}
  finally{busy=false}
}
form.onsubmit=e=>{e.preventDefault();save(current?'update':'create')};
remove.onclick=()=>{
  if(!current||!confirm('确认删除 '+current.name+'？已有示例仅撤下列表，Git 历史仍保留。'))return;
  const typed=prompt('再次确认，请输入完整显示名称：'+current.name);
  if(typed===current.name)save('delete',typed);
};
load().then(()=>status.textContent='已验证管理员身份').catch(e=>status.textContent=e.message);

const $=s=>document.querySelector(s);
const editor=$('#editor'),report=$('#report'),chosen=new Set();
const [search,subject,type,purpose,tag,sorter]=document.querySelectorAll('#filters>*');
const [size,prev,counter,next]=document.querySelectorAll('nav>*');
let page=1,matches=[],visible=[],initial=true;
const ext=r=>r.original.split('.').pop().toUpperCase();
const title=s=>s==='college-english'?'Academic English':s.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
function options(el,label,values){
  const last=el.value;
  el.replaceChildren(new Option(label,''),...[...new Set(values)].map(v=>new Option(el===subject?title(v):v,v)));
  el.value=last;if(el.selectedIndex<0)el.selectedIndex=0;
}
function setup(){
  options(subject,'全部课程',data.courses);
  options(type,'全部类型',data.list.map(ext));
  options(purpose,'全部用途',data.purposes);
  options(tag,'全部标签',data.list.flatMap(r=>r.tags));
  if(initial&&data.courses.includes(params.get('course')))subject.value=params.get('course');
  initial=false;chosen.clear();$('main').hidden=false;render();
}
function openRow(r){
  course.value=r?.course||subject.value||data.courses[0];
  refresh();item.value=r?.id||'';select();
  course.disabled=!!r;
  editor.showModal();
}
function update(){
  $('#selected').textContent='已选 '+chosen.size+' / '+matches.length+' 份';
  const n=visible.filter(r=>chosen.has(r.id)).length;
  $('#pageAll').checked=n>0&&n===visible.length;
  $('#pageAll').indeterminate=n>0&&n<visible.length;
  document.querySelectorAll('[data-batch]').forEach(b=>b.disabled=!chosen.size||busy);
}
function render(){
  matches=data.list.filter(r=>(!subject.value||subject.value===r.course)&&(!type.value||type.value===ext(r))&&
    (!purpose.value||purpose.value===r.purpose)&&(!tag.value||r.tags.includes(tag.value))&&
    (r.name+' '+r.original).toLowerCase().includes(search.value.trim().toLowerCase()))
    .sort((a,b)=>(Date.parse(b.modified||b.uploaded)-Date.parse(a.modified||a.uploaded))*(sorter.selectedIndex?-1:1));
  const pages=Math.max(1,Math.ceil(matches.length/+size.value));
  page=Math.min(page,pages);visible=matches.slice((page-1)*size.value,page*size.value);
  prev.disabled=page===1;next.disabled=page===pages;counter.textContent=page+' / '+pages;
  const tbody=$('tbody');tbody.replaceChildren();
  for(const r of visible){
    const tr=tbody.insertRow(),box=document.createElement('input');
    box.type='checkbox';box.checked=chosen.has(r.id);box.setAttribute('aria-label',r.name);
    box.onchange=()=>{if(box.checked)chosen.add(r.id);else chosen.delete(r.id);update()};
    tr.insertCell().append(box);
    for(const value of [r.name,title(r.course),r.purpose,ext(r),r.bytes<1024?r.bytes+' B':(r.bytes/1024).toFixed(1)+' KB',(r.modified||r.uploaded).slice(0,10)])tr.insertCell().textContent=value;
    const cell=tr.insertCell(),link=document.createElement('a');
    link.href='https://argharyz.github.io'+(r.raw.startsWith('/originals/')?r.raw.replace('/originals/','/courses/').replace(/\.mdx?$/,'/'):r.raw);
    link.target='_blank';link.rel='noopener';link.textContent='查看';cell.append(link);
    for(const name of ['编辑','替换','删除']){
      const b=document.createElement('button');b.textContent=name;cell.append(b);
      b.onclick=()=>{openRow(r);if(name==='替换')upload.click();if(name==='删除')remove.click()};
    }
  }
  update();
}
$('#add').onclick=()=>openRow();
$('#cancel').onclick=()=>editor.close();
$('#filters').oninput=e=>{
  if(e.target!==sorter&&chosen.size){chosen.clear();report.textContent='筛选条件已改变，已清除选择。'}
  page=1;render();
};
prev.onclick=()=>{page--;render()};next.onclick=()=>{page++;render()};
size.onchange=()=>{page=1;render()};
$('#pageAll').onchange=e=>{for(const r of visible)if(e.target.checked)chosen.add(r.id);else chosen.delete(r.id);render()};
$('#all').onclick=()=>{for(const r of matches)chosen.add(r.id);render()};
$('#none').onclick=()=>{chosen.clear();render()};

const bulk=$('#bulk');
$('#abort').onclick=()=>bulk.close();
for(const button of document.querySelectorAll('[data-batch]')){
  button.onclick=()=>{
    const op=button.dataset.batch;
    const rows=data.list.filter(r=>chosen.has(r.id));
    const args=new FormData();
    args.set('head',data.head);args.set('batch',op);
    rows.forEach(r=>args.append('ids',r.id));
    if(op==='zip')return execute(args,rows);
    bulk.querySelector('h2').textContent=button.textContent+' · '+rows.length+' 份';
    bulk.querySelector('ol').replaceChildren(...rows.map(r=>{
      const li=document.createElement('li');li.textContent=title(r.course)+' / '+r.name;return li;
    }));
    $('#target').replaceChildren(...data.courses.map(c=>new Option(title(c),c)));
    $('#newPurpose').replaceChildren(new Option('保持不变',''),...data.purposes.map(p=>new Option(p,p)));
    $('#newDate').value=$('#newTags').value='';$('#clearTags').checked=false;
    for(const label of bulk.querySelectorAll('label'))label.hidden=op!==(label.contains($('#target'))?'move':'edit');
    $('#proceed').onclick=()=>{
      if(op==='delete'){
        const expected='删除 '+rows.length;
        if(prompt('操作将从资料列表移除以下文件，历史版本仍保留。输入「'+expected+'」确认：\n'+rows.map(r=>r.name).join('\n'))!==expected)return;
        args.set('confirm',expected);
      }
      if(op==='move')args.set('target',$('#target').value);
      if(op==='edit'){
        args.set('purpose',$('#newPurpose').value);args.set('date',$('#newDate').value);
        args.set('tags',$('#clearTags').checked?'':$('#newTags').value);
        if($('#clearTags').checked)args.set('clearTags','yes');
      }
      bulk.close();execute(args,rows);
    };
    bulk.showModal();
  };
}
async function execute(args,rows){
  if(busy)return;
  busy=true;update();report.textContent='处理中…';
  try{
    const response=await fetch('/api',{method:'POST',body:args,headers:{'X-Archive-Action':'save'}});
    let results;
    if(response.headers.get('Content-Type')==='application/zip'){
      const failed=(response.headers.get('X-Failed')||'').split(',').filter(Boolean).map(Number);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(await response.blob());a.download='Argharyz.zip';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      results=rows.map((r,i)=>({...r,ok:!failed.includes(i),error:'读取失败或超过限制'}));
    }else{
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      results=result.results;
      if(result.sha){saved();status.textContent='已提交 '+result.sha.slice(0,8)+'，等待发布';}
    }
    const count=results.filter(r=>r.ok).length;
    report.textContent='成功 '+count+' · 失败 '+(results.length-count)+'\n'+results.map(r=>(r.ok?'✓ ':'× ')+r.name+(r.ok?'':' · '+r.error)).join('\n');
    if(count&&args.get('batch')!=='zip')await load();
  }catch(e){report.textContent+='\n请刷新核对：'+e.message+'\n'+rows.map(r=>r.name).join('\n')}
  finally{busy=false;update()}
}