import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rollup } from 'rollup';
import commonjs from '@rollup/plugin-commonjs';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import replace from '@rollup/plugin-replace';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const project of ['apps/api', 'apps/mcp', 'apps/web']) {
  const compiler = path.join(root, 'node_modules/typescript/bin/tsc');
  const result = spawnSync(process.execPath, [compiler, '-p', `${project}/tsconfig.json`], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const webDirectory = path.join(root, 'apps/web');
const publicDirectory = path.join(webDirectory, 'public');
fs.mkdirSync(path.join(publicDirectory, 'assets'), { recursive: true });
const html = fs.readFileSync(path.join(webDirectory, 'index.html'), 'utf8')
  .replace("window.TWIGGY_API_URL = '';", `window.TWIGGY_API_URL = ${JSON.stringify(process.env.WEB_API_URL ?? '')};`);
fs.writeFileSync(path.join(publicDirectory, 'index.html'), html);
fs.copyFileSync(path.join(webDirectory, 'src/styles.css'), path.join(publicDirectory, 'styles.css'));
const bundle = await rollup({
  input: path.join(publicDirectory, 'ui/main.js'),
  plugins: [replace({ preventAssignment: true, 'process.env.NODE_ENV': JSON.stringify('production') }), nodeResolve({ browser: true }), commonjs()],
  onwarn(warning, warn) {
    if (warning.code !== 'CIRCULAR_DEPENDENCY') warn(warning);
  },
});
await bundle.write({ file: path.join(publicDirectory, 'assets/app.js'), format: 'es', sourcemap: true });
await bundle.close();
console.info('Built static Genie frontend to apps/web/public');