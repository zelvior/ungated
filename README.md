# Ungated

Stop gatekeeping. A free, open-source, **fully static** directory of 1,400+ hidden and gatekept websites — free-tier dev tools, AI platforms, design assets, and un-gated services. No sign-up, no paywall, no backend.

- **1,437 curated tools** across 6 categories (Cloud & Hosting, AI Tools, Developer Tools, Productivity, Design, Freebies)
- **Instant search + filters** (category, price, saved) running 100% client-side
- **Local chat assistant** — asks for tools, does "research" with live-fetch, no API keys, no network calls with your input
- **Bookmarks** persisted in IndexedDB, no account
- **Public JSON API** for developers (below)
- Zero dependencies. One `data.js`. Deploy to any static host.

## Files

| File | What it does |
|---|---|
| `index.html` / `about.html` | The two pages |
| `style.css` | Theme (all colors are CSS custom properties in `:root`) |
| `data.js` | The database: `var SITES = [...]` |
| `app.js` | UI: search, filter pills, card grid, bookmarks, Cmd+K command menu |
| `db.js` | IndexedDB wrapper for local bookmarks |
| `chat.js` | Offline chat assistant (intent scoring + whitelisted live-fetch) |
| `api.js` | Build script that generates the static JSON API |
| `api/` | Generated static API (regenerate after data changes) |

## Quick start

No build step for the site itself:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Regenerating the API

After editing `data.js`:

```bash
node api.js   # rewrites api/ (1,400+ JSON files)
```

## Developer API

Pure static JSON — works on GitHub Pages, Vercel, Cloudflare Pages, or a CDN. No keys, no rate limits, no CORS pain (same-origin, or fetch cross-origin).

Base: `https://<your-deploy-domain>/api/`

| Endpoint | Returns |
|---|---|
| `GET /api/index.json` | Endpoint documentation |
| `GET /api/meta.json` | Totals, category slugs, price values, generation date |
| `GET /api/categories.json` | `[{ name, slug, count }]` |
| `GET /api/tools.json` | All tools (1,437) |
| `GET /api/tools/category/{slug}.json` | Tools in a category, e.g. `/api/tools/category/ai-tools.json` |
| `GET /api/tools/category/{slug}/{price}.json` | Tools in category + price, e.g. `/developer-tools/free.json` |
| `GET /api/tools/{id}.json` | One tool by its `id`, e.g. `/api/tools/googlecolab.json` |

**Tool shape:**

```json
{
  "id": "googlecolab",
  "title": "Google Colab",
  "url": "https://colab.research.google.com/",
  "category": "AI Tools",
  "description": "...",
  "tags": ["ai-code"],
  "price": "Free"
}
```

**Example:**

```js
const cats = await fetch("https://<domain>/api/categories.json").then(r => r.json());
const freeAI = await fetch(`https://<domain>/api/tools/category/ai-tools/free.json`).then(r => r.json());
```

## Deploying

1. Replace every `ungated.example.com` with your real domain (search the repo for `TODO(SEO)` — hits `index.html`, `about.html`, `robots.txt`, `sitemap.xml`).
2. Run `node api.js`.
3. Upload everything. No server, no build pipeline.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE). Data in `data.js` curated from the open-source [free-for.dev](https://free-for.dev) and [it-tools.tech](https://it-tools.tech) catalogs.
