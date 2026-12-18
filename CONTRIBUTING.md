# Contributing to Ungated

Thank you! Keep it simple: this project is a static directory, so a contribution is almost always **one line in `data.js`**.

## What we accept

- **New tools** that are genuinely free-tier or open (the whole point of Ungated)
- **Fixes** to URLs, descriptions, categories, or prices that are wrong
- **Removals** of dead, paywalled, or no-longer-free entries

We don't accept ads, affiliate links, or anything that requires sign-up to be usable.

## How to add a tool

1. Edit `data.js`. Each entry looks like this:

   ```js
   {
     "id": "mytool",          // unique, lowercase, no spaces (used as API path + bookmark key)
     "title": "My Tool",
     "url": "https://mytool.com",
     "category": "Developer Tools",  // one of: Cloud & Hosting, AI Tools, Developer Tools, Productivity, Design, Freebies
     "description": "What the free tier actually gives you — specific numbers beat adjectives.",
     "tags": ["dev-tools"],
     "price": "Free"          // Free | Freemium
   }
   ```

   Keep descriptions to ~200 chars (they get truncated in the UI and API).

2. Regenerate the API so it stays in sync:

   ```bash
   node api.js
   ```

3. Submit the PR with both files changed.

## Checks before you submit

- `id` doesn't already exist (grep `data.js`)
- URL loads and actually offers what you claim
- Category and price match the tool
- You ran `node api.js` and the diff in `api/` is sensible

## What maintainers do on merge

- Squash-merge
- Verify the new entry renders in the grid and in the chat assistant
- Update `api/meta.json` (handled by `node api.js`)
- Bump the changelog date in `api/meta.json`'s `generated` field

## Questions

Open an issue, or find the maintainer via the links on the [About page](about.html).
