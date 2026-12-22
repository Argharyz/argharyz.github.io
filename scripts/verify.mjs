import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const materials=new Set();
const pages = ['index.html','courses/index.html','disciplines/index.html','about/index.html'];
for(const name of ['mathematics','computer-science','languages','philosophy','natural-sciences','general-education'])pages.push('disciplines/'+name+'/index.html');
for(const file of await readdir('src/data/courses')){
  if(!/^[a-z0-9-]+\.json$/.test(file))continue;
  const course=JSON.parse(await readFile('src/data/courses/'+file,'utf8'));
  if(course.public!==true)continue;
  pages.push('courses/'+file.slice(0,-5)+'/index.html');
  for(const item of course.files||[])materials.add(item.path);
}
for(const course of await readdir('src/notes')){
  for(const file of await readdir('src/notes/'+course)){
    if(/^[a-z0-9-]+\.mdx?$/.test(file)){
      pages.push('courses/'+course+'/'+file.split('.')[0]+'/index.html');
      materials.add('originals/'+course+'/'+file);
    }
  }
}
for(const record of JSON.parse(await readFile('src/data/materials.json','utf8'))){
  if(!record.deleted && /^\/uploads\/[a-f0-9-]{36}\.(pdf|png|jpg|jpeg|webp|gif|txt|tex|md|mdx|docx|pptx|zip)$/.test(record.raw))
    materials.add(record.raw.slice(1));
}
const files = new Set();
const maps=(await readdir('node_modules/pdfjs-dist/cmaps')).filter(name=>/^[\w-]+\.bcmap$/.test(name));
assert(maps.length>0);
const cmapFiles=new Set(['cmaps/LICENSE.txt',...maps.map(name=>'cmaps/'+name)]);
async function inspect(rel = '') {
  for (const entry of await readdir('dist/' + rel, {withFileTypes:true})) {
    const path = rel + entry.name;
    assert(!entry.isSymbolicLink(), 'Unexpected symlink ' + path);
    if (entry.isDirectory()) await inspect(path + '/');
    else {
      assert(cmapFiles.has(path) || pages.includes(path) || materials.has(path) || /^figures\/[a-z0-9-]+\.(?:svg|png|jpe?g|webp)$/.test(path) || /^(?:_astro\/[\w.-]+\.(?:css|m?js|woff2?|ttf)|compass\.svg)$/.test(path),
        'Unexpected public file: ' + path);
      files.add(path);
    }
  }
}
await inspect();
for(const path of cmapFiles)assert(files.has(path),'Missing '+path);
for (const file of pages) {
  const html = await readFile('dist/' + file, 'utf8');
  assert(!html.includes('katex-error'),'Invalid math in '+file);
  assert(!/<(?:img|picture)\b|\/art\//.test(html) || /^courses\/[^/]+\/[^/]+\/index.html$/.test(file), 'Unexpected imagery in ' + file);
  assert.equal(html.match(/<h1\b/g)?.length, 1, file);
  for (const [,url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
    const path = decodeURIComponent(url.slice(1).split(/[?#]/)[0]);
    assert(files.has(!path || path.endsWith('/') ? path+'index.html' : path), file+' links to '+url);
  }
}
console.log('Verified '+pages.length+' routes, local links and public file allowlist.');
