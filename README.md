# Ungated

Stop gatekeeping. A free, open-source, **fully static** directory of 5,000+ hidden and gatekept websites — free-tier dev tools, AI platforms, design assets, and un-gated services. No sign-up, no paywall, no backend.

Live: **[freelyungated.vercel.app](https://freelyungated.vercel.app)**

- **5,054 curated tools** across 9 categories (Cloud & Hosting, AI Tools, Developer Tools, APIs, Productivity, Design, Freebies, GitHub Repos, Agentic Skills)
- **Instant search + filters** (category, price, saved) running 100% client-side
- **Local chat assistant** — IDF-ranked search over the whole catalog with typo tolerance, one-tap chips, context commands (`save 2`, `open 1`, `research it`, `more` / `back`, `X vs Y`, `alternatives to Figma`, `/stats`, `/random`, paste-a-URL), in-chat bookmarking, and whitelisted live-fetch "research" — no API keys, no network calls with your input
- **Bookmarks** persisted in IndexedDB, no account
- **Public JSON API** for developers (below)
- Zero runtime dependencies. One source-of-truth data file. Deploy to any static host.

## Files

| File | What it does |
|---|---|
| `index.html` | The catalog: hero search, filter sidebar, carousels, chat |
| `search.html` | Standalone search page (no sidebar) |
| `about.html` / `api.html` | About & links / API reference |
| `404.html` | Branded not-found page (served by Vercel) |
| `style.css` | Theme (all colors are CSS custom properties in `:root`) |
| `data.js` | **Source of truth**: the database (`var SITES = [...]`) |
| `data-core.min.js` / `data-github.min.js` / `data-agentic.min.js` | Generated split of `data.js` that the site loads (fault-tolerant: one failing file doesn't kill the page) |
| `split-data.js` | Regenerates the split files from `data.js` |
| `app.js` | UI: search, filter pills, carousels, bookmarks, Cmd+K command menu |
| `db.js` | IndexedDB wrapper for local bookmarks |
| `chat.js` | Offline chat assistant (IDF ranking, typo correction, context actions, chips, compare tables, whitelisted live-fetch) |
| `load-data.js` | Async loader that merges the split files into `window.SITES` |
| `api.js` | Build script that generates the static JSON API |
| `api/` | Generated static API (regenerate after data changes) |
| `tests/` | Zero-dependency test suite (`node --test`) |
| `vercel.json` | Vercel config: clean URLs (`/about`, `/api`), security headers |

## Quick start

No build step for the site itself:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Editing the data

`data.js` is the only file you edit. After changing it, regenerate everything the site and API consume:

```bash
npm run build   # = node split-data.js && node api.js
```

`split-data.js` rewrites the three `data-*.min.js` runtime files; `api.js` rewrites `api/`. Commit all of them together — `npm test` fails if they drift apart.

## Tests

```bash
npm test   # node --test — data integrity, API sync, links, placeholders, chat logic
```

Zero dependencies: only the Node built-in test runner (Node 18+).

## Regenerating only the API

```bash
node api.js   # rewrites api/ (5,000+ JSON files)
```

## Developer API

Pure static JSON — works on GitHub Pages, Vercel, Cloudflare Pages, or a CDN. No keys, no rate limits, no CORS pain (same-origin, or fetch cross-origin).

Base: `https://freelyungated.vercel.app/api/`

| Endpoint | Returns |
|---|---|
| `GET /api/index.json` | Endpoint documentation |
| `GET /api/meta.json` | Totals, category slugs, price values, generation date |
| `GET /api/categories.json` | `[{ name, slug, count }]` |
| `GET /api/tools.json` | All tools (5,054) |
| `GET /api/tools/category/{slug}.json` | Tools in a category, e.g. `/api/tools/category/ai-tools.json` |
| `GET /api/tools/category/{slug}/{price}.json` | Tools in category + price, e.g. `/api/tools/category/developer-tools/free.json` |
| `GET /api/tools/{id}.json` | One tool by its `id`, e.g. `/api/tools/googlecolab.json` |

**Tool shape:**

```json
{
  "id": "googlecolab",
  "title": "Google Colab",
  "url": "https://colab.research.google.com/",
  "category": "AI Tools",
  "description": "Free Jupyter Notebooks development environment.",
  "tags": ["cloud-hosting"],
  "price": "Free"
}
```

**Example:**

```js
const cats = await fetch("https://freelyungated.vercel.app/api/categories.json").then(r => r.json());
const freeAI = await fetch("https://freelyungated.vercel.app/api/tools/category/ai-tools/free.json").then(r => r.json());
```

## Deploying

The site is deployed at `https://freelyungated.vercel.app` via Vercel (see `vercel.json` for clean URLs + headers).

To self-host elsewhere:

1. If you use your own domain, replace `https://freelyungated.vercel.app` with it (search the repo — it appears in `index.html`, `about.html`, `search.html`, `api.html`, `404.html`, `robots.txt`, `sitemap.xml`, `README.md`).
2. Run `npm run build`.
3. Upload everything. No server, no build pipeline.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).
