import { firefox } from '@playwright/test';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { access } from 'node:fs/promises';

// Use the same Firefox binary as the suite, even if MCP bundles a different Playwright.
const executable = firefox.executablePath();
await access(executable);
const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('@playwright/mcp/package.json')), 'cli.js');
process.argv = [process.execPath, cli, '--browser', 'firefox', '--executable-path', executable,
  '--headless', '--isolated'];
await import(pathToFileURL(cli).href);
