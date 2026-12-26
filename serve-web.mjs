import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../apps/web/public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT ?? process.env.WEB_PORT ?? 5173);
http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  if (pathname.startsWith('/api/')) {
    const proxy = http.request({ hostname: '127.0.0.1', port: Number(process.env.API_PORT ?? 4000), path: request.url, method: request.method, headers: { ...request.headers, host: `127.0.0.1:${process.env.API_PORT ?? 4000}` } }, upstream => {
      response.writeHead(upstream.statusCode ?? 502, upstream.headers);
      upstream.pipe(response);
    });
    proxy.on('error', () => { if (!response.headersSent) response.writeHead(502, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: 'Commerce API is unavailable.' })); });
    request.pipe(proxy);
    return;
  }
  let file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(root)) { response.writeHead(403).end(); return; }
  if (!path.extname(file)) file = path.join(root, 'index.html');
  fs.readFile(file, (error, content) => {
    if (error) { response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(content);
  });
}).listen(port, '0.0.0.0', () => console.info(`Twiggy Genie web listening at http://localhost:${port}`));