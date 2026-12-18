const fs = require('fs');

// Load existing
let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

const allSites = SITES;

// Define file groups by category with unique global variable names
const groups = [
  { file: 'data-core.min.js',    varName: 'SITES_CORE',    categories: ['Cloud & Hosting', 'Developer Tools', 'APIs', 'AI Tools', 'Design', 'Freebies', 'Productivity'] },
  { file: 'data-github.min.js',  varName: 'SITES_GITHUB',  categories: ['GitHub Repos'] },
  { file: 'data-agentic.min.js', varName: 'SITES_AGENTIC', categories: ['Agentic Skills'] },
];

const header = `/*
 * UNGATED — static database (split)
 * Auto-generated from data.js
 */
var `;

for (const { file, varName, categories } of groups) {
  const sites = allSites.filter(s => categories.includes(s.category));
  const content = header + varName + " = " + JSON.stringify(sites) + ";";
  fs.writeFileSync('/home/zelvior/ungated/' + file, content);
  console.log(file + ':', sites.length, 'sites');
}

console.log('Total:', allSites.length);