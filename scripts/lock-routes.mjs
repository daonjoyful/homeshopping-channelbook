#!/usr/bin/env node
/**
 * Locks dist/_routes.json so Cloudflare Pages ONLY invokes Workers for /admin and /api/admin/*.
 * Every public page, asset, sitemap, robots, and even random 404 bot scans are served by CDN with 0 Worker invocations!
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const routesPath = path.resolve('dist/_routes.json');
const locked = {
  version: 1,
  include: ['/admin', '/admin/*', '/api/admin/*'],
  exclude: [],
};

await fs.writeFile(routesPath, JSON.stringify(locked, null, 2) + '\n', 'utf8');
console.log('[lock-routes] Locked dist/_routes.json to admin-only Worker routes (0 public Worker calls).');
