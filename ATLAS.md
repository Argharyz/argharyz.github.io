# The Atlas of Knowledge

## Add a public course

Copy `src/data/courses/calculus.json` to a new file in the same directory. Use a stable lowercase name with letters, digits and hyphens. The filename becomes the course URL under `/courses/` and identifies its SVG seal. New names get a generated geometric seal automatically.

- Replace both titles, the summary, the outline in `topics` and the opening question.
- Choose a subject key from `src/data/catalog.ts`. Keep the year and term consistent with the other entries, for example `2026–27` and `Autumn`.
- Choose `Current`, `Planned` or `Archived`. The home page shows up to three current courses and three recently updated courses by ISO date.
- Set `sample` to indicate whether the course is illustrative. All seven initial courses are samples. Status and term describe the catalogue only.
- Only entries with `public` set to true are rendered. This repository itself is public. Keep private notes, PDFs, course files and personal study records outside it.

## Extension points

`src/data/catalog.ts` validates metadata at build time. Use the slug for future search records and for progress stored separately from public data. Optional `resources` entries take a `kind` of `markdown` or `pdf` and a stable public `id`. Readers and KaTeX processing can resolve these IDs later. No files are loaded by this field.

## Verify

Run `pnpm check`, `pnpm build`, then `node scripts/atlas.mjs` with Chrome installed. The test serves local build files through Playwright and writes screenshots to the ignored directory `.local/phase2/`. Set `ARCHIVE_URL` to test a deployed site instead.
