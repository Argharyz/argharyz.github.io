import {SignJWT,importPKCS8} from 'jose';
import {requireInput} from './core.mjs';
const repo='Argharyz/argharyz.github.io';
const root='/repos/'+repo;
async function github(path,token,data){
  const res=await fetch('https://api.github.com'+path,{
    method:data?'POST':'GET',
    headers:{Authorization:'Bearer '+token,'User-Agent':'argharyz-archive',Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined
  });
  requireInput(res.ok,'GitHub 请求失败，请刷新后核对版本',502);
  return res.json();
}
function base64(bytes){
  let text='';
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
export async function repository(env){
  const key=await importPKCS8(env.APP_PRIVATE_KEY,'RS256');
  const now=Math.floor(Date.now()/1000);
  const jwt=await new SignJWT({}).setProtectedHeader({alg:'RS256'}).setIssuer(env.APP_ID)
    .setIssuedAt(now-60).setExpirationTime(now+480).sign(key);
  const {token}=await github('/app/installations/'+env.INSTALLATION_ID+'/access_tokens',jwt,{
    repositories:['argharyz.github.io'],permissions:{contents:'write'}
  });
  async function read(path,head,binary=false){
    const file=await github(root+'/contents/'+path+'?ref='+head,token);
    requireInput(file.type==='file'&&file.size<=5242880,'文件过大',413);
    const blob=file.encoding==='base64'?file:await github(root+'/git/blobs/'+file.sha,token);
    const content=Uint8Array.from(atob(blob.content),c=>c.charCodeAt(0));
    return binary?content:new TextDecoder().decode(content);
  }
  const head=(await github(root+'/git/ref/heads/main',token)).object.sha;
  const list=JSON.parse(await read('src/data/materials.json',head));
  return {head,list,read,async commit({additions,deletions}){
    const input={branch:{repositoryNameWithOwner:repo,branchName:'main'},expectedHeadOid:head,
      message:{headline:'Update public course materials'},
      fileChanges:{additions:additions.map(a=>({path:a.path,contents:base64(a.bytes)})),deletions:deletions.map(path=>({path}))}};
    const result=await github('/graphql',token,{
      query:'mutation Update($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}',
      variables:{input}
    });
    const sha=result.data?.createCommitOnBranch?.commit?.oid;
    requireInput(sha,'提交未确认，可能有并发修改。请刷新并核对版本。',409);
    return sha;
  }};
}
