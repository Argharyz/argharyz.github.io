import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const pages = ['index.html','courses/index.html','disciplines/index.html','library/index.html','journal/index.html','about/index.html'];
for(const file of await readdir('src/data/courses')){
  if(/^[a-z0-9-]+\.json$/.test(file) && JSON.parse(await readFile('src/data/courses/'+file,'utf8')).public===true)
    pages.push('courses/'+file.slice(0,-5)+'/index.html');
}
const files = new Set();
async function inspect(rel = '') {
  for (const entry of await readdir('dist/' + rel, {withFileTypes:true})) {
    const path = rel + entry.name;
    assert(!entry.isSymbolicLink(), 'Unexpected symlink ' + path);
    if (entry.isDirectory()) await inspect(path + '/');
    else {
      assert(pages.includes(path) || /^(?:_astro\/[\w.-]+\.(?:css|js|woff2)|compass\.svg)$/.test(path),
        'Unexpected public file: ' + path);
      files.add(path);
    }
  }
}
await inspect();
for (const file of pages) {
  const html = await readFile('dist/' + file, 'utf8');
  assert(!/<(?:img|picture)\b|\/art\//.test(html), 'Unexpected imagery in ' + file);
  assert.equal(html.match(/<h1\b/g)?.length, 1, file);
  for (const [,url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
    const path = url.slice(1).split(/[?#]/)[0];
    assert(files.has(!path || path.endsWith('/') ? path+'index.html' : path), file+' links to '+url);
  }
}
console.log('Verified '+pages.length+' routes, local links and public file allowlist.');
