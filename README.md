# argharyz.github.io

## Firefox browser tests

Run `pnpm install --frozen-lockfile` followed by `pnpm firefox:install` to install only the Playwright Firefox runtime. Run `pnpm test:firefox` to build and test the archive headlessly. The suite checks the course reader and original downloads, particle movement and shape changes, navigation, uploads, OAuth and logout. Uploads use memory-backed storage and the OAuth provider is simulated.

The project MCP configuration starts `node scripts/firefox-mcp.mjs` from the repository root. It selects the same Firefox executable with `--browser firefox --headless --isolated`. The launcher fails if Firefox is missing. Use this launcher for MCP clients and keep new browser tests on Firefox.
