// Loopback only. Exercise real Chrome cookie and redirect behavior against a fake GitHub.
import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {withLogin} from '../worker/login.mjs';
import {SignJWT} from 'jose';

const issuer='https://argharyz-materials.argharyz-archive.workers.dev';
const env={CLIENT_ID:'test',CLIENT_SECRET:crypto.randomUUID(),APP_ID:'test',APP_PRIVATE_KEY:'test',
  INSTALLATION_ID:'test',SESSION_KEY:crypto.randomUUID()};
const app=withLogin(()=>new Response('<h1>Admin</h1>',{headers:{'Content-Type':'text/html','Cache-Control':'no-store'}}));
const events=[],flows=new Map();
const keepWarn=console.warn,keepFetch=globalThis.fetch;
console.warn=event=>events.push(event);
const secret=crypto.randomUUID();
let mode='owner',exchanges=0;
globalThis.fetch=async(url,opts)=>{
  if(url==='https://github.com/login/oauth/access_token'){
    exchanges++;
    const {code,code_verifier,redirect_uri}=JSON.parse(opts.body);
    const flow=flows.get(code);
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code_verifier));
    if(!flow||flow.challenge!==Buffer.from(hash).toString('base64url')||redirect_uri!==issuer+'/callback')
      return Response.json({error:'invalid'});
    if(mode==='exchange')return Response.json({error:secret});
    return Response.json({access_token:secret});
  }
  assert.equal(url,'https://api.github.com/user');
  assert(opts.headers.Authorization==='Bearer '+secret);
  if(mode==='profile')return new Response(secret,{status:503});
  return Response.json({login:mode==='foreign'?'Argharyz':'ARGHARYZ',id:mode==='foreign'?1:311954723});
};
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let origin;
const provider=createServer((req,res)=>{
  const flow=flows.get(req.url);
  if(!flow)return res.writeHead(404).end();
  res.setHeader('Content-Type','text/html');
  res.end('<a href="'+origin+'/callback?state='+flow.state+'&amp;code='+req.url.slice(1)+'">Authorize</a>');
});
await listen(provider);
const server=createServer(async(req,res)=>{
  if(req.url==='/favicon.ico')return res.writeHead(204).end();
  const headers=new Headers(req.headers);
  if(headers.get('Origin')===origin)headers.set('Origin',issuer);
  const result=await app(new Request(issuer+req.url,{headers,method:req.method}),env);
  const out=Object.fromEntries(result.headers);
  out['set-cookie']=result.headers.getSetCookie();
  if(out.location?.startsWith('https://github.com/')){
    const p=new URL(out.location).searchParams;
    const code=crypto.randomUUID();
    const flow={challenge:p.get('code_challenge'),state:p.get('state')};
    flows.set(code,flow);flows.set('/'+code,flow);
    out.location='http://localhost:'+provider.address().port+'/'+code;
  }else if(out.location?.startsWith(issuer))out.location=origin+out.location.slice(issuer.length);
  else if(out.location)return res.writeHead(200,{'set-cookie':out['set-cookie']}).end('Logged out');
  res.writeHead(result.status,out);res.end(await result.text());
});
await listen(server);
origin='http://127.0.0.1:'+server.address().port;
const options={channel:'chrome',args:['--host-resolver-rules=MAP localhost 127.0.0.1','--no-proxy-server']};
const normal=await chromium.launchPersistentContext('',options);
const browser=await chromium.launch(options);
const privateWindow=await browser.newContext();
const path='/?course=calculus&returnTo=%2Fcourses%2Fcalculus%2F';
const auth=async page=>{await page.locator('a').click();await page.waitForLoadState()};
const admin=async page=>assert.equal(await page.locator('h1').textContent(),'Admin');
const logout=async page=>assert.equal(await page.evaluate(async()=>await (await fetch('/logout',{method:'POST'})).text()),'Logged out');
try{
  for(const context of [normal,privateWindow]){
    context.setDefaultTimeout(4000);
    const a=await context.newPage(),b=await context.newPage();
    await a.goto(origin+path);await b.goto(origin+'/?course=suns');
    const cookies=await context.cookies(origin);
    assert.equal(cookies.filter(c=>c.name.startsWith('__Host-login-')).length,2);
    assert(cookies.every(c=>c.path==='/'&&c.secure&&c.httpOnly&&c.sameSite==='Lax'&&c.domain==='127.0.0.1'));
    const before=exchanges;
    await auth(a);await admin(a);assert(a.url()===origin+path);
    const session=(await context.cookies(origin)).find(c=>c.name==='__Host-admin');
    await auth(b);await admin(b);assert(b.url()===origin+'/?course=suns');
    assert.equal(exchanges,before+2);
    const jar=await context.cookies(origin);
    assert(jar.length===1&&jar[0].value===session.value);
    await a.reload();await admin(a);
    const expired=await new SignJWT({sub:'311954723'}).setProtectedHeader({alg:'HS256'}).setIssuer(issuer)
      .setExpirationTime(1).sign(new TextEncoder().encode(env.SESSION_KEY));
    await context.addCookies([{...session,value:expired}]);
    assert.equal((await context.request.get(origin+'/api')).status(),403);
    await a.goto(origin+path);await auth(a);await admin(a);
    for(let i=0;i<2;i++){
      await logout(a);assert.equal((await context.cookies(origin)).length,0);
      await a.goto(origin+path);await auth(a);await admin(a);
    }
    await logout(a);
    for(const [test,stage] of [['foreign','owner'],['exchange','exchange'],['profile','profile']]){
      mode=test;
      await a.goto(origin+path);await auth(a);
      assert.equal(events.at(-1).stage,stage);
      assert(!(await context.cookies(origin)).some(c=>c.name==='__Host-admin'));
    }
    mode='owner';
    await a.goto(origin+path);
    await context.clearCookies();
    const count=exchanges;
    await auth(a);assert.equal(events.at(-1).stage,'flow_cookie');
    assert.equal(exchanges,count);
    await a.goto(origin+'/?sessionCheck=1');assert.equal(events.at(-1).stage,'session_cookie');
    console.log(context===normal?'Persistent Chrome passed':'Incognito Chrome passed');
  }
  const logs=JSON.stringify(events);
  for(const value of [secret,env.CLIENT_SECRET,env.SESSION_KEY,'/callback',...flows.keys(),...[...flows.values()].map(f=>f.state)])
    assert(!logs.includes(value));
}finally{
  await normal.close();await browser.close();server.close();provider.close();
  console.warn=keepWarn;globalThis.fetch=keepFetch;
}
