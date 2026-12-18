/* UNGATED — static JSON API generator
 * Runs at build time:  node api.js
 * Reads split data files and writes api/ with one endpoint file per resource.
 * Deploy the api/ folder next to the site — works on any static host.
 */
const fs = require('fs');
const path = require('path');

// Load all three split data files
function loadDataFile(filename) {
  const content = fs.readFileSync(path.join(__dirname, filename), 'utf8');
  // Extract the array from: var SITES_XXX = [...];
  const match = content.match(/var SITES_\w+\s*=\s*(\[[\s\S]*\]);/);
  if (!match) throw new Error(`Could not parse ${filename}`);
  return eval(match[1]);
}

const allSites = [
  ...loadDataFile('data-core.min.js'),
  ...loadDataFile('data-github.min.js'),
  ...loadDataFile('data-agentic.min.js'),
];

// Deduplicate by URL
const seen = new Set();
const SITES = [];
for (const s of allSites) {
  if (!seen.has(s.url)) {
    seen.add(s.url);
    SITES.push(s);
  }
}

const outDir = path.join(__dirname, 'api');
fs.mkdirSync(outDir, { recursive: true });
for (const d of ['tools', 'tools/category']) fs.rmSync(path.join(outDir, d), { recursive: true, force: true });

function write(file, obj) {
  const p = path.join(outDir, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
}

const categories = [...new Set(SITES.map(s => s.category))];

write('index.json', {
  name: 'Ungated API',
  description: 'Static JSON directory of 1,400+ free-tier and open websites.',
  base: '/api',
  endpoints: {
    'GET /api/tools.json': 'All tools',
    'GET /api/tools/category/{slug}.json': 'Tools by category',
    'GET /api/tools/category/{slug}/{price}.json': 'Tools by category + price (Free | Freemium)',
    'GET /api/tools/{id}.json': 'Single tool by slug id',
    'GET /api/categories.json': 'Category names + counts',
    'GET /api/meta.json': 'API metadata',
  },
});

write('meta.json', {
  total: SITES.length,
  categories: categories.map(c => ({ name: c, slug: c.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, '-') })),
  prices: ['Free', 'Freemium'],
  generated: new Date().toISOString(),
  source: 'https://github.com/Zelvior-Labs/ungated',
});

write('categories.json', categories.map(c => ({
  name: c,
  slug: c.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, '-'),
  count: SITES.filter(s => s.category === c).length,
})));

write('tools.json', SITES);

for (const c of categories) {
  const slug = c.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, '-');
  const inCat = SITES.filter(s => s.category === c);
  write(`tools/category/${slug}.json`, inCat);
  for (const p of ['Free', 'Freemium']) {
    const inPrice = inCat.filter(s => s.price === p);
    if (inPrice.length) write(`tools/category/${slug}/${p.toLowerCase()}.json`, inPrice);
  }
}

for (const s of SITES) write(`tools/${s.id}.json`, s);
