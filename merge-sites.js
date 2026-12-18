const fs = require('fs');

// Load existing
let txt = fs.readFileSync('/home/zelvior/ungated/data.js', 'utf8');
txt = txt.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
eval(txt);

const existing_sites = SITES;
const existing_ids = new Set(SITES.map(s => s.id));
const existing_urls = new Set(SITES.map(s => s.url));
console.log('Existing:', existing_sites.length);

// 1. Individual scraped sites
const scraped = [
    {"id":"ipoi-trademark","title":"IPOI Trademark Search","url":"https://www.ipoi.gov.ie/en/ip-search-tools/trademark-search/trade-mark-international-searching/","category":"Freebies","description":"Official Irish trademark search tool for international trademarks.","tags":["freebies","search"],"price":"Free"},
    {"id":"chrome-web-store","title":"Chrome Web Store","url":"https://chromewebstore.google.com","category":"Freebies","description":"Add new features to your browser and personalize your browsing experience.","tags":["freebies","extension"],"price":"Free"},
    {"id":"crunchbase","title":"Crunchbase","url":"https://www.crunchbase.com","category":"Freebies","description":"Discover private company data, funding insights, and AI-powered predictions.","tags":["freebies","startup"],"price":"Freemium"},
    {"id":"trustpilot","title":"Trustpilot","url":"https://www.trustpilot.com","category":"Freebies","description":"Verified customer reviews platform for businesses.","tags":["freebies","reviews"],"price":"Freemium"},
    {"id":"shopify-app-store","title":"Shopify App Store","url":"https://apps.shopify.com","category":"Freebies","description":"Customize your online store with Shopify-approved apps for marketing, design, fulfillment.","tags":["freebies","ecommerce"],"price":"Freemium"},
    {"id":"hacker-news","title":"Hacker News","url":"https://news.ycombinator.com","category":"Freebies","description":"Social news aggregator for tech and startups.","tags":["freebies","news"],"price":"Free"},
    {"id":"dzone","title":"DZone","url":"https://dzone.com","category":"Freebies","description":"Developer community with articles, guides, and trends.","tags":["freebies","developer"],"price":"Free"},
    {"id":"starter-story","title":"Starter Story","url":"https://starterstory.com","category":"Freebies","description":"Researched database of real, profitable businesses - explore, filter, export to ChatGPT.","tags":["freebies","startup"],"price":"Freemium"},
    {"id":"yourstory","title":"YourStory","url":"https://yourstory.com","category":"Freebies","description":"Media platform for Indian startups and entrepreneurs.","tags":["freebies","startup"],"price":"Free"},
    {"id":"hashnode","title":"Hashnode","url":"https://hashnode.com","category":"Freebies","description":"Blog platform that gets cited by ChatGPT, Google, Perplexity - free to start.","tags":["freebies","blog"],"price":"Freemium"},
    {"id":"indie-hackers","title":"Indie Hackers","url":"https://www.indiehackers.com","category":"Freebies","description":"Community of profitable indie founders sharing revenue, metrics, tactics.","tags":["freebies","startup"],"price":"Free"},
    {"id":"alternative-me","title":"Alternative.me","url":"https://alternative.me","category":"Freebies","description":"Find suitable software alternatives, reviews and comments.","tags":["freebies","alternative"],"price":"Free"},
    {"id":"stackshare","title":"StackShare","url":"https://stackshare.io","category":"Freebies","description":"Discover and compare tech stacks.","tags":["freebies","tech-stack"],"price":"Freemium"},
    {"id":"privacytools","title":"PrivacyTools.io","url":"https://privacytools.io","category":"Freebies","description":"Best privacy tools & software guide - reliable since 2015.","tags":["freebies","privacy"],"price":"Free"},
    {"id":"betalist","title":"BetaList","url":"https://betalist.com","category":"Freebies","description":"Discover and get early access to tomorrow's startups.","tags":["freebies","startup"],"price":"Free"},
    {"id":"failory","title":"Failory","url":"http://www.failory.com","category":"Freebies","description":"Learn from startup failures and successes in 5 min or less.","tags":["freebies","startup"],"price":"Free"},
    {"id":"taaft","title":"There's An AI For That","url":"https://taaft.com","category":"AI Tools","description":"Discover AI tools for any use case.","tags":["ai-tools","directory"],"price":"Free"},
    {"id":"trustmrr","title":"TrustMRR","url":"https://trustmrr.com","category":"Freebies","description":"Buy and sell SaaS startups with verified revenue metrics.","tags":["freebies","saas","marketplace"],"price":"Free"},
    {"id":"futuretools","title":"Future Tools","url":"https://futuretools.io","category":"AI Tools","description":"The pulse of AI - latest AI news, expert commentary, top tools, interviews.","tags":["ai-tools","news"],"price":"Free"},
    {"id":"uneed","title":"uneed","url":"https://uneed.com","category":"Freebies","description":"Curated product discovery platform.","tags":["freebies","product"],"price":"Free"},
    {"id":"tinylaunch","title":"TinyLaunch","url":"https://tinylaunch.com","category":"Freebies","description":"Product launch platform - get high-authority backlinks, badges, visibility.","tags":["freebies","launch"],"price":"Free"},
    {"id":"fazier","title":"Fazier","url":"https://fazier.com","category":"Freebies","description":"Discover tech startups and find your next favourite product daily.","tags":["freebies","discovery"],"price":"Free"},
    {"id":"wip","title":"WIP","url":"https://wip.com","category":"Freebies","description":"Caffeine pouches for founders.","tags":["freebies"],"price":"Paid"},
    {"id":"boringcashcow","title":"BoringCashCow","url":"https://boringcashcow.com","category":"AI Tools","description":"Boring businesses run by AI agents - landing pages, SEO, cold email.","tags":["ai-tools","automation"],"price":"Freemium"},
    {"id":"founderpass","title":"FounderPass","url":"https://founderpass.com","category":"Freebies","description":"$4M+ startup discounts and deals for founders.","tags":["freebies","discount"],"price":"Free"},
    {"id":"launchingnext","title":"Launching Next","url":"https://launchingnext.com","category":"Freebies","description":"Showcases the world's most promising new startups every day.","tags":["freebies","startup"],"price":"Free"},
    {"id":"tinystartups","title":"Tiny Startups","url":"https://tinystartups.com","category":"Freebies","description":"#1 startup launch platform & Product Hunt alternative for indie founders.","tags":["freebies","launch"],"price":"Free"},
    {"id":"microfounder","title":"MicroFounder","url":"https://microfounder.com","category":"Freebies","description":"Build a profitable microstartup as a solo developer.","tags":["freebies","solo"],"price":"Free"},
    {"id":"oss-gallery","title":"OSS Gallery","url":"https://oss.gallery","category":"Developer Tools","description":"Collection of open-source projects built with Dub.","tags":["developer-tools","open-source"],"price":"Free"},
    {"id":"internet-archive","title":"Internet Archive","url":"https://archive.org","category":"Freebies","description":"Digital library of free & borrowable texts, movies, music & Wayback Machine.","tags":["freebies","archive"],"price":"Free"},
    {"id":"gutenberg","title":"Project Gutenberg","url":"http://gutenberg.org","category":"Freebies","description":"60,000+ free eBooks in public domain.","tags":["freebies","ebook"],"price":"Free"},
    {"id":"pdfdrive","title":"PDF Drive","url":"https://www.pdfdrive.com","category":"Freebies","description":"Faster previews, personalized experience, free PDF downloads.","tags":["freebies","ebook"],"price":"Free"},
    {"id":"openculture","title":"Open Culture","url":"https://www.openculture.com","category":"Freebies","description":"Best free cultural & educational media - courses, audiobooks, textbooks, movies.","tags":["freebies","education"],"price":"Free"},
    {"id":"wolframalpha","title":"WolframAlpha","url":"https://www.wolframalpha.com","category":"Freebies","description":"Computational knowledge engine for math, science, engineering, linguistics.","tags":["freebies","compute"],"price":"Freemium"},
    {"id":"squoosh","title":"Squoosh","url":"https://squoosh.app","category":"Design","description":"Ultimate image optimizer - compress and compare codecs in browser.","tags":["design","image"],"price":"Free"},
    {"id":"removebg","title":"remove.bg","url":"https://remove.bg","category":"Design","description":"Remove image backgrounds automatically.","tags":["design","image"],"price":"Freemium"},
    {"id":"cleanup-pictures","title":"Cleanup.pictures","url":"https://cleanup.pictures","category":"Design","description":"Remove objects, people, text, defects from photos for free.","tags":["design","image"],"price":"Free"},
    {"id":"unscreen","title":"Unscreen","url":"https://unscreen.com","category":"Design","description":"Remove video backgrounds automatically.","tags":["design","video"],"price":"Freemium"},
    {"id":"carbon","title":"Carbon","url":"https://carbon.now.sh","category":"Developer Tools","description":"Create and share beautiful images of your source code.","tags":["developer-tools","code-image"],"price":"Free"},
    {"id":"ray-so","title":"ray.so","url":"https://ray.so","category":"Developer Tools","description":"Turn your code into beautiful images with syntax colors.","tags":["developer-tools","code-image"],"price":"Free"},
    {"id":"shots-so","title":"shots.so","url":"https://shots.so","category":"Design","description":"Free mockup generator - iPhone, Android, MacBook, browser frames, animated mockups.","tags":["design","mockup"],"price":"Free"},
    {"id":"smartmockups","title":"Smartmockups","url":"https://smartmockups.com","category":"Design","description":"Create product mockups in browser.","tags":["design","mockup"],"price":"Freemium"},
    {"id":"stripe","title":"Stripe","url":"https://stripe.com","category":"Developer Tools","description":"Financial infrastructure for payments, billing, money movement.","tags":["developer-tools","payments"],"price":"Freemium"},
    {"id":"pinecone","title":"Pinecone","url":"https://pinecone.io","category":"AI Tools","description":"Trusted AI knowledge company - vector database, Nexus, Marketplace.","tags":["ai-tools","vector-db"],"price":"Freemium"},
    {"id":"pocketbase","title":"PocketBase","url":"https://pocketbase.io","category":"Developer Tools","description":"Open source backend in 1 file: realtime DB, auth, file storage, admin dashboard.","tags":["developer-tools","backend"],"price":"Free"},
    {"id":"better-auth","title":"Better Auth","url":"https://better-auth.com","category":"Developer Tools","description":"Most comprehensive authentication framework.","tags":["developer-tools","auth"],"price":"Free"},
    {"id":"coolify","title":"Coolify","url":"https://coolify.io","category":"Developer Tools","description":"Self-hosting with superpowers - deploy apps, databases, 360+ services. Open-source Heroku alternative.","tags":["developer-tools","self-hosted"],"price":"Free"},
    {"id":"penpot","title":"Penpot","url":"https://penpot.app","category":"Design","description":"Open-source design platform for teams - design, code, AI workflows.","tags":["design","open-source"],"price":"Free"},
    {"id":"documenso","title":"Documenso","url":"https://documenso.com","category":"Developer Tools","description":"Open source DocuSign alternative - sign everywhere, workflows, templates.","tags":["developer-tools","esign"],"price":"Free"},
    {"id":"postmom","title":"Postmom","url":"https://postmom.com","category":"Developer Tools","description":"Email testing and debugging tool.","tags":["developer-tools","email"],"price":"Free"},
    {"id":"usend","title":"usend","url":"https://usend.app","category":"Developer Tools","description":"Email delivery and testing platform.","tags":["developer-tools","email"],"price":"Free"},
    {"id":"revenuecat","title":"RevenueCat","url":"https://revenuecat.com","category":"Developer Tools","description":"Power in-app purchases, manage customer data, grow revenue across platforms.","tags":["developer-tools","iap"],"price":"Freemium"},
    {"id":"nowpayments","title":"NOWPayments","url":"https://nowpayments.io","category":"Developer Tools","description":"Crypto payment gateway for Bitcoin, USDT, Ethereum and more.","tags":["developer-tools","crypto"],"price":"Free"},
    {"id":"sharetext","title":"ShareText","url":"https://sharetext.io","category":"Freebies","description":"Free online notepad & clipboard - paste text, get short link & QR. Markdown, syntax highlight.","tags":["freebies","clipboard"],"price":"Free"},
    {"id":"kelviq","title":"Kelviq","url":"https://kelviq.com","category":"Developer Tools","description":"Merchant of Record and Usage Billing for SaaS and AI.","tags":["developer-tools","billing"],"price":"Freemium"},
    {"id":"obscura","title":"Obscura","url":"https://obscura.xyz","category":"Developer Tools","description":"Developer productivity tools.","tags":["developer-tools"],"price":"Free"},
    {"id":"powerupstack","title":"PowerUpStack","url":"https://powerupstack.com","category":"Cloud & Hosting","description":"Host game servers with per-second billing, monthly cap, auto-backups, DDoS protection.","tags":["cloud-hosting","gaming"],"price":"Freemium"},
    {"id":"cloudflare-d1","title":"Cloudflare D1","url":"https://developers.cloudflare.com/d1/","category":"Cloud & Hosting","description":"Serverless SQL databases on Cloudflare's global network.","tags":["cloud-hosting","database"],"price":"Free"},
    {"id":"audityxe","title":"audityxe.xyz","url":"https://audityxe.xyz","category":"Freebies","description":"Personal project site.","tags":["freebies"],"price":"Free"},
    {"id":"zelvior-download-manager","title":"Zelvior Download Manager","url":"https://zelviordownloadmanager.vercel.app","category":"Freebies","description":"Download manager by Zelvior.","tags":["freebies","download"],"price":"Free"},
    {"id":"zplay","title":"ZPlay by Zelvior","url":"https://zplaybyzelvior.vercel.app","category":"Freebies","description":"Music player by Zelvior.","tags":["freebies","music"],"price":"Free"},
    {"id":"llmharbor","title":"LLM Harbor","url":"https://llmharbor.vercel.app","category":"AI Tools","description":"LLM playground by Zelvior.","tags":["ai-tools","playground"],"price":"Free"},
    {"id":"freedroptext","title":"FreeDropText","url":"https://freedroptext.vercel.app","category":"Freebies","description":"Free text sharing by Zelvior.","tags":["freebies","text"],"price":"Free"},
    {"id":"zdevkit","title":"ZDevKit","url":"https://zdevkit.vercel.app","category":"Developer Tools","description":"Developer toolkit by Zelvior.","tags":["developer-tools"],"price":"Free"},
    {"id":"upstash","title":"Upstash","url":"https://upstash.com","category":"Cloud & Hosting","description":"Serverless Redis, Kafka, QStash for queues/schedules.","tags":["cloud-hosting","redis","kafka"],"price":"Freemium"},
    {"id":"onesignal","title":"OneSignal","url":"https://onesignal.com","category":"Developer Tools","description":"Push notifications, email, SMS, in-app messaging.","tags":["developer-tools","notifications"],"price":"Freemium"},
    {"id":"neon","title":"Neon","url":"https://neon.com","category":"Cloud & Hosting","description":"Serverless Postgres with branching, autoscaling.","tags":["cloud-hosting","postgres"],"price":"Freemium"},
];

