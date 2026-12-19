# noskovfitness.com

Astro static site (launch page, coaching, blog, privacy, terms) served by Cloudflare Workers. A tiny Worker (`worker/index.ts`) handles the coaching form at `POST /api/coaching` and emails it through Google Workspace SMTP.

## Cloudflare (Workers & Pages > Create > Import a repository)

| Setting | Value |
| --- | --- |
| Repository | vadimnoskov/bodybyolga-website |
| Production branch | main |
| Root directory | `/` (repo root) |
| Build command | `pnpm install --frozen-lockfile --filter "@workspace/body-by-olga..." && pnpm --filter @workspace/body-by-olga run build` |
| Deploy command | `npx wrangler deploy --config artifacts/body-by-olga/wrangler.jsonc` |
| Non-production branch deploy command | `npx wrangler versions upload --config artifacts/body-by-olga/wrangler.jsonc` |

Secrets (Worker > Settings > Variables and Secrets, type Secret): `SMTP_USER` (sending Workspace address) and `SMTP_PASS` (its Google app password). Form emails go to `COACHING_TO` in `wrangler.jsonc`.

## Everyday edits

- Join button link, media address, contact email: `src/site.ts`.
- Blog posts: see `BLOG.md`.
- Family photo: add `public/images/family.jpg` and swap the placeholder box in `src/pages/index.astro` (search "family-photo").

## Local

```
pnpm install --filter "@workspace/body-by-olga..."
pnpm --filter @workspace/body-by-olga run dev        # Astro only
cd artifacts/body-by-olga && pnpm build && npx wrangler dev   # with the form Worker
```
