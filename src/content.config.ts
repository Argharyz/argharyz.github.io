import {defineCollection} from 'astro:content';
import {glob} from 'astro/loaders';
import {z} from 'astro/zod';
export const collections={
  notes:defineCollection({
    loader:glob({base:'./src/notes',pattern:'*/*.{md,mdx}'}),
    schema:z.object({
      public:z.literal(true),title:z.string().min(1),filename:z.string().min(1).optional(),
      category:z.enum(['笔记','习题','其他资料']).default('笔记'),updated:z.iso.date()
    })
  })
};
