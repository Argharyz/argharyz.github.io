import {courses} from './core.mjs';
import {SignJWT,jwtVerify,base64url} from 'jose';
const owner='311954723';
const origin='https://argharyz-materials.argharyz-archive.workers.dev';
const callback=origin+'/callback';
const random=()=>base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const bytes=s=>new TextEncoder().encode(s);
const cookie=(name,value,age)=>'__Host-'+name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const read=(req,name)=>req.headers.get('Cookie')?.split(/; */).find(v=>v.startsWith('__Host-'+name+'='))?.split('=')[1];
const noStore={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const statePattern=/^[A-Za-z0-9_-]{43}$/;
const pending=req=>(req.headers.get('Cookie')||'').split(/; */)
  .map(pair=>pair.split('=')[0]).filter(name=>/^__Host-login-[A-Za-z0-9_-]{43}$/.test(name))
  .map(name=>name.slice('__Host-'.length));
const clear=name=>cookie(name,'',0);
const reasons={
  configuration:'管理服务配置异常',state:'登录验证已失效，请重新登录',
  flow_cookie:'未收到本次登录的临时 Cookie，请从原窗口重新登录',
  authorization:'GitHub 未完成授权',exchange:'GitHub 授权码兑换失败',
  profile:'无法获取 GitHub 账号信息',owner:'当前 GitHub 账号不是资料管理员',
  session_create:'管理员会话创建失败',session_cookie:'无法读取管理员会话，请检查浏览器 Cookie 设置',
  session_expired:'管理员会话已过期，请重新登录',flow_create:'无法创建登录请求'
};
function fail(stage,status=403,detail={}){
  // Never log request URLs, provider payloads, cookie values or exceptions.
  console.warn({event:'archive_auth_failure',stage,...detail});
  return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>资料管理</title><p>'+
    reasons[stage]+'</p><p><a href="/">重新登录</a> · '+stage+'</p></html>',
    {status,headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
}
function redirect(url,...cookies){
  const headers=new Headers({...noStore,Location:url});
  for(const c of cookies)headers.append('Set-Cookie',c);
  return new Response(null,{status:303,headers});
}
export function withLogin(protectedHandler){
  return async(req,env)=>{
    const url=new URL(req.url);
    if(url.origin!==origin||!env.CLIENT_ID||!env.CLIENT_SECRET||!env.APP_ID||!env.APP_PRIVATE_KEY||!env.INSTALLATION_ID||!env.SESSION_KEY)return fail('configuration');
    const key=bytes(env.SESSION_KEY);
    const sign=(data,ttl)=>new SignJWT(data).setProtectedHeader({alg:'HS256'}).setIssuer(origin).setIssuedAt().setExpirationTime(ttl).sign(key);
    async function verify(name){
      const token=read(req,name);
      if(!token)return {problem:'missing'};
      try{return (await jwtVerify(token,key,{issuer:origin,algorithms:['HS256'],requiredClaims:['exp']})).payload}
      catch(e){return {problem:e.code==='ERR_JWT_EXPIRED'?'expired':'invalid'}}
    }
    if(url.pathname==='/logout'&&req.method==='POST'&&req.headers.get('Origin')===origin)
      {
        const id=url.searchParams.get('course');
        const ref=url.searchParams.get('returnTo');
        const target=new URL('https://argharyz.github.io/');
        if(courses.includes(id)&&ref==='/courses/'+id+'/'){
          target.pathname=ref;
          target.searchParams.set('archiveReturn',url.searchParams.get('saved')==='1'?'saved':'exit');
        }
        return redirect(target.href,clear('admin'),clear('login'),...pending(req).map(clear));
      }
    if(url.pathname==='/callback'&&req.method==='GET'){
      const state=url.searchParams.get('state');
      if(!statePattern.test(state||'')||url.searchParams.getAll('state').length!==1)return fail('state');
      const name='login-'+state;
      const flow=await verify(name);
      if(flow.problem==='missing')return fail('flow_cookie',403,{reason:'missing_or_consumed'});
      if(flow.state!==state||!flow.verifier)return fail('state',403,{reason:flow.problem||'mismatch'});
      if(url.searchParams.has('error')||!url.searchParams.get('code')||url.searchParams.getAll('code').length!==1)return fail('authorization');
      let stage='exchange';
      try{
        // Older workerd builds reject redirect: 'error' before dispatch. Reject 3xx via ok below.
        const response=await fetch('https://github.com/login/oauth/access_token',{
          method:'POST',redirect:'manual',headers:{Accept:'application/json','Content-Type':'application/json','User-Agent':'argharyz-archive'},
          body:JSON.stringify({client_id:env.CLIENT_ID,client_secret:env.CLIENT_SECRET,code:url.searchParams.get('code'),code_verifier:flow.verifier,redirect_uri:callback})
        });
        if(!response.ok)return fail(stage,502,{httpStatus:response.status});
        const grant=await response.json();
        if(typeof grant.access_token!=='string'||!grant.access_token)return fail(stage,502,{reason:'no_token'});
        stage='profile';
        const user=await fetch('https://api.github.com/user',{redirect:'manual',headers:{Authorization:'Bearer '+grant.access_token,'User-Agent':'argharyz-archive'}});
        if(!user.ok)return fail(stage,502,{httpStatus:user.status});
        const {id}=await user.json();
        if(!Number.isSafeInteger(id)||id<=0)return fail(stage,502,{reason:'invalid_id'});
        if(String(id)!==owner)return fail('owner',403,{githubId:id});
        stage='session_create';
        const target=new URL('/'+flow.query,origin);
        target.searchParams.set('sessionCheck','1');
        const cookies=[clear(name)];
        // A later tab must not replace a still-valid session from another tab.
        if((await verify('admin')).sub!==owner)cookies.push(cookie('admin',await sign({sub:owner},'1h'),3600));
        return redirect(target.href,...cookies);
      }catch{return fail(stage,stage==='session_create'?500:502)}
    }
    const session=await verify('admin');
    if(url.pathname==='/'&&req.method==='GET'&&url.searchParams.has('sessionCheck')){
      if(session.sub!==owner)return fail('session_cookie',403,{reason:session.problem||'invalid_owner'});
      url.searchParams.delete('sessionCheck');
      return redirect(url.href);
    }
    if(session.sub===owner)return protectedHandler(req,env);
    if(url.pathname!=='/'||req.method!=='GET'){
      const stage=session.problem==='expired'?'session_expired':'session_cookie';
      if(url.pathname==='/api'){
        console.warn({event:'archive_auth_failure',stage,reason:session.problem||'invalid_owner'});
        return Response.json({error:reasons[stage]},{status:403,headers:noStore});
      }
      return fail(stage);
    }
    const state=random(),verifier=random();
    const params=new URLSearchParams({client_id:env.CLIENT_ID,redirect_uri:callback,state,code_challenge_method:'S256',
      code_challenge:base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(verifier))))});
    const course=url.searchParams.get('course');
    const query=courses.includes(course)?'?course='+course:'';
    const back=query&&url.searchParams.get('returnTo')==='/courses/'+course+'/'?'&returnTo='+encodeURIComponent('/courses/'+course+'/'):'';
    try{
      const token=await sign({state,verifier,query:query+back},'10m');
      // Bound abandoned flows while allowing independent PKCE verifiers in parallel tabs.
      return redirect('https://github.com/login/oauth/authorize?'+params,
        cookie('login-'+state,token,600),...pending(req).slice(0,-5).map(clear));
    }catch{return fail('flow_create',500)}
  };
}
