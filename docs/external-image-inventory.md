# External Image Inventory

This is the phase-two backlog for image acceleration. The first Cloudflare migration only optimizes assets served from this repository through Cloudflare Pages cache headers and optional Polish.

## Current local assets

- `public/images`: 7 PNG files, about 1.3 MB total.
- `public`: about 1.4 MB total, including favicons and PWA icons.
- Local paths under `/images/*` are now covered by long-lived immutable cache headers in `public/_headers`.

## External sources to prioritize

These sources appear in posts or site config and should be considered for migration to Cloudflare-managed image hosting later.

| Priority | Source | Why it matters | First action |
| --- | --- | --- | --- |
| P0 | `http://www.harumonia.top` and `http://harumonia.top` | Plain HTTP, legacy domain, likely broken or slow, many old travel/data-mining images. | Probe availability, download surviving images, migrate to R2 or Cloudflare Images, update Markdown links. |
| P0 | `harumona-blog.oss-cn-beijing.aliyuncs.com` URLs with `Expires=` | Old signed-looking query params and many historical article screenshots. | Verify whether query params still work; migrate high-value images first. |
| P1 | `typora-zxj.oss-cn-beijing.aliyuncs.com` | Plain HTTP in several articles, mixed-content risk under HTTPS. | Switch to HTTPS if valid, otherwise migrate. |
| P1 | `raw.githubusercontent.com` | GitHub raw is not an image CDN and can be slow or rate-limited. | Replace frequently viewed images with local/R2 copies. |
| P1 | `cdn.jsdelivr.net/gh/zxjlm/my-static-files` | CDN-backed but external to the site and outside Cloudflare cache control. | Keep initially; migrate if failures or latency show up. |
| P2 | `i.loli.net`, `tva1.sinaimg.cn`, `picgo-zxj.oss-cn-shanghai.aliyuncs.com` | Third-party image hosts with unknown retention and cache policy. | Sample availability before bulk migration. |
| P2 | `assets.leetcode-cn.com`, `ask-fd.zol-img.com.cn` | Small number of reference images from external sites. | Leave unless broken or important to a high-traffic article. |

## Suggested phase-two workflow

1. Generate a URL list from Markdown image syntax and `site.config.ts`.
2. Probe each URL for status, content type, content length, and final redirect target.
3. Download only reachable image assets that are either high priority or used by important posts.
4. Store migrated assets under a stable Cloudflare-managed origin, preferably R2 with a custom subdomain or Cloudflare Images if transformations are required.
5. Rewrite Markdown links in small batches and verify affected posts visually.

## Useful scan commands

```bash
rg -n '!\[|<img|https?://.*\.(png|jpe?g|webp|gif|svg)' pages site.config.ts
rg -o 'https?://[^ )>]+' pages site.config.ts | sed -E 's#^[^:]+:##; s#^https?://([^/?#]+).*#\1#' | sort | uniq -c | sort -nr
find public/images -type f -print0 | xargs -0 file
du -sh public public/images
```

Network probing should run outside this restricted sandbox, because it needs live access to the external hosts.
