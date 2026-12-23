import {SignJWT,jwtVerify} from 'jose';
import {change,formats,limit,directLimit,partSize,requireInput,validateFile} from './core.mjs';

const issuer='archive-git-parts';
export async function segmented(request,env,connect,size,op){
  requireInput(env.SESSION_KEY,'未配置上传签名',503);
  requireInput(size>0&&size<=(op==='part'?partSize:65536),'分片或表单过大',413);
  const key=new TextEncoder().encode(env.SESSION_KEY);
  const receipt=async state=>({partSize,ticket:await new SignJWT(state)
    .setProtectedHeader({alg:'HS256'}).setIssuer(issuer).setExpirationTime('1h').sign(key)});
  if(op==='start'){
    const {bytes,original,head,confirm}=await request.json();
    requireInput(confirm==='yes','请确认公开发布');
    requireInput(Number.isSafeInteger(bytes)&&bytes>directLimit&&bytes<=limit,'单文件最大 100 MB（100 MiB）',413);
    requireInput(typeof original==='string'&&original.length<=160&&!/[\\/\x00-\x1f]/.test(original)&&original.includes('.'));
    const ext=original.split('.').pop().toLowerCase();
    requireInput(formats.includes(ext),'不支持此文件格式');
    requireInput((await connect(env)).head===head,'版本已变化，请刷新',409);
    return receipt({bytes,original,head,parts:[],offset:0});
  }
  // The browser never supplies a path or an unsigned Git object identifier.
  let state;
  try{
    state=(await jwtVerify(request.headers.get('X-Upload'),key,{issuer,algorithms:['HS256'],requiredClaims:['exp']})).payload;
  }catch{requireInput(false,'分片凭证无效或已过期，请重新上传',403)}
  const {original,offset,bytes,parts,head}=state;
  if(op==='part'){
    const remaining=bytes-offset;
    requireInput(request.headers.get('X-Offset')===String(offset)&&size<=remaining&&
      (size===remaining||size>=partSize-3),'分片长度或位置错误');
    const data=new Uint8Array(await request.arrayBuffer());
    requireInput(data.length===size);
    if(!offset||/\.(txt|mdx?|tex)$/i.test(original))validateFile({name:original},data);
    const db=await connect(env,true);
    parts.push(await db.stage(data));
    return receipt({...state,offset:offset+size});
  }
  requireInput(op==='finish'&&offset===bytes,'分片不完整');
  const form=await request.formData();
  requireInput(!form.has('file')&&['create','update'].includes(form.get('action')));
  const db=await connect(env);
  requireInput(head===db.head&&head===form.get('head'),'资料已更新，请刷新核对',409);
  return {sha:await db.commit(await change(db.list,form,state))};
}
