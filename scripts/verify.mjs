import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const materials=new Set();
const pages = ['index.html','courses/index.html','disciplines/index.html','library/index.html','journal/index.html','about/index.html'];
for(const file of await readdir('src/data/courses')){
  if(!/^[a-z0-9-]+\.json$/.test(file))continue;
  const course=JSON.parse(await readFile('src/data/courses/'+file,'utf8'));
  if(course.public!==true)continue;
  pages.push('courses/'+file.slice(0,-5)+'/index.html');
  for(const item of course.resources||[]){
    if(item.kind==='pdf')materials.add('materials/'+item.id+'.pdf');
    if(item.tex)materials.add('materials/'+item.id+'.tex');
  }
}
for(const course of await readdir('src/notes')){
  for(const file of await readdir('src/notes/'+course)){
    if(/^[a-z0-9-]+\.mdx?$/.test(file)) pages.push('courses/'+course+'/'+file.split('.')[0]+'/index.html');
  }
}
const files = new Set();
async function inspect(rel = '') {
  for (const entry of await readdir('dist/' + rel, {withFileTypes:true})) {
    const path = rel + entry.name;
    assert(!entry.isSymbolicLink(), 'Unexpected symlink ' + path);
    if (entry.isDirectory()) await inspect(path + '/');
    else {
      assert(pages.includes(path) || materials.has(path) || /^figures\/[a-z0-9-]+\.(?:svg|png|jpe?g|webp)$/.test(path) || /^(?:_astro\/[\w.-]+\.(?:css|js|woff2?|ttf)|compass\.svg)$/.test(path),
        'Unexpected public file: ' + path);
      files.add(path);
    }
  }
}
await inspect();
for (const file of pages) {
  const html = await readFile('dist/' + file, 'utf8');
  assert(!html.includes('katex-error'),'Invalid math in '+file);
  assert(!/<(?:img|picture)\b|\/art\//.test(html) || /^courses\/[^/]+\/[^/]+\/index.html$/.test(file), 'Unexpected imagery in ' + file);
  assert.equal(html.match(/<h1\b/g)?.length, 1, file);
  for (const [,url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
    const path = url.slice(1).split(/[?#]/)[0];
    assert(files.has(!path || path.endsWith('/') ? path+'index.html' : path), file+' links to '+url);
  }
}
console.log('Verified '+pages.length+' routes, local links and public file allowlist.');
