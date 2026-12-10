# Hosting

designsystem.shinoda.studio is served by **Cloudflare Workers** (Shinoda account, Worker `design-system`). It moved from **Vercel** (team Shinoda, project `design-system`). Same setup as `Shinodastudio/scrapbook`.

**Status (2026-12-10): live on Cloudflare.** The Worker was renamed from `shinoda-design-system` to `design-system` (workers.dev subdomain `shinoda`); the old Worker is deleted. The Custom Domain is set in `wrangler.jsonc`. The Vercel project is kept, with its domain removed and Git disconnected, as a fallback. The removed Vercel DNS record is recorded in PR #23 and under Rolling back.

The npm package (`@shinodastudio/ds`, published to GitHub Packages by `publish.yml` on `v*` tags) is unaffected.

## How it is built

The catalogue is a Next.js static export (`output: 'export'`), so there is no server. `bun run cf:build` runs `next build`, which writes plain files to `out/`. The only build-time server work is `/implementation` reading `src/content/implementation/*` with `fs`, which happens during the build. The Worker has no script: Cloudflare serves `out/` as static assets and never runs code per request. So this is a plain static-assets Worker, not OpenNext.

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker `design-system`: `assets.directory = ./out`, real 404s via `out/404.html`, `workers.dev` and preview URLs, the (commented) custom domain |
| `public/_headers` | The `X-Robots-Tag` noindex, `Referrer-Policy: no-referrer` and `nosniff` headers that used to live in `next.config.ts` `headers()` (which does nothing under a static export), plus a year-long immutable cache on `/_next/static/*` |
| `.github/workflows/deploy-cloudflare.yml` | Builds and deploys |
| `src/app/robots.ts` | `dynamic = 'force-static'`, which a static export requires for it to be written to `out/robots.txt` |

Routing in `wrangler.jsonc`:

- `html_handling: auto-trailing-slash`: `/foo` serves `foo.html`, `/foo/` redirects to `/foo`.
- `not_found_handling: 404-page`: unknown paths get Next's exported 404 page with status 404. Not `single-page-application`, which would answer every bad URL with a 200 home page.

### Install and build

Vercel used its defaults (`bun install`, `next build`, Node 24) with no overrides. The custom part is in `package.json`: `bun install` runs the `prepare` script, which builds the npm library (`build:lib` → `dist/`). The site does not import `dist/`, but the workflow keeps the same install so the build matches Vercel's. It adds about a minute.

## Variables and secrets

Vercel had **no environment variables** on this project. Nothing to carry over, and no `NEXT_PUBLIC_*` repository variables are needed.

Repository **secrets**: `CLOUDFLARE_API_TOKEN` (Shinoda account, template "Edit Cloudflare Workers", plus Zone → DNS → Edit on `shinoda.studio` for the custom domain) and `CLOUDFLARE_ACCOUNT_ID`.

## Analytics

The site never had Vercel Analytics or Speed Insights installed, so nothing was replaced. It is a private, noindex reference. If visit counts are wanted later, turn on Cloudflare Web Analytics for the Worker in the dashboard (no code change for a proxied custom domain).

## How deploys work

GitHub Actions ([`deploy-cloudflare.yml`](../.github/workflows/deploy-cloudflare.yml)):

| Event | What happens |
| --- | --- |
| Push to `main` | Clean checkout, `bun install --frozen-lockfile`, `bun run cf:build`, `wrangler deploy`. Vercel also still deploys `main` until its Git is disconnected |
| Pull request | Same build, then `wrangler versions upload --preview-alias pr-<number>`. Not promoted; the URL is commented on the PR. Fork PRs are skipped |
| Manual | Actions → "Deploy to Cloudflare" → Run workflow |

A newer run for the same branch or PR cancels one in progress.

### Run it locally

```sh
bun run cf:build
bunx wrangler dev        # http://localhost:8787, serves out/ exactly as Cloudflare will
```

### Deploy by hand

```sh
export CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=…   # Shinoda account
bun run cf:deploy
```

## Cut-over

The `shinoda.studio` zone is on the Shinoda Cloudflare account, so this uses a Workers Custom Domain.

1. Set the repo secrets above, merge to `main`, and check the `workers.dev` URL (pages, a junk path returns 404, `curl -sI` shows `x-robots-tag`).
2. Delete the DNS record for `designsystem` in the `shinoda.studio` zone (the one pointing at Vercel). `wrangler deploy` refuses a custom domain that still has a record.
3. Uncomment `routes` in `wrangler.jsonc` and deploy (merge, or deploy by hand). Cloudflare creates the record and certificate.
4. Disconnect Git in Vercel → `design-system`. Keep the project for a week as the fallback, then remove it.

Check: `curl -sI https://designsystem.shinoda.studio` returns 200 with `server: cloudflare` and the `x-robots-tag` header, and a junk path returns 404.

## Rolling back

1. **Previous Worker version, seconds.** Dashboard → Workers → `design-system` → Deployments → an earlier version → Deploy. Or `bunx wrangler deployments list`, then `bunx wrangler rollback <version-id>`. Revert the bad commit too, or the next push redeploys it.
2. **Back to Vercel, a few minutes.** Comment `routes` out again and deploy (this detaches the custom domain), re-create Vercel's DNS record for `designsystem` (`CNAME designsystem → 43cad32e9d3798eb.vercel-dns-017.com`, DNS only), then in Vercel → `design-system` re-add the domain and reconnect Git.

## Access

- **Logs and versions:** Dashboard → Workers → `design-system`. Requests to static assets do not invoke a Worker, so there are no per-request logs; use Analytics on the Worker.
- **Deploys:** whoever can merge to `Shinodastudio/shinodadesignsystem` can ship.
- Vercel had SSO protection on its preview URLs. Cloudflare `workers.dev` and `pr-<n>` preview URLs are public (but noindex). Add Cloudflare Access on them if that matters.

## Costs

Static asset requests are free and unlimited on Workers, including the free plan. Only GitHub Actions minutes are spent per build.
