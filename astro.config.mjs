import mdx from '@astrojs/mdx';
import {unified} from '@astrojs/markdown-remark';
import math from 'remark-math';
import katex from 'rehype-katex';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations:[mdx()],
  markdown:{processor:unified({remarkPlugins:[math],rehypePlugins:[katex]})},
  site: 'https://argharyz.github.io',
  output: 'static',
  publicDir: './static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
