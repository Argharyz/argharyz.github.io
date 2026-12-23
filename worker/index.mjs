import {segmented} from './segments.mjs';
import {batch} from './batch.mjs';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {change,courses,purposes,directLimit,requireInput} from './core.mjs';
import {repository} from './github.mjs';
import {withLogin} from './login.mjs';

let keyset;
async function authorize(request,env){
  const jwt=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!jwt||!env.ADMIN_EMAIL||!env.ACCESS_AUD||!env.APP_PRIVATE_KEY||!env.APP_ID||!env.INSTALLATION_ID||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER))return false;
  try{
    keyset??=createRemoteJWKSet(new URL(env.ACCESS_ISSUER+'/cdn-cgi/access/certs'));
    const {payload}=await jwtVerify(jwt,keyset,{algorithms:['RS256'],issuer:env.ACCESS_ISSUER,
      audience:env.ACCESS_AUD,requiredClaims:['exp','email','sub']});
    return payload.email===env.ADMIN_EMAIL;
  }catch{return false}
}
// Chrome checks the logout form's 303 destination as well as its POST URL.
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; form-action 'self' https://argharyz.github.io"};
const json=(data,status=200)=>Response.json(data,{status,headers});
export function handler(auth,connect){
  return async(request,env)=>{
    try{
      const url=new URL(request.url);
      requireInput(await auth(request,env),'仅管理员可访问',403);
      if(url.pathname!=='/api'){
        requireInput(request.method==='GET'&&['/','/admin.js'].includes(url.pathname),'找不到页面',404);
        const asset=await env.ASSETS.fetch(request);
        const response=new Response(asset.body,asset);
        for(const [key,value] of Object.entries(headers))response.headers.set(key,value);
        return response;
      }
      if(request.method==='GET'){
        const db=await connect(env);
        const id=url.searchParams.get('source');
        if(!id)return json({head:db.head,list:db.list.filter(r=>!r.deleted),courses,purposes});
        requireInput(url.searchParams.get('head')===db.head,'版本过期，请刷新',409);
        const row=db.list.find(r=>r.id===id&&r.course===url.searchParams.get('course')&&!r.deleted);
        requireInput(row&&/^\/(originals\/[a-z0-9-]+|uploads|materials)\/[a-zA-Z0-9_-]+\.(mdx?|tex|txt)$/.test(row.raw));
        if(row.parts){
          const part=Number(url.searchParams.get('part'));
          requireInput(Number.isInteger(part)&&part>=0&&part<row.parts.length);
          return new Response(await db.raw(row.parts[part]),{headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});
        }
        const path=row.raw.startsWith('/originals/')?row.raw.replace('/originals/','src/notes/'):'static'+row.raw;
        return json({text:await db.read(path,db.head)});
      }
      requireInput(request.method==='POST'&&request.headers.get('Origin')===url.origin&&request.headers.get('X-Archive-Action')==='save','请求来源无效',403);
      const size=Number(request.headers.get('Content-Length'));
      if(url.searchParams.has('upload'))return json(await segmented(request,env,connect,size,url.searchParams.get('upload')));
      requireInput(size>0&&size<=directLimit+65536,'请求长度无效或超限，请刷新使用分片上传，最大 100 MiB',413);
      const form=await request.formData();
      requireInput(form.getAll('file').length<=1,'每次请求只能上传一个文件');
      requireInput(!(form.get('file')?.size>directLimit),'文件过大，请刷新使用分片上传，最大 100 MiB',413);
      const db=await connect(env);
      requireInput(db.head===form.get('head'),'其他人已修改资料，请刷新后重新核对',409);
      if(form.has("batch"))return await batch(db,form);
      const patch=await change(db.list,form);
      return json({sha:await db.commit(patch)});
    }catch(e){
      return json({error:e.status?e.message:'操作未确认，请刷新后检查仓库'},e.status||500);
    }
  };
}
const access=handler(authorize,repository);
const github=withLogin(handler(async()=>true,repository));
export default {fetch:(request,env)=>env.ACCESS_ISSUER?access(request,env):github(request,env)};
