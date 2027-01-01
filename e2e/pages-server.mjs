// Serves the production build the way GitHub Pages does: under /scrollwise/, with 404.html for unknown paths.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = 'dist/scrollwise/browser';
const BASE = '/scrollwise/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const send = (status, body, type) => response.writeHead(status, { 'Content-Type': type }).end(body);
  const path = pathname.startsWith(BASE) ? normalize(pathname.slice(BASE.length) || 'index.html') : '..';
  try {
    if (path.startsWith('..')) throw new Error('outside the site');
    send(200, await readFile(join(ROOT, path)), TYPES[extname(path)] ?? 'application/octet-stream');
  } catch {
    send(404, await readFile(join(ROOT, '404.html')), TYPES['.html']);
  }
}).listen(4300, 'localhost');
