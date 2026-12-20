'use strict';
const { test, expect } = require('playwright/test');
const { mounts, poemUrl, gotoPoem, poemCount } = require('./helpers');

for (const mount of mounts) {
  test(`直达诗页并可返回首页：${mount}`, async ({ page }) => {
    await gotoPoem(page, mount);
    await expect(page.locator('.poem-heading h1')).toHaveText('咏鹅');
    await expect(page.locator('.line')).toHaveCount(4);
    await page.locator('.back').click();
    await expect(page.locator('.cards .card')).toHaveCount(poemCount);
  });
}

test('首页静音打开，不预载诗歌音频', async ({ page }) => {
  await page.goto('/lrx/');
  await expect(page.locator('.cards .card')).toHaveCount(poemCount);
  const audio = page.locator('#poem-audio');
  await expect(audio).toHaveCount(1);
  expect(await audio.evaluate((el) => el.paused)).toBe(true);
  expect(await audio.getAttribute('src')).toBeNull();
});

test('点卡片进入诗页，拼音默认收起', async ({ page }) => {
  await page.goto('/lrx/');
  await page.locator('.card').first().click();
  await expect(page.locator('.poem-heading h1')).toHaveText('咏鹅');
  await expect(page.locator('.poem-lines')).not.toHaveClass(/pinyin-open/);
});

test('未知诗号给出返回首页入口', async ({ page }) => {
  await page.goto('/lrx/#poem/not-found');
  await expect(page.locator('.message-box')).toBeVisible();
  await expect(page.locator('.message-box p')).toHaveText('没有找到这首诗。');
  await page.locator('.message-box [data-action="retry-home"]').click();
  await expect(page.locator('.cards .card')).toHaveCount(poemCount);
});

test('空诗单显示重试入口', async ({ page }) => {
  await page.route('**/content/catalog.json', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ poems: [] }) }),
  );
  await page.goto('/lrx/');
  await expect(page.locator('.message-box p')).toHaveText('还没有可以读的诗。');
  await expect(page.locator('.message-box [data-action="retry-home"]')).toBeVisible();
});

test('诗单加载失败后可重试', async ({ page }) => {
  let failed = false;
  await page.route('**/content/catalog.json', (route) => {
    if (!failed) {
      failed = true;
      return route.abort('failed');
    }
    return route.continue();
  });
  await page.goto('/lrx/');
  await expect(page.locator('.message-box p')).toHaveText('诗单没打开，再试一次。');
  await page.locator('.message-box [data-action="retry-home"]').click();
  await expect(page.locator('.cards .card')).toHaveCount(poemCount);
});

test('缺图仍保留诗名、替代文字与点读功能', async ({ page }) => {
  await page.route('**/images/scene.webp', (route) => route.abort('failed'));
  await gotoPoem(page, '/lrx/');
  await expect(page.locator('.scene')).toHaveClass(/image-failed/);
  await expect(page.locator('.poem-heading h1')).toHaveText('咏鹅');
  const line = page.locator('.line').first();
  await expect(line).toHaveAttribute('aria-label', /点读：/);
  await line.click();
  await expect(page.locator('.line.is-active').first()).toHaveCount(1);
});