// Add scraped
let sources = [];
for (const s of scraped) {
    if (!existing_urls.has(s.url)) {
        sources.push(s);
    }
}
console.log('Scraped new:', sources.length);

// 2. GitHub repos from data.txt
const github_repos = [
    ["pierridotite/mobile-agent-testers", "Mobile Agent Testers", "Cloud & Hosting", "Test mobile agents in the cloud."],
    ["DavidHDev/react-bits", "React Bits", "Developer Tools", "Collection of React patterns, techniques, tips & tricks."],
    ["ibelick/motion-primitives", "Motion Primitives", "Developer Tools", "UI animation primitives for React."],
    ["twentyhq/twenty", "Twenty CRM", "Productivity", "Open-source CRM alternative to Salesforce."],
    ["reacherhq/check-if-email-exists", "Check If Email Exists", "Developer Tools", "Email verification API & tool."],
    ["gitroomhq/postiz-app", "Postiz", "Productivity", "Open-source social media scheduling tool."],
    ["dittofeed/dittofeed", "Dittofeed", "Developer Tools", "Open-source customer engagement platform."],
    ["arcjet/arcjet-js", "Arcjet", "Developer Tools", "Security SDK for rate limiting, bot detection, email validation."],
    ["Infisical/infisical", "Infisical", "Developer Tools", "Open-source secret management platform."],
    ["openstatusHQ/openstatus", "OpenStatus", "Developer Tools", "Open-source uptime monitoring & status pages."],
    ["triggerdotdev/trigger.dev", "Trigger.dev", "Developer Tools", "Open-source background jobs framework."],
    ["HM-dev3/liquid-glass", "Liquid Glass", "Design", "Liquid glass effect components."],
    ["DigitalPlatDev/FreeDomain", "FreeDomain", "Cloud & Hosting", "List of free domain providers."],
    ["nevercode-in/FreeDomains", "FreeDomains", "Cloud & Hosting", "Curated list of free domains."],
    ["devrobinop/Inapp-update", "In-App Update", "Developer Tools", "Android in-app update library."],
    ["ultraworkers/claw-code", "Claw Code", "Developer Tools", "Code analysis tool."],
];
for (const [ownerRepo, name, cat, desc] of github_repos) {
    const rid = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32);
    const url = "https://github.com/" + ownerRepo;
    if (!existing_urls.has(url)) {
        sources.push({"id": rid, "title": name, "url": url, "category": cat, "description": desc, "tags": [cat.toLowerCase().replace(' ', '-')], "price": "Free"});
    }
}
console.log('After GitHub:', sources.length);

