import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

export default defineConfig({
  output: 'static',
  integrations: [
    mdx({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
    preact(),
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
