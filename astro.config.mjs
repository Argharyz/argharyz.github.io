import {assemble} from './scripts/assemble.mjs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import mdx from '@astrojs/mdx';
import {unified} from '@astrojs/markdown-remark';
import math from 'remark-math';
import katex from 'rehype-katex';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations:[mdx(),{name:'archive-parts',hooks:{
    'astro:build:done':async({dir})=>assemble(JSON.parse(await readFile('src/data/materials.json','utf8')),'.',fileURLToPath(dir))
  }}],
  markdown:{processor:unified({remarkPlugins:[math],rehypePlugins:[katex]})},
  site: 'https://argharyz.github.io',
  output: 'static',
  publicDir: './static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
