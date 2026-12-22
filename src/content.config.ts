import {defineCollection} from 'astro:content';
import {glob} from 'astro/loaders';
import {z} from 'astro/zod';
export const collections={
  notes:defineCollection({
    loader:glob({base:'./src/notes',pattern:'*/*.{md,mdx}'}),
    schema:z.object({
      public:z.literal(true),title:z.string().min(1),chapter:z.number().int().positive(),
      order:z.number().int().positive(),updated:z.iso.date()
    })
  })
};
