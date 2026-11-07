# Cloudflare Pages Deployment

This blog is deployed as a static Valaxy site on Cloudflare Pages.

## Pages project

- Deployment type: Pages Git integration
- Repository branch: `source`
- Root directory: `/`
- Build command: `pnpm run build`
- Build output directory: `dist`
- Node.js version: `22.16.0`
- pnpm version: `10.17.1`
- Custom domain: `blog.harumonia.moe`

Set these Cloudflare Pages environment variables for both production and preview unless a preview-specific override is needed:

```text
NODE_VERSION=22.16.0
PNPM_VERSION=10.17.1
```

The repository also includes `.node-version` with the same Node.js version so local and cloud builds stay aligned.

## Domain and DNS

Manage `blog.harumonia.moe` from Cloudflare Pages Custom Domains. The GitHub Pages `public/CNAME` file has been removed because the domain binding now lives in Cloudflare.

Before switching traffic, confirm:

- Cloudflare DNS hosts `harumonia.moe`.
- `blog.harumonia.moe` points to the Cloudflare Pages project.
- TLS is active for `https://blog.harumonia.moe`.
- Old GitHub Pages or Netlify production deploys are disabled after the Pages deployment is verified.

## Cache and image settings

Cloudflare Pages reads `public/_headers` after Valaxy copies it into `dist/`.

Repository cache policy:

- `/assets/*`, `/images/*`, favicons, and PWA icons use one-year immutable cache headers.
- `manifest.webmanifest` uses a short one-hour cache.
- feed files (`atom.xml`, `feed.xml`, and `feed.json`) use a short thirty-minute cache.
- `robots.txt` uses a one-day cache.

Cloudflare dashboard settings:

- Enable Brotli.
- Respect origin cache headers.
- Enable Polish lossless and WebP if the Cloudflare plan supports it.

No Worker, Wrangler deploy script, KV, R2, or Images binding is required for the first migration phase.

## Verification

Run in an environment with registry access:

```bash
pnpm install --frozen-lockfile
pnpm run build
```

After the first Pages preview deploy, verify:

- `/`, one recent post, `/archives/`, `/categories/`, `/tags/`, `/atom.xml`, and `/404.html`.
- Response headers with `curl -I` for `/assets/*`, `/images/*`, `/manifest.webmanifest`, `/atom.xml`, `/feed.xml`, `/feed.json`, and `/robots.txt`.
- Article images, RSS, search entry, and TLS on `https://blog.harumonia.moe`.
