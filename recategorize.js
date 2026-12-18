const fs = require('fs');

let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

const sites = SITES;

let apiCount = 0, repoCount = 0;
for (const s of sites) {
    if (s.url.includes('github.com')) {
        s.category = 'GitHub Repos';
        if (!s.tags.includes('github')) s.tags.push('github');
        repoCount++;
    } else if (s.tags && s.tags.includes('api')) {
        s.category = 'APIs';
        apiCount++;
    }
}
console.log('APIs:', apiCount, 'GitHub Repos:', repoCount);

// Also update the header comment to reflect new categories
const header = `/*
 * UNGATED — static database
 * Complete free-for.dev catalog plus public-apis, GitHub repo lists,
 * and it-tools.tech utilities, curated from open-source repositories.
 *   - \`id\` is the unique IndexedDB bookmark key
 *   - \`category\` = topic (drives filter pills); \`price\` = Free | Freemium | Paid (drives price pills)
 *   - categories: Cloud & Hosting, AI Tools, Developer Tools, Productivity, Design, Freebies, APIs, GitHub Repos
 *   - favicons are auto-fetched via Google's favicon service
 */
var SITES = `;

const output = header + JSON.stringify(sites, null, ' ') + ';';
fs.writeFileSync('/home/zelvior/ungated/data.js', output);
console.log('Written data.js');
