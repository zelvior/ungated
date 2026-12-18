const fs = require('fs');

let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

// SITES is now available from eval

// Deduplicate by URL: prefer non-github version
const byUrl = {};
for (const s of SITES) {
    if (!byUrl[s.url] || s.url.includes('github.com')) {
        byUrl[s.url] = s;
    }
}

// Now deduplicate by ID - for GitHub repos, add 'gh-' prefix if ID collision
const byId = {};
const deduped = [];
for (const s of Object.values(byUrl)) {
    let id = s.id;
    if (s.url.includes('github.com')) {
        if (byId[id]) {
            id = 'gh-' + id;
        }
    }
    if (!byId[id]) {
        byId[id] = true;
        deduped.push({...s, id});
    }
}

console.log('After dedupe:', deduped.length);

// Write back
const header = `/*
 * UNGATED — static database
 * Complete free-for.dev catalog (1,400+ free-tier services) plus key
 * it-tools.tech utilities, curated from their open-source repositories.
 *   - \`id\` is the unique IndexedDB bookmark key
 *   - \`category\` = topic (drives filter pills); \`price\` = Free | Freemium | Paid (drives price pills)
 *   - favicons are auto-fetched via Google's favicon service
 */
var SITES = `;

const output = header + JSON.stringify(deduped, null, ' ') + ';';
fs.writeFileSync('/home/zelvior/ungated/data.js', output);
console.log('Written data.js');