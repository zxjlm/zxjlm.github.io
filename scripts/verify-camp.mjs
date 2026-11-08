import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4860/');
const at = path => new URL(path, base).href;
const publicPosts = JSON.parse(await readFile('dist/search-index.json', 'utf8'));
const published = new Set(publicPosts.map(post => post.href));
const newest = publicPosts.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(post => post.href);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
await context.addInitScript(() => localStorage.setItem('vueuse-color-scheme', localStorage.getItem('vueuse-color-scheme') || 'dark'));
await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
const page = await context.newPage();
const unexpected = [];
const errors = [];
let indexRequests = 0;
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
  if (/maplibre|\/styles\/(positron|fiord)/i.test(request.url())) unexpected.push(request.url());
  if (new URL(request.url()).pathname === '/search-index.json') indexRequests++;
});

try {
  await page.goto(at('/'));
  const bottle = page.getByRole('button', { name: '捞起漂流瓶，发现一篇随机旧文', exact: true });
  const letter = page.getByRole('dialog', { name: '漂流瓶中的旧文' });
  const pool = await page.locator('[data-drift-pool]').evaluate(el => JSON.parse(el.dataset.driftPool));
  assert.equal(indexRequests, 0, 'The bottle must not download the search index');
  assert.ok(pool.every(post => published.has(post.href) && !newest.includes(post.href)), 'Only published older articles belong in bottles');
  const scrollBefore = await page.evaluate(() => scrollY);
  await bottle.click();
  await letter.waitFor();
  const drawn = new Set();
  for (let i = 0; i < Math.min(pool.length, 12); i++) {
    const href = await letter.getByRole('link', { name: '打开这篇手记' }).getAttribute('href');
    assert.ok(published.has(href));
    assert.ok(!drawn.has(href), 'Draws must not repeat until the pool is exhausted');
    drawn.add(href);
    assert.ok((await letter.locator('[data-letter-title]').innerText()).trim());
    if (i < Math.min(pool.length, 12) - 1) await letter.getByRole('button', { name: '再捞一封' }).click();
  }
  await letter.getByRole('button', { name: '收起来信' }).press('Escape');
  await letter.waitFor({ state: 'hidden' });
  assert.ok(await bottle.evaluate(el => document.activeElement === el), 'Closing returns focus to the bottle');
  assert.equal(await page.evaluate(() => scrollY), scrollBefore, 'Opening a letter must not shift the campsite');

  await page.getByRole('button', { name: '收起营火，迎接白昼' }).click();
  assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('vueuse-color-scheme')), 'light');
  await page.getByRole('button', { name: '切换明暗主题' }).click();
  await page.getByRole('button', { name: '收起营火，迎接白昼' }).waitFor();
  await page.reload();
  assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), true);

  await page.getByRole('link', { name: /打开游戏摄影陈列柜/ }).click();
  await page.getByRole('heading', { name: '游戏摄影陈列柜', exact: true }).waitFor();
  assert.equal(new URL(page.url()).hash, '#game-photography');
  await page.getByRole('link', { name: '走进 地平线 的游戏摄影相册' }).click();
  await page.getByText('游戏内摄影 · 地平线', { exact: true }).waitFor();
  const dates = page.locator('.album-dates');
  assert.match(await dates.innerText(), /拍摄[\s\S]*2026年6月1日[\s\S]*发布[\s\S]*2026年7月9日/);

  assert.equal((await page.goto(at('/lost-in-the-woods-for-camp-check'))).status(), 404);
  await page.getByRole('heading', { name: /这条路，\s*还没有留下足迹。/ }).waitFor();
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
  await page.getByRole('button', { name: '捞起漂流瓶，发现一篇随机旧文' }).click();
  await letter.waitFor();
  const chosen = letter.getByRole('link', { name: '打开这篇手记' });
  const href = await chosen.getAttribute('href');
  await chosen.click();
  await page.waitForURL(at(href));
  await page.locator('#article-content').waitFor();
  await page.goto(at('/lost-in-the-woods-for-camp-check'));
  await page.getByRole('searchbox', { name: '还记得要找的关键词吗？' }).fill('Cloudflare');
  await page.getByRole('button', { name: '寻找手记 →' }).click();
  await page.locator('#article-search-results mark').first().waitFor();
  const marks = await page.locator('#article-search-results mark').allTextContents();
  assert.ok(marks.length >= 2 && marks.every(text => text.toLowerCase() === 'cloudflare'));
  assert.equal(indexRequests, 1);
  assert.deepEqual(unexpected, [], 'The campsite must not load map resources');
  assert.deepEqual(errors, []);
  console.log('Camp: published-only nonrepeating bottles, focus/scroll, shared persisted theme, game cabinet, capture/publication dates, 404 recovery, search highlights and map isolation passed.');
} finally {
  await browser.close();
}
