# Decisions

## Cloudflare Pages architecture
- The app stays a Next.js 16 project for local development. Cloudflare Pages cannot run the full-stack Next server, so `npm run build:pages` sets `CF_PAGES_EXPORT=1` and produces a static export in `out/`.
- Pages Functions in `functions/api/cinebox/[[path]].ts` serve `/api/cinebox/*` using the shared handler in `src/lib/api.ts`; the Next route handlers wrap the same handler.
- Title and watch routes use query parameters: `/title?mediaType=movie&id=123` and `/watch?mediaType=movie&id=123`. Legacy `/title/:mediaType/:id` and `/watch/:mediaType/:id` paths redirect through `public/_redirects`.
- The Pages project is `cinebox-app` (`cinebox-app.pages.dev`), configured in `wrangler.jsonc`.
- Deploy with `npx wrangler pages deploy out --project-name cinebox-app --branch main` after `CLOUDFLARE_API_TOKEN` is available.
- For local Pages verification, run `npx wrangler pages dev out --port 8788 --binding LOCAL_API_ORIGIN=http://127.0.0.1:3000`; this binding is local-only and is not set in production.
