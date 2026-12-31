import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { remarkNotebookOutline } from './src/lib/remark-notebook-outline.mjs';
import { remarkBasePaths } from './src/lib/remark-base-paths.mjs';
import { BASE } from './src/lib/paths.ts';
import { ENTITIES } from './src/data/entities.ts';

export default defineConfig({
  output: 'static',
  site: 'https://spelucin.github.io',
  base: BASE,
  integrations: [
    mdx({
      remarkPlugins: [remarkMath, [remarkNotebookOutline, { entities: ENTITIES }], [remarkBasePaths, { base: BASE }]],
      rehypePlugins: [rehypeKatex],
    }),
    preact(),
    sitemap(),
  ],
  vite: {
    resolve: {
      dedupe: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime'],
    },
    optimizeDeps: {
      include: [
        '@astrojs/preact/client.js',
        '@astrojs/preact/client-dev.js',
        'preact',
        'preact/hooks',
        'preact/debug',
        'preact/devtools',
        'preact/jsx-runtime',
        'preact/jsx-dev-runtime',
        '@prefresh/core',
        '@prefresh/utils',
      ],
    },
  },
});
