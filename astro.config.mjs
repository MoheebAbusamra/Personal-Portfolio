// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// PLACEHOLDER: swap for the real domain once Moheeb picks one.
const SITE = 'https://moheeb.pages.dev';

export default defineConfig({
  site: SITE,
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'file',
  },
  integrations: [react(), mdx(), sitemap({ filter: (page) => !/\/(404|503)$/.test(page) })],
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
});
