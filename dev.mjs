import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requested = process.argv[2];
const services = requested ? [requested] : ['api', 'mcp', 'web'];
const valid = new Set(['api', 'mcp', 'web']);
for (const service of services) if (!valid.has(service)) throw new Error(`Unknown service ${service}. Use api, mcp, or web.`);
const built = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, stdio: 'inherit', env: process.env });
if (built.status !== 0) process.exit(built.status ?? 1);
const children = [];
const start = args => children.push(spawn(process.execPath, args, { cwd: root, stdio: 'inherit', env: process.env, shell: false }));
if (services.includes('api')) {
  start(['node_modules/typescript/bin/tsc', '-p', 'apps/api/tsconfig.json', '--watch', '--preserveWatchOutput']);
  start(['--watch', 'apps/api/dist/server.js']);
}
if (services.includes('mcp')) {
  start(['node_modules/typescript/bin/tsc', '-p', 'apps/mcp/tsconfig.json', '--watch', '--preserveWatchOutput']);
  start(['--watch', 'apps/mcp/dist/server.js']);
}
if (services.includes('web')) {
  start(['scripts/serve-web.mjs']);
  const webPath = path.join(root, 'apps/web');
  const watcher = fs.watch(webPath, { recursive: true }, (_event, fileName) => {
    if (!fileName || String(fileName).includes(`${path.sep}public${path.sep}`)) return;
    if (path.extname(String(fileName)) === '.tsx' || path.extname(String(fileName)) === '.ts' || path.extname(String(fileName)) === '.css' || path.basename(String(fileName)) === 'index.html') {
      clearTimeout(watcher.buildTimer);
      watcher.buildTimer = setTimeout(() => {
        const result = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, stdio: 'inherit', env: process.env });
        if (result.status !== 0) console.error('Frontend rebuild failed.');
      }, 250);
    }
  });
}
const stop = () => { for (const child of children) child.kill('SIGTERM'); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of children) child.on('exit', code => { if (code && code !== 0) { stop(); process.exitCode = code; } });