import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4860/');
const at = path => new URL(path, base).href;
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
  assert.equal(indexRequests, 0, 'The homepage must not eagerly download the search index');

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
  await page.getByRole('link', { name: '返回营地' }).click();
  await page.waitForURL(at('/'));
  await page.getByRole('heading', { name: 'Zaxon', exact: true }).waitFor();
  await page.goto(at('/lost-in-the-woods-for-camp-check'));
  await page.getByRole('searchbox', { name: '还记得要找的关键词吗？' }).fill('Cloudflare');
  await page.getByRole('button', { name: '寻找手记 →' }).click();
  await page.locator('#article-search-results mark').first().waitFor();
  const marks = await page.locator('#article-search-results mark').allTextContents();
  assert.ok(marks.length >= 2 && marks.every(text => text.toLowerCase() === 'cloudflare'));
  assert.equal(indexRequests, 1);
  assert.deepEqual(unexpected, [], 'The campsite must not load map resources');
  assert.deepEqual(errors, []);
  console.log('Camp: game cabinet, capture/publication dates, 404 recovery, search highlights and map isolation passed.');
} finally {
  await browser.close();
}