// 3. Repo lists
const listFiles = [
    ["/tmp/repos_md8.json", "Developer Tools"],
    ["/tmp/repos_githundred.json", "Developer Tools"],
    ["/tmp/repos_furthir.json", "Developer Tools"],
];
for (const [fname, cat] of listFiles) {
    try {
        const items = JSON.parse(fs.readFileSync(fname, "utf8"));
        for (const it of items) {
            const url = it.url || it.repo;
            if (!existing_urls.has(url)) {
                const repoName = (it.name || it.repo.split("/").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 32);
                const title = it.name || it.repo.split("/").pop() || "";
                const desc = it.desc || "GitHub repository: " + it.repo;
                sources.push({"id": repoName, "title": title, "url": url, "category": cat, "description": desc, "tags": [cat.toLowerCase().replace(" ", "-"), "github"], "price": "Free"});
            }
        }
    } catch (e) {
        console.log("Error reading", fname, e.message);
    }
}
console.log('After repo lists:', sources.length);

// 4. public-apis
const md = fs.readFileSync("/tmp/publicapis.md", "utf8");
const apis = [];
const regex = /\|\\s*\[([^\]]+)\]\((https?:\/\/[^)]+)\)\\s*\|\\s*([^|]+)\\s*\|\\s*([^|]*)\\s*\|\\s*([^|]*)\\s*\|\\s*([^|]*)\\s*\|/g;
let match;
while ((match = regex.exec(md)) !== null) {
    const name = match[1];
    const url = match[2];
    const desc = match[3].trim();
    const auth = match[4].trim();
    const https = match[5].trim();
    const cors = match[6].trim();
    if (url.startsWith("http") && !url.toLowerCase().includes("github")) {
        const rid = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 32);
        if (!existing_urls.has(url)) {
            const cat = (desc.toLowerCase().includes("ai") || desc.toLowerCase().includes("ml")) ? "AI Tools" : "Developer Tools";
            const price = (auth.toLowerCase() === "" || auth.toLowerCase() === "no" || auth.toLowerCase() === "no auth") ? "Free" : "Freemium";
            apis.push({"id": rid, "title": name, "url": url, "category": cat, "description": desc, "tags": ["api", "developer-tools"], "price": price});
        }
    }
}
console.log("Public APIs found:", apis.length);

// Combine all new
let allNew = sources.concat(apis);

// Dedup by URL
const newByUrl = {};
for (const s of allNew) {
    if (!newByUrl[s.url]) {
        newByUrl[s.url] = s;
    }
}
const uniqueNew = Object.values(newByUrl);
console.log("Total unique new:", uniqueNew.length);

// Merge
const allSites = existing_sites.concat(uniqueNew);
console.log("Total after merge:", allSites.length);

// Write back to data.js
const header = `/*
 * UNGATED — static database
 * Complete free-for.dev catalog (1,400+ free-tier services) plus key
 * it-tools.tech utilities, curated from their open-source repositories.
 *   - \`id\` is the unique IndexedDB bookmark key
 *   - \`category\` = topic (drives filter pills); \`price\` = Free | Freemium | Paid (drives price pills)
 *   - favicons are auto-fetched via Google's favicon service
 */
var SITES = `;

const output = header + JSON.stringify(allSites, null, " ") + ";";
fs.writeFileSync("/home/zelvior/ungated/data.js", output);
console.log("Written data.js");