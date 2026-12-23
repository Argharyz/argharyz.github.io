import {SignJWT,importPKCS8} from 'jose';
import {directLimit as limit,requireInput} from './core.mjs';
const repo='Argharyz/argharyz.github.io';
const root='/repos/'+repo;
async function github(path,token,data,method=data?'POST':'GET'){
  const res=await fetch('https://api.github.com'+path,{
    method,
    headers:{Authorization:'Bearer '+token,'User-Agent':'argharyz-archive',Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:data instanceof Blob?data:data?JSON.stringify(data):undefined
  });
  if(res.status===409||res.status===422)requireInput(false,'GitHub 拒绝提交，请刷新核对分支和文件',409);
  requireInput(res.ok,'GitHub 请求失败（HTTP '+res.status+'），请刷新后核对版本',502);
  return res.json();
}
function base64(bytes){
  if(bytes.toBase64)return bytes.toBase64();
  let text='';
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
// Split on 3-byte boundaries so only the final Base64 block has padding.
// Avoid building a second full-size JSON string for a 20 MiB upload.
export function commitBody(input,additions,deletions){
  const query='mutation Update($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}';
  const fileChanges={deletions:deletions.map(path=>({path})),
    additions:additions.map(({path})=>({path,contents:'@BASE64@'}))};
  const template=JSON.stringify({query,variables:{input:{...input,fileChanges}}});
  const segments=template.split('@BASE64@');
  requireInput(segments.length===additions.length+1);
  const parts=[segments[0]];
  const block=3*65536;
  for(const [index,{bytes}] of additions.entries()){
    requireInput(bytes.length<=limit,'单文件最大 20 MB（20 MiB）',413);
    for(let i=0;i<bytes.length;i+=block)parts.push(base64(bytes.subarray(i,i+block)));
    parts.push(segments[index+1]);
  }
  return new Blob(parts,{type:'application/json'});
}
export async function repository(env,stageOnly=false){
  const key=await importPKCS8(env.APP_PRIVATE_KEY,'RS256');
  const now=Math.floor(Date.now()/1000);
  const jwt=await new SignJWT({}).setProtectedHeader({alg:'RS256'}).setIssuer(env.APP_ID)
    .setIssuedAt(now-60).setExpirationTime(now+480).sign(key);
  const {token}=await github('/app/installations/'+env.INSTALLATION_ID+'/access_tokens',jwt,{
    repositories:['argharyz.github.io'],permissions:{contents:'write'}
  });
  async function read(path,head,binary=false){
    const file=await github(root+'/contents/'+path+'?ref='+head,token);
    requireInput(file.type==='file'&&file.size<=limit,'文件过大',413);
    let content;
    if(file.encoding==='base64')content=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
    else{
      const raw=await fetch('https://api.github.com'+root+'/git/blobs/'+file.sha,{
        headers:{Authorization:'Bearer '+token,'User-Agent':'argharyz-archive',Accept:'application/vnd.github.raw+json'}
      });
      requireInput(raw.ok,'GitHub 原件读取失败',502);
      content=new Uint8Array(await raw.arrayBuffer());
      requireInput(content.length===file.size,'原件长度不一致',502);
    }
    return binary?content:new TextDecoder().decode(content);
  }
  if(stageOnly)return {stage};
  const head=(await github(root+'/git/ref/heads/main',token)).object.sha;
  const list=JSON.parse(await read('src/data/materials.json',head));
  async function raw(sha){
    requireInput(/^[a-f0-9]{40}$/.test(sha));
    const res=await fetch('https://api.github.com'+root+'/git/blobs/'+sha,{
      headers:{Authorization:'Bearer '+token,'User-Agent':'argharyz-archive',Accept:'application/vnd.github.raw+json'}
    });
    requireInput(res.ok,'GitHub 分片读取失败',502);
    return res.body;
  }
  async function stage(bytes){
    const body=new Blob(['{"encoding":"base64","content":"',base64(bytes),'"}'],{type:'application/json'});
    const blob=await github(root+'/git/blobs',token,body);
    requireInput(/^[a-f0-9]{40}$/.test(blob.sha),'GitHub 未确认分片',502);
    return blob.sha;
  }
  return {head,list,read,stage,raw,async commit({additions,deletions}){
    if(additions.some(a=>a.sha)){
      const git=(path,data,method)=>github(root+'/git/'+path,token,data,method);
      const parent=await git('commits/'+head);
      const tree=deletions.map(path=>({path,mode:'100644',type:'blob',sha:null}));
      for(const {path,bytes,sha} of additions)
        tree.push({path,mode:'100644',type:'blob',sha:sha||await stage(bytes)});
      const next=await git('trees',{base_tree:parent.tree.sha,tree});
      const commit=await git('commits',{message:'Update public course materials',tree:next.sha,parents:[head]});
      // A competing push makes this a non-fast-forward. Never force the branch.
      const updated=await git('refs/heads/main',{sha:commit.sha,force:false},'PATCH');
      requireInput(updated.object?.sha===commit.sha,'提交未确认，请刷新核对',409);
      return commit.sha;
    }
    const input={branch:{repositoryNameWithOwner:repo,branchName:'main'},expectedHeadOid:head,
      message:{headline:'Update public course materials'}};
    const result=await github('/graphql',token,commitBody(input,additions,deletions));
    const sha=result.data?.createCommitOnBranch?.commit?.oid;
    requireInput(sha,'提交未确认，可能有并发修改。请刷新并核对版本。',409);
    return sha;
  }};
}
