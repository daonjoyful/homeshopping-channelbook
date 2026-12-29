import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Static-first: all public pages, sitemap, robots, and schedule JSON are pre-rendered
  // and served directly by Cloudflare Pages CDN with ZERO Workers invocations!
  // Only /admin and /api/admin/* opt into on-demand server execution (prerender = false).
  output: 'static',
  adapter: cloudflare({
    platformProxy: {
      enabled: true,
    },
    imageService: 'passthrough',
    sessionKVBindingName: 'HOMESHOPPING_KV',
  }),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: import.meta.env.PROD
        ? {
            'react-dom/server': 'react-dom/server.edge',
          }
        : undefined,
    },
  },
});
