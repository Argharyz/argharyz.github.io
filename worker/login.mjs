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
function redirect(url,...cookies){
  const headers=new Headers({...noStore,Location:url});
  for(const c of cookies)headers.append('Set-Cookie',c);
  return new Response(null,{status:303,headers});
}
export function withLogin(protectedHandler){
  return async(req,env)=>{
    const url=new URL(req.url);
    const fail=(status=403)=>new Response('Access denied. Sign in with the archive owner account.',{status,headers:noStore});
    if(url.origin!==origin||!env.CLIENT_ID||!env.CLIENT_SECRET||!env.APP_ID||!env.APP_PRIVATE_KEY||!env.INSTALLATION_ID||!env.SESSION_KEY)return fail();
    const key=bytes(env.SESSION_KEY);
    const sign=(data,ttl)=>new SignJWT(data).setProtectedHeader({alg:'HS256'}).setIssuer(origin).setIssuedAt().setExpirationTime(ttl).sign(key);
    async function verify(name){
      try{return (await jwtVerify(read(req,name),key,{issuer:origin,algorithms:['HS256'],requiredClaims:['exp']})).payload}
      catch{return {}}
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
        return redirect(target.href,cookie('admin','',0),cookie('login','',0));
      }
    if(url.pathname==='/callback'&&req.method==='GET'){
      const flow=await verify('login');
      if(!flow.state||flow.state!==url.searchParams.get('state')||!url.searchParams.get('code'))return fail();
      try{
        const response=await fetch('https://github.com/login/oauth/access_token',{
          method:'POST',headers:{Accept:'application/json','Content-Type':'application/json','User-Agent':'argharyz-archive'},
          body:JSON.stringify({client_id:env.CLIENT_ID,client_secret:env.CLIENT_SECRET,code:url.searchParams.get('code'),code_verifier:flow.verifier,redirect_uri:callback})
        });
        const grant=await response.json();
        if(!response.ok||!grant.access_token)return fail();
        const user=await fetch('https://api.github.com/user',{headers:{Authorization:'Bearer '+grant.access_token,'User-Agent':'argharyz-archive'}});
        if(!user.ok||String((await user.json()).id)!==owner)return fail();
        return redirect(origin+'/'+flow.query,cookie('login','',0),cookie('admin',await sign({sub:owner},'1h'),3600));
      }catch{return fail(502)}
    }
    if((await verify('admin')).sub===owner)return protectedHandler(req,env);
    if(url.pathname!=='/'||req.method!=='GET')return fail();
    const state=random(),verifier=random();
    const params=new URLSearchParams({client_id:env.CLIENT_ID,redirect_uri:callback,state,code_challenge_method:'S256',
      code_challenge:base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(verifier))))});
    const course=url.searchParams.get('course');
    const query=course&&/^[a-z-]{1,40}$/.test(course)?'?course='+course:'';
    const back=query&&url.searchParams.get('returnTo')==='/courses/'+course+'/'?'&returnTo='+encodeURIComponent('/courses/'+course+'/'):'';
    return redirect('https://github.com/login/oauth/authorize?'+params,cookie('login',await sign({state,verifier,query:query+back},'10m'),600));
  };
}
