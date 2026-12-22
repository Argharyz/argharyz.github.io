# The Atlas of Knowledge

## Add a public course

Copy `src/data/courses/calculus.json` to a new file in the same directory. Use a stable lowercase name with letters, digits and hyphens. The filename becomes the course URL under `/courses/` and identifies its SVG seal. New names get a generated geometric seal automatically.

- Replace both titles, the summary and the file index.
- Choose a subject key from `src/data/catalog.ts`. Keep the year and term consistent with the other entries, for example `2026–27` and `Autumn`.
- Choose `Current`, `Planned` or `Archived`. The home page shows up to three current courses and three recently updated courses by ISO date.
- Set `sample` to indicate whether the course is illustrative. All seven initial courses are samples. Status and term describe the catalogue only.
- Only entries with `public` set to true are rendered. This repository itself is public. Keep private notes, PDFs, course files and personal study records outside it.

## Files

Store approved files in `static/materials/` or `static/figures/`. Add entries to the course JSON `files` array. For example:

```json
{"path":"materials/tangent.pdf","name":"切线与瞬时速度练习.pdf","category":"习题","updated":"2026-12-22"}
```

Paths may contain Chinese filenames. The optional display name becomes the download filename and must keep the extension. Use 笔记, 习题 or 其他资料. The size comes from the original file. Set updated to its actual revision date. Check git status, since PDFs and some other extensions are ignored by default. Only add a specific approved file. Do not enable wildcard publication of private formats.

## Markdown

Add public Markdown or trusted MDX to `src/notes/<course slug>/<url-key>.md` or `.mdx`. Use a stable lowercase ASCII URL key. The separate filename field supports Chinese display and download names. No chapter metadata or JSON file entry is needed.

```yaml
---
public: true
title: A missing point
filename: 极限与连续性.md
category: 笔记
updated: "2026-12-22"
---
```

The original file, including frontmatter, is downloadable. Only commit reviewed public content. MDX can execute code at build time. Use single dollar signs for inline math and lines of double dollar signs for display equations.

## Verify

Run `pnpm check`, `pnpm build`, `node scripts/reader.mjs`, `node scripts/atlas.mjs`, `node scripts/smoke.mjs` and `node scripts/motion.mjs`. Reader screenshots go to `.local/files/`. The upload button is disabled and has no network handler.
