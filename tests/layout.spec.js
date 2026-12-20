'use strict';
const { test, expect } = require('playwright/test');
const { poemUrl, gotoPoem, poemCount } = require('./helpers');

const WIDTHS = [360, 390, 430];

async function expectNoHorizontalOverflow(page) {
  const result = await page.evaluate(() => {
    return {
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    };
  });
  expect(result.scroll, `横向溢出 ${result.scroll} > ${result.client}`).toBeLessThanOrEqual(result.client);
}

test('首页在 360/390/430 竖屏无横向溢出且卡片可点', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/lrx/');
    await expect(page.locator('.cards .card')).toHaveCount(poemCount);
    await expectNoHorizontalOverflow(page);
    const box = await page.locator('.card').first().boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
});

for (const width of WIDTHS) {
  test(`诗页 ${width} 竖屏无横向溢出（含拼音与讲解）`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await gotoPoem(page, '/lrx/');
    await expect(page.locator('.line')).toHaveCount(4);
    await expectNoHorizontalOverflow(page);
    await page.locator('[data-action="toggle-pinyin"]').click();
    await expect(page.locator('.poem-lines')).toHaveClass(/pinyin-open/);
    await expectNoHorizontalOverflow(page);
    await page.locator('[data-action="toggle-explanation"]').click();
    await expect(page.locator('.explanation')).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}

test('诗句整行可点且主要控件不小于 48 像素', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await gotoPoem(page, '/lrx/');
  for (const line of await page.locator('.line').all()) {
    const box = await line.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.width).toBeGreaterThanOrEqual(300);
  }
  for (const control of await page.locator('.controls .control').all()) {
    const box = await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
});

test('拼音按字对齐，默认收起、展开后可读', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  const first = page.locator('.line').first();
  await expect(first.locator('ruby')).toHaveCount(3);
  await expect(first.locator('rt')).toHaveText(['é', 'é', 'é']);
  await expect(first.locator('rt').first()).toBeHidden();
  await page.locator('[data-action="toggle-pinyin"]').click();
  await expect(first.locator('rt').first()).toBeVisible();
  await expect(page.locator('[data-action="toggle-pinyin"]')).toHaveText('收起拼音');
  await page.locator('[data-action="toggle-pinyin"]').click();
  await expect(first.locator('rt').first()).toBeHidden();
});

test('主要按钮具备可读名称', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  const line = page.locator('.line').first();
  await expect(line).toHaveAttribute('aria-label', /点读：/);
  for (const control of await page.locator('.controls .control').all()) {
    const text = (await control.innerText()).trim();
    expect(text.length).toBeGreaterThan(0);
  }
});
