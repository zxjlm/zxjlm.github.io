import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4860/');
const browser = await chromium.launch();
const article = '/posts/2026-06-28-migrate-github-to-cloudflare-pages';
const album = '/albums/7ce239de-a92b-4bd1-bbc7-a9fa2ed62074';
const imageBody = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#4f7e7a"/></svg>';
const fulfillImage = route => route.fulfill({ contentType: 'image/svg+xml', body: imageBody });
const at = path => new URL(path, base).href;

async function fixtureContext(options = {}, media = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === base.origin) return route.continue();
    if (route.request().resourceType() !== 'image') return route.abort();
    if (media.mode === 'all-error') return route.abort();
    if (route.request().url().includes('/originals/')) {
      if (media.mode === 'hold') { media.pending.push(route); return; }
      if (media.mode === 'error') return route.abort();
    }
    return fulfillImage(route);
  });
  return context;
}

async function openAlbum(context) {
  const page = await context.newPage();
  await page.goto(at(album));
  await page.locator('astro-island[component-url*="AlbumGallery"]:not([ssr])').waitFor({ state: 'attached' });
  await page.locator('.argus-album-grid__item').first().click();
  await page.getByRole('dialog', { name: '照片预览' }).waitFor();
  return page;
}

try {
  for (const width of [390, 1280]) {
    for (const theme of ['dark', 'light']) {
      const context = await fixtureContext({ viewport: { width, height: 844 } });
      await context.addInitScript(theme => localStorage.setItem('vueuse-color-scheme', theme), theme);
      const page = await context.newPage();
      await page.goto(at('/'));
      const positions = await page.locator('main').evaluate(() => ({
        latest: document.querySelector('#field-latest-title').getBoundingClientRect().top,
        gates: document.querySelector('#field-log-gates-title').getBoundingClientRect().top,
        albums: document.querySelector('#field-finds-title')?.getBoundingClientRect().top ?? Infinity,
      }));
      assert.ok(positions.latest < positions.gates && positions.latest < positions.albums, 'Latest articles should precede category and album cards');
      await page.goto(at(article));
      const toc = page.locator('.field-post__toc-details');
      assert.equal(await toc.evaluate(el => el.open), width > 860);
      assert.equal(await page.locator('.field-ai-disclosure').evaluate(el => el.open), false);
      assert.match(await page.locator('.field-post__meta').innerText(), /作者 harumonia/);
      if (width === 390) {
        assert.ok((await page.locator('#article-content').boundingBox()).y < 844, 'Mobile readers should reach the article within the first viewport');
        await toc.locator('summary').press('Enter');
      }
      assert.ok(await page.getByRole('navigation', { name: '文章目录' }).isVisible());
      assert.equal(await page.locator('.field-post__toc-link').first().evaluate(el => getComputedStyle(el).fontSize), '15px');
      assert.equal(await page.locator('.field-post__meta').evaluate(el => getComputedStyle(el).fontSize), '13px');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Article must not overflow horizontally');
      await page.locator('.field-ai-disclosure summary').press('Enter');
      assert.ok(await page.locator('.field-ai-disclosure ol').isVisible());
      await page.getByRole('navigation', { name: '文章目录' }).getByRole('link').first().click();
      assert.ok(new URL(page.url()).hash);
      if (width === 1280) {
        const links = page.locator('.field-post__toc-link');
        const current = page.locator('.field-post__toc-link[aria-current="location"]');
        const middle = Math.floor(await links.count() / 2);
        const middleHash = await links.nth(middle).evaluate(el => el.hash);
        const expectCurrent = async hash => {
          await page.waitForFunction(hash => {
            const active = document.querySelectorAll('.field-post__toc-link[aria-current="location"]');
            return active.length === 1 && active[0].hash === hash;
          }, hash);
        };
        await links.nth(middle).click();
        await expectCurrent(middleHash);
        const activeStyle = await current.evaluate(el => ({
          color: getComputedStyle(el).color,
          marker: getComputedStyle(el).boxShadow,
        }));
        assert.notEqual(activeStyle.color, await links.first().evaluate(el => getComputedStyle(el).color));
        assert.notEqual(activeStyle.marker, 'none', 'Current chapter needs a non-color visual marker');
        const firstHash = await links.first().evaluate(el => el.hash);
        await page.evaluate(hash => {
          const heading = document.getElementById(decodeURIComponent(hash.slice(1)));
          window.scrollTo(0, heading.getBoundingClientRect().top + scrollY - 100);
        }, firstHash);
        await expectCurrent(firstHash);
        assert.ok(await current.evaluate(el => {
          const item = el.getBoundingClientRect();
          const panel = el.closest('nav').getBoundingClientRect();
          return item.top >= panel.top - 1 && item.bottom <= panel.bottom + 1;
        }), 'Current chapter should remain visible inside the TOC');
        assert.ok((await toc.boundingBox()).y >= 68, 'Desktop TOC should remain below the site navigation');
        await page.goto(at(article) + middleHash);
        await expectCurrent(middleHash);
        await page.goto(at('/posts/2026-07-14-vps-proxy'));
        const codeStyles = await page.locator('#article-content').evaluate(el => {
          const inline = getComputedStyle(el.querySelector('p code'));
          const block = getComputedStyle(el.querySelector('pre code'));
          return { inlineFont: inline.fontFamily, inlineSize: parseFloat(inline.fontSize), blockFont: block.fontFamily, blockSize: parseFloat(block.fontSize) };
        });
        assert.doesNotMatch(codeStyles.inlineFont + codeStyles.blockFont, /Departure Mono|Cubic 11/);
        assert.ok(codeStyles.inlineSize >= 15 && codeStyles.blockSize >= 15, 'Code should use readable sizes');
        assert.match(await page.locator('.field-kicker').first().evaluate(el => getComputedStyle(el).fontFamily), /Departure Mono/, 'Short decorative labels should retain pixel lettering');
      }
      await context.close();
    }
  }

  const staticContext = await fixtureContext({ javaScriptEnabled: false });
  const staticPage = await staticContext.newPage();
  await staticPage.goto(at(article));
  await staticPage.locator('.field-post__toc-details summary').click();
  assert.ok(await staticPage.getByRole('navigation', { name: '文章目录' }).isVisible());
  await staticPage.locator('.field-ai-disclosure summary').click();
  assert.ok(await staticPage.locator('.field-ai-disclosure ol').isVisible());
  await staticContext.close();
  console.log('[priority UX] Homepage order, mobile reading height, both themes, readable metadata/TOC, keyboard and no-JS disclosure passed.');

  const media = { mode: 'hold', pending: [] };
  const context = await fixtureContext({}, media);
  // Control timers so timeout/reset behavior is checked without real 12-second sleeps.
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(at(album));
  await page.locator('astro-island[component-url*="AlbumGallery"]:not([ssr])').waitFor({ state: 'attached' });
  const trigger = page.locator('.argus-album-grid__item').first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '照片预览' });
  await dialog.getByRole('status').filter({ hasText: '正在加载照片' }).waitFor();
  await dialog.locator('.argus-lightbox__thumbnail--ready').waitFor();
  await page.clock.fastForward(12001);
  await dialog.getByRole('status').filter({ hasText: '加载时间较长' }).waitFor();
  await page.keyboard.press('ArrowRight');
  await dialog.getByRole('status').filter({ hasText: '正在加载照片' }).waitFor();
  // A previous photo finishing must not clear the next photo's waiting state.
  const pendingFirst = media.pending.shift();
  assert.ok(pendingFirst, 'The original image request should still be pending');
  await fulfillImage(pendingFirst);
  assert.match(await dialog.getByRole('status').innerText(), /正在加载照片/);
  await page.clock.fastForward(12001);
  await dialog.getByRole('button', { name: '重试加载照片' }).waitFor();
  media.mode = 'success';
  await dialog.getByRole('button', { name: '重试加载照片' }).click();
  // A browser may reuse the in-flight same-URL request after a retry.
  for (const route of media.pending.splice(0)) await fulfillImage(route).catch(() => {});
  await dialog.locator('.argus-lightbox__photo--ready').waitFor();
  assert.equal(await dialog.getByRole('status').count(), 0);
  assert.ok(await dialog.locator('.argus-lightbox__close').evaluate(el => el === document.activeElement));
  await page.clock.fastForward(20000);
  assert.equal(await dialog.getByRole('status').count(), 0, 'Completed loads must cancel their timeout');
  await page.keyboard.press('Escape');
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
  await context.close();

  for (const mode of ['error', 'all-error']) {
    const failure = { mode };
    const failureContext = await fixtureContext({}, failure);
    const failurePage = await openAlbum(failureContext);
    const failureDialog = failurePage.getByRole('dialog', { name: '照片预览' });
    await failureDialog.getByRole('status').filter({ hasText: mode === 'error' ? '当前显示缩略图' : '暂时无法加载' }).waitFor();
    failure.mode = 'success';
    await failureDialog.getByRole('button', { name: '重试加载照片' }).click();
    await failureDialog.locator('.argus-lightbox__photo--ready').waitFor();
    assert.equal(await failureDialog.getByRole('status').count(), 0);
    await failurePage.keyboard.press('Escape');
    await failureContext.close();
  }
  console.log('[priority UX] Lightbox thumbnail, loading/timeout, switching during a pending request, retry, fallback, total failure, focus restoration and timer cleanup passed.');
} finally {
  await browser.close();
}
