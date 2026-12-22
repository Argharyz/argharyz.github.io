import {chromium} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {handler} from '../worker/index.mjs';
import {withLogin} from '../worker/login.mjs';

const origin='https://argharyz-materials.argharyz-archive.workers.dev';
const site='https://argharyz.github.io';
const app=handler(async()=>true,async()=>({head:'test',list:[]}));
const logout=withLogin(()=>new Response(null,{status:403}));
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())});
  await page.route('**/*',async route=>{
    const r=route.request(),url=new URL(r.url());
    if(url.origin===site)return route.continue();
    assert.equal(url.origin,origin);
    const request=new Request(url,{method:r.method(),headers:await r.allHeaders()});
    const result=url.pathname==='/logout'
      ?await logout(request,{CLIENT_ID:'test',CLIENT_SECRET:'test',APP_ID:'test',APP_PRIVATE_KEY:'test',INSTALLATION_ID:'test',SESSION_KEY:'test'})
      :await app(request,{ASSETS:{fetch:async()=>{
        const html=url.pathname==='/';
        return new Response(await readFile('worker/ui/'+(html?'index.html':'admin.js')),
          {headers:{'Content-Type':html?'text/html; charset=utf-8':'text/javascript'}});
      }}});
    const headers=Object.fromEntries(result.headers);
    if(headers['set-cookie'])headers['set-cookie']=result.headers.getSetCookie().join('\n');
    await route.fulfill({status:result.status,headers,body:Buffer.from(await result.arrayBuffer())});
  });
  for(const [ref,target] of [['/courses/calculus/','/courses/calculus/?archiveReturn=exit'],['//example.org','/']]){
    await page.context().addCookies(['admin','login'].map(name=>({name:'__Host-'+name,value:'test',url:origin+'/',secure:true,httpOnly:true})));
    await page.goto(origin+'/?course=calculus&returnTo='+encodeURIComponent(ref));
    const returned=page.waitForURL(site+target,{waitUntil:'commit',timeout:15000});
    await page.locator('#logout button').click({noWaitAfter:true});
    await returned;
    assert.equal((await page.context().cookies(origin)).length,0);
    console.log('Returned to',page.url());
  }
} finally {await browser.close()}
