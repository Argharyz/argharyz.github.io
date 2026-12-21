import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://argharyz.github.io',
  output: 'static',
  publicDir: './static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
