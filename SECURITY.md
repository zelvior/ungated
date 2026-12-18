# Security

Ungated is a **static site** — no server, no user accounts, no API keys, no write endpoints. The threat model is small, and most of it is contained to the browser.

## Threat model

| Surface | Risk | Mitigation in the code |
|---|---|---|
| Chat assistant (`chat.js`) | XSS from user text or fetched site content | All output is HTML-escaped; fetched `<title>`/`<meta>` is sanitized and length-capped; research mode only live-fetches catalog URLs from a whitelist; input capped at 400 chars; rate-limited to 1.2s |
| `data.js` (contributions) | Malicious URLs / descriptions | Contributors only; descriptions render as text nodes, not HTML; URLs are http/https-validated at render time; `npm test` enforces unique well-formed ids and valid URL/category/price shapes |
| Favicons | Third-party requests | Fetched via Google's favicon service; not rendered in an executable context |
| Bookmarks | Data loss | Stored locally in IndexedDB only — nothing ever leaves the browser |
| API (`/api/*.json`) | Injection into other apps | Pure data files, no script execution; consumers should still treat fetched data as untrusted |

## Reporting a vulnerability

- Open a **private** GitHub Security Advisory: `github.com/zelvior/ungated` → Security → Advisories.
- Or email the maintainer (see the [About page](about.html)) with the subject `Security: Ungated`.
- Please don't open a public issue with exploit details.

## Response

Static sites can't patch servers at 2am, but the source is public: I'll review, merge a fix, and re-deploy (or instruct you to, if the site is self-hosted). Response window: as fast as the next push to the repo.
