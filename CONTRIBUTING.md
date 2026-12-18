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
     "id": "mytool",          // unique, lowercase, letters/digits/hyphens only (used as API path + bookmark key)
     "title": "My Tool",
     "url": "https://mytool.com",
     "category": "Developer Tools",  // one of: Cloud & Hosting, AI Tools, Developer Tools, APIs,
                                      // Productivity, Design, Freebies, GitHub Repos, Agentic Skills
     "description": "What the free tier actually gives you — specific numbers beat adjectives.",
     "tags": ["dev-tools"],
     "price": "Free"          // Free | Freemium | Paid
   }
   ```

   Keep descriptions to ~200 chars (they get truncated in the UI and API).

2. Regenerate everything that consumes `data.js` (the site loads the split files, the API reads them too):

   ```bash
   npm run build   # = node split-data.js && node api.js
   ```

3. Run the checks:

   ```bash
   npm test
   ```

4. Submit the PR with `data.js` **and** the regenerated files (`data-*.min.js`, `api/`) changed together.

## Checks before you submit

- `id` doesn't already exist and is lowercase letters/digits/hyphens (grep `data.js`, or just run `npm test`)
- URL loads and actually offers what you claim
- Category and price match the tool
- `npm run build` ran cleanly and the diff in `api/` is sensible

## What maintainers do on merge

- Squash-merge
- Verify the new entry renders in the grid and in the chat assistant
- CI runs `npm test` (data integrity, API sync, links, placeholders) on every PR

## Questions

Open an issue, or find the maintainer via the links on the [About page](about.html).
