import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,exportPKCS8,SignJWT,jwtVerify} from 'jose';
import worker from '../worker/index.mjs';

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
assert.equal((await response.json()).head,'head');
console.log('Verified simulated Access identity, audience, expiry, app signature and single-repository grant');
