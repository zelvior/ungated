const fs = require('fs');

// Load existing
let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

const existing_sites = SITES;
const existing_urls = new Set(SITES.map(s => s.url));
console.log('Existing:', existing_sites.length);

const md = fs.readFileSync('/tmp/publicapis.md', 'utf8');
const sections = md.split('### ');

const apis = [];

for (let si = 0; si < sections.length; si++) {
    const section = sections[si];
    if (!section.includes('API | Description | Auth | HTTPS | CORS')) {
        continue;
    }

    const regex = /\|\\s*\[([^\]]+)\]\((https?:\/\/[^)]+)\)\\s*\|\\s*([^|]+)\\s*\|\\s*([^|]*)\\s*\|\\s*([^|]*)\\s*\|\\s*([^|]*)\\s*\|/g;
    let match;
    let sectionCount = 0;
    while ((match = regex.exec(section)) !== null) {
        const name = match[1];
        const url = match[2];
        const desc = match[3].trim();
        const auth = match[4].trim();
        const https = match[5].trim();
        const cors = match[6].trim();

        if (!url.startsWith('http') || url.toLowerCase().includes('github') || url.includes('postman.com') || url.includes('god.gw.postman')) {
            continue;
        }

        const rid = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32);
        if (!existing_urls.has(url)) {
            const cat = (desc.toLowerCase().includes('ai') || desc.toLowerCase().includes('ml') || desc.toLowerCase().includes('machine learning')) ? 'AI Tools' : 'Developer Tools';
            const price = (auth.toLowerCase() === '' || auth.toLowerCase() === 'no' || auth.toLowerCase() === 'no auth') ? 'Free' : 'Freemium';
            apis.push({"id": rid, "title": name, "url": url, "category": cat, "description": desc, "tags": ["api", "developer-tools"], "price": price});
            sectionCount++;
        }
    }
    if (sectionCount > 0) {
        console.log('Section', si, 'added', sectionCount, 'APIs');
    }
}
console.log("Public APIs found:", apis.length);

// Dedup
const uniqueApis = {};
for (const a of apis) {
    if (!uniqueApis[a.url]) uniqueApis[a.url] = a;
}
console.log("Unique APIs:", Object.keys(uniqueApis).length);

// Merge
const allSites = existing_sites.concat(Object.values(uniqueApis));
console.log("Total after merge:", allSites.length);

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

const output = header + JSON.stringify(allSites, null, ' ') + ';';
fs.writeFileSync('/home/zelvior/ungated/data.js', output);
console.log('Written data.js');
