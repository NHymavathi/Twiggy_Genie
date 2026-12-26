// Assembles the static menu browser: site/ plus the two datasets it reads.
import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), 'utf8'));
const out = new URL('dist/', import.meta.url);

// Descriptions are untrusted (some carry prompt-injection text), so they are not published.
const restaurants = read('restaurants.json').map(({ description, ...rest }) => rest);
const dishes = read('dishes.json');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(new URL('site/', import.meta.url), out, { recursive: true });
fs.writeFileSync(new URL('menu.json', out), JSON.stringify({ restaurants, dishes }));
console.info(`Built menu browser: ${restaurants.length} restaurants, ${dishes.length} dishes`);
