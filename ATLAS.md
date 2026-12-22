# The Atlas of Knowledge

## Add a public course

Copy `src/data/courses/calculus.json` to a new file in the same directory. Use a stable lowercase name with letters, digits and hyphens. The filename becomes the course URL under `/courses/` and identifies its SVG seal. New names get a generated geometric seal automatically.

- Replace both titles, the summary, the outline in `topics` and the opening question.
- Choose a subject key from `src/data/catalog.ts`. Keep the year and term consistent with the other entries, for example `2026–27` and `Autumn`.
- Choose `Current`, `Planned` or `Archived`. The home page shows up to three current courses and three recently updated courses by ISO date.
- Set `sample` to indicate whether the course is illustrative. All seven initial courses are samples. Status and term describe the catalogue only.
- Only entries with `public` set to true are rendered. This repository itself is public. Keep private notes, PDFs, course files and personal study records outside it.

## Publish a note

Create `src/notes/<course slug>/<note-name>.md` or `.mdx`. Use lowercase ASCII filenames with hyphens. Only commit reviewed public content. MDX can run code at build time, so only use trusted sources.

```yaml
---
public: true
title: A missing point
chapter: 1
order: 1
updated: "2026-12-22"
---
```

The chapter number is the one-based position in the course's topics array. Notes are ordered by chapter and then order. Keep topic names unique and stable because progress is saved by topic name in the reader's browser. When rearranging chapters, update the numbers in the notes.

Use H2 and H3 for the page index. Use a blockquote with a bold heading for a definition, theorem or proof. Write inline math between single dollar signs, display math between lines of double dollar signs. Use fenced code blocks with a language name for syntax highlighting. Place reviewed public diagrams in `static/figures/` and reference them with `![description](/figures/name.svg)`.

## Course materials

Add a PDF record to the course JSON resources array using the example in calculus.json. The id must match the basename of the PDF in `static/materials/`. Set tex to true only when the corresponding .tex file is available. Add an exact .gitignore exception for each approved public PDF. Keep build products, original private sources and unreviewed files outside the repository. Each note and course uses the same layout in src/layouts/Course.astro.

## Verify

Use `node scripts/reader.mjs` after building to test the reader, progress storage and download integrity. Run `pnpm check`, `pnpm build`, then `node scripts/atlas.mjs` with Chrome installed. The test serves local build files through Playwright and writes screenshots to the ignored directory `.local/phase2/`. Set `ARCHIVE_URL` to test a deployed site instead.
