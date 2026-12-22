import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  outputDir: '.local/playwright-results',
  use: { browserName: 'firefox', headless: true },
  projects: [{ name: 'firefox' }],
});
