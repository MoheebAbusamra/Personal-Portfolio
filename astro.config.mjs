// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// The live address. Change it here and in public/robots.txt if the site moves to its own domain.
const SITE = 'https://moheebabusamra.abusamramoheeb.workers.dev';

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
