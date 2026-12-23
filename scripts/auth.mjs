import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,exportPKCS8,SignJWT,jwtVerify} from 'jose';
import worker from '../worker/index.mjs';
import {repository} from '../worker/github.mjs';

// Local-only issuers and requests. No production keys or repository writes.
const access=await generateKeyPair('RS256');
const app=await generateKeyPair('RS256',{extractable:true});
const env={ACCESS_ISSUER:'https://test.cloudflareaccess.com',ACCESS_AUD:'archive',
  ADMIN_EMAIL:'admin@example.org',APP_ID:'123',INSTALLATION_ID:'456',
  APP_PRIVATE_KEY:await exportPKCS8(app.privateKey)};
const jwk=await exportJWK(access.publicKey);
let installs=0;
globalThis.fetch=async(url,options)=>{
  if(String(url)===env.ACCESS_ISSUER+'/cdn-cgi/access/certs')
    return Response.json({keys:[{...jwk,kid:'test'}]});
  if(url==='https://api.github.com/app/installations/456/access_tokens'){
    await jwtVerify(options.headers.Authorization.slice(7),app.publicKey,{issuer:env.APP_ID,algorithms:['RS256']});
    assert.deepEqual(JSON.parse(options.body),{repositories:['argharyz.github.io'],permissions:{contents:'write'}});
    installs++;
    return Response.json({token:'mock-installation'});
  }
  assert.equal(options.headers.Authorization,'Bearer mock-installation');
  const root='https://api.github.com/repos/Argharyz/argharyz.github.io/';
  if(url===root+'git/ref/heads/main')return Response.json({object:{sha:'head'}});
  if(url===root+'git/blobs'){
    const payload=JSON.parse(await options.body.text());
    assert.equal(payload.encoding,'base64');
    assert.equal(atob(payload.content),'part');
    return Response.json({sha:'a'.repeat(40)});
  }
  if(url===root+'git/commits/head')return Response.json({tree:{sha:'base'}});
  if(url===root+'git/trees'){
    const {tree,base_tree}=JSON.parse(options.body);
    assert.equal(base_tree,'base');
    assert.deepEqual(tree.map(t=>t.sha),[null,'a'.repeat(40),'a'.repeat(40)]);
    return Response.json({sha:'tree'});
  }
  if(url===root+'git/commits'){
    assert.deepEqual(JSON.parse(options.body).parents,['head']);
    return Response.json({sha:'next'});
  }
  if(url===root+'git/refs/heads/main'){
    assert.equal(options.method,'PATCH');
    assert.deepEqual(JSON.parse(options.body),{sha:'next',force:false});
    return Response.json({object:{sha:'next'}});
  }
  assert.equal(url,root+'contents/src/data/materials.json?ref=head');
  return Response.json({type:'file',size:2,encoding:'base64',content:btoa('[]')});
};
async function visit(email,aud=env.ACCESS_AUD,exp='1m'){
  const token=await new SignJWT({email}).setSubject('user').setIssuer(env.ACCESS_ISSUER)
    .setAudience(aud).setExpirationTime(exp).setProtectedHeader({alg:'RS256',kid:'test'}).sign(access.privateKey);
  return worker.fetch(new Request('https://example.org/api',{headers:{'Cf-Access-Jwt-Assertion':token}}),env);
}
assert.equal((await visit('other@example.org')).status,403);
assert.equal((await visit(env.ADMIN_EMAIL,'other')).status,403);
assert.equal((await visit(env.ADMIN_EMAIL,env.ACCESS_AUD,1)).status,403);
assert.equal(installs,0);
const response=await visit(env.ADMIN_EMAIL);
assert.equal(response.status,200);
assert.equal(installs,1);
const staged=await repository(env,true);
const bytes=new TextEncoder().encode('part');
const sha=await staged.stage(bytes);
const git=await repository(env);
assert.equal(await git.commit({additions:[{path:'archive-parts/file/0.part',sha},
  {path:'src/data/materials.json',bytes}],deletions:['static/uploads/old.pdf']}),'next');
console.log('Verified simulated blob upload and non-forced tree commit');
assert.equal((await response.json()).head,'head');
console.log('Verified simulated Access identity, audience, expiry, app signature and single-repository grant');

const origin='https://argharyz-materials.argharyz-archive.workers.dev';
const oauth={...env,ACCESS_ISSUER:'',CLIENT_ID:'test',CLIENT_SECRET:'test',SESSION_KEY:crypto.randomUUID()};
const visitAdmin=(path,cookie='')=>worker.fetch(new Request(origin+path,{headers:{Cookie:cookie}}),oauth);
const start=await visitAdmin('/?course=calculus');
const flow=start.headers.get('Set-Cookie').split(';')[0];
const target=new URL(start.headers.get('Location'));
const callback='/callback?code=test&state='+target.searchParams.get('state');
const previous=globalThis.fetch;
let userId=1;
globalThis.fetch=async(url,opts)=>{
  if(url==='https://github.com/login/oauth/access_token'){
    assert.equal(opts.redirect,'manual');
    const {code_verifier}=JSON.parse(opts.body);
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code_verifier));
    assert.equal(Buffer.from(hash).toString('base64url'),target.searchParams.get('code_challenge'));
    return Response.json({access_token:'test'});
  }
  if(url==='https://api.github.com/user'){
    assert.equal(opts.redirect,'manual');
    return Response.json({id:userId});
  }
  return previous(url,opts);
};
assert.equal((await visitAdmin('/api')).status,403);
assert.equal((await visitAdmin(callback,flow)).status,403);
userId=311954723;
assert.equal((await visitAdmin(callback+'wrong',flow)).status,403);
const success=await visitAdmin(callback,flow);
assert.equal(success.headers.get('Location'),origin+'/?course=calculus&sessionCheck=1');
const session=success.headers.getSetCookie().find(s=>s.startsWith('__Host-admin='));
assert.match(session,/HttpOnly; Secure; SameSite=Lax/);
assert.equal((await visitAdmin('/api',session.split(';')[0])).status,200);
console.log('Verified owner-only GitHub sign-in, PKCE, state and authenticated API');

for(const [path,expected] of [['/courses/calculus/','/courses/calculus/?archiveReturn=saved'],['//evil.example','/'],['https://evil.example','/'],['','/']]){
  const result=await worker.fetch(new Request(origin+'/logout?course=calculus&saved=1&returnTo='+encodeURIComponent(path),{method:'POST',headers:{Origin:origin,Cookie:session.split(';')[0]}}),oauth);
  assert.equal(result.status,303);
  assert.equal(result.headers.get('Location'),'https://argharyz.github.io'+expected);
  assert(result.headers.getSetCookie().every(c=>c.includes('Max-Age=0')));
}
