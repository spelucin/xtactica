import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const cuaderno = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/cuaderno' }),
  schema: z.object({
    chapterNumber: z.number().int().min(1).max(5),
    chapterCode: z.string(),
    chapterTitle: z.string(),
    sheetOrder: z.string(),
    title: z.string(),
    summary: z.string(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    metrics: z.array(z.string()).default([]),
    sources: z
      .array(
        z.object({
          type: z.enum(['data', 'theory']),
          label: z.string(),
          detail: z.string(),
          url: z.string().url().optional(),
        })
      )
      .min(1),
  }),
});

export const collections = { cuaderno };
