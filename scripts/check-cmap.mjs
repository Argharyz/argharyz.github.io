import {chromium} from '@playwright/test';
import {preview} from 'astro';
import assert from 'node:assert/strict';
const mode=process.argv[2]||'local';
const server=mode==='live'?null:await preview({server:{host:'127.0.0.1',port:4395}});
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1280,height:960},reducedMotion:'reduce'});
 const warnings=[],maps=[];
 page.on('console',msg=>{if(/cmap|loadFont|translateFont/i.test(msg.text()))warnings.push(msg.text())});
 page.on('response',r=>{if(r.url().endsWith('.bcmap'))maps.push([r.url(),r.status()])});
 await page.goto((server?'http://127.0.0.1:'+server.port:'https://argharyz.github.io')+'/courses/calculus/');
 await page.locator('#lookup input[type=search]').fill('模拟卷A.pdf');
 await page.locator('.file-list button[data-kind=pdf]:visible').first().click({timeout:8000});
 const canvas=page.locator('#surface canvas');
 await canvas.waitFor({timeout:12000});
 await canvas.evaluate(c=>{
   const out=document.createElement('canvas');
   out.width=650;out.height=530;
   out.getContext('2d').drawImage(c,0,0,650,c.height*650/c.width);
   return out.toDataURL();
 }).then(async url=>(await import('node:fs/promises')).writeFile('.local/'+mode+'.png',Buffer.from(url.split(',')[1],'base64')));
 console.log(maps,warnings.slice(0,2));
 assert(maps.length&&maps.every(([,code])=>code===200));
 assert.equal(warnings.length,0);
}finally{await browser.close();await server?.stop()}
