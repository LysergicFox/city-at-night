// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Hosting (docs/DESIGN.md §11):
// - GitHub Pages serves this repo under a sub-path (/<repo>/). The deploy workflow
//   passes SITE_URL and BASE_PATH from actions/configure-pages.
// - Locally and on a future custom domain, base is '/'.
// Never hardcode a leading '/' in asset or link URLs: use url() from src/lib/url.ts.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  integrations: [react()],
});
