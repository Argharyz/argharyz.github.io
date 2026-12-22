# Archive administration

The public Pages site has no write credentials. The Worker serves a separate administrator form and same-origin API at https://argharyz-materials.argharyz-archive.workers.dev. Preview URLs are disabled. Do not put credentials in this repository, in Astro public variables, or in browser storage.

## Current deployment

Sign in with the owner GitHub account. The OAuth callback at /callback checks the numeric account ID. The owner session lasts one hour. Use the logout button on a shared device. GitHub App installation access is restricted to the single archive repository. Store CLIENT_ID, CLIENT_SECRET, APP_ID, APP_PRIVATE_KEY (PKCS#8), INSTALLATION_ID and SESSION_KEY only in Worker secrets. Rotate SESSION_KEY to expire all sessions. Leave ACCESS_ISSUER unset for GitHub login. If migrating hosts, change the origin in login.mjs, the GitHub App callback and the public Pages link together.

## Optional alternative using Cloudflare Access

1. Use a dedicated hostname on a Cloudflare zone that you control. Protect every path with a Cloudflare Access self-hosted application. Require the administrator's exact email and MFA at the identity provider. No bypass policies. Check account costs before creating anything.
2. Install a dedicated GitHub App on Argharyz/argharyz.github.io only. Give it repository Contents read/write and metadata read, with no workflow permission. Check whether main allows the App's commits. Use a test repository with a separate installation for integration testing before production.
3. Configure Worker secrets with Wrangler secret prompts for ACCESS_ISSUER (https://TEAM.cloudflareaccess.com with no final slash), ACCESS_AUD, ADMIN_EMAIL, APP_ID, INSTALLATION_ID and APP_PRIVATE_KEY (unencrypted PKCS#8 PEM, retained only in the server secret store). Keep local secrets out of version control. The Worker verifies the signed Access assertion and exact email independently of the edge policy.
4. Run pnpm install --frozen-lockfile and a Wrangler dry run with worker/wrangler.jsonc. Attach the protected custom hostname before enabling the service. Verify that anonymous users and non-admin identities cannot reach the API or form. Test an administrator session and concurrent updates on disposable data.
5. Set PUBLIC_ARCHIVE_ADMIN to the HTTPS origin without a trailing slash in the Pages build environment (pass a GitHub Actions repository variable through the build step). This value is only a link. No browser token is needed. Leave it unset until the protected service is working.

## Operations and recovery

The authoritative metadata for managed items is src/data/materials.json. Files added through legacy course JSON or note frontmatter still appear in the public list. Register them in the index to enable management. The base field maps a protected legacy asset to its overrides. Deleting a legacy item hides its row but retains its original public URL. Replacing it creates a separate upload. This does not revoke access to a previously published document.

The server creates UUID filenames in static/uploads and never accepts a target path. Maximum 20 MiB per file (20,971,520 bytes), plus up to 64 KiB of multipart overhead per request, UTF-8 for text, basic file signature checks for binary formats. These are not malware scans. New MDX uploads use the Markdown subset. The UI edits UTF-8 source for TXT, TeX, MD and MDX. Original SVGs are viewable, but uploading active SVG or HTML is disabled.

Each save uses GitHub createCommitOnBranch with an expected head and one atomic file change set. A conflict requires refreshing and reapplying the intended edit. On a timeout check the branch before retrying. Pages builds are asynchronous. If a build fails, the previous deployment stays live. Inspect the failed run, revert the specific material commit through GitHub and verify the next build. Reverting does not erase Git history. Do not upload confidential files.

Tests: node scripts/changes.mjs, node scripts/security.mjs and node scripts/admin-ui.mjs. These use test data and in-memory commits, never production writes. Use node scripts/reader.mjs after pnpm build to exercise the public UI.
