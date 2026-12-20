'use strict';
const { test, expect } = require('playwright/test');
const { gotoPoem, accelerate } = require('./helpers');

async function waitForStatus(page, pattern, timeout = 10000) {
  await expect(page.locator('#status-text')).toHaveText(pattern, { timeout });
}

test('重复点同一句从头播放，结束后复原', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  const line = page.locator('.line').first();
  await line.click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
  await line.click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
  await expect(page.locator('#status-text')).toHaveText(/读完了/, { timeout: 12000 });
  await expect(page.locator('.line.is-active')).toHaveCount(0);
});

test('快速换句以最后一次为准，全程只有一个音频元素', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await page.locator('.line').nth(0).click();
  await page.locator('.line').nth(1).click();
  await page.locator('.line').nth(2).click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-3');
  await expect(page.locator('#poem-audio')).toHaveCount(1);
});

test('读整首可中途停止，停止后静音且无高亮', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await page.locator('[data-action="read-all"]').click();
  await expect(page.locator('[data-action="stop"]')).toBeEnabled();
  await page.locator('[data-action="stop"]').click();
  await expect(page.locator('[data-action="stop"]')).toBeDisabled();
  await expect(page.locator('.line.is-active')).toHaveCount(0);
  expect(await page.locator('#poem-audio').evaluate((el) => el.paused)).toBe(true);
});

test('整首播放结束有可识别的结束状态', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await page.locator('[data-action="read-all"]').click();
  await waitForStatus(page, /读完了整首诗/);
  await expect(page.locator('.line.is-active')).toHaveCount(0);
});

test('未加载短句失败不影响已加载短句重播，恢复后重试成功', async ({ page, browserName }) => {
  test.skip(
    browserName === 'webkit',
    'Playwright WebKit 对路由中断音频的模拟存在差异，该场景由 Chromium 覆盖并在 T025 真机微信实测。',
  );
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await page.locator('.line').nth(0).click();
  await expect(page.locator('#status-text')).toHaveText(/读完了/);
  // 用路由中断模拟该短句的网络失败，避免依赖不同内核对离线模拟的差异。
  await page.route('**/audio/line-2.mp3', (route) => route.abort('failed'));
  await page.locator('.line').nth(0).click();
  await expect(page.locator('#status-text')).toHaveText(/读完了|正在读/);
  await page.locator('.line').nth(1).click();
  await expect(page.locator('#status-text')).toHaveText('没读出来，再点一次');
  await page.locator('.line').nth(0).click();
  await expect(page.locator('#status-text')).toHaveText(/读完了|正在读/);
  await page.unroute('**/audio/line-2.mp3');
  await page.locator('.line').nth(1).click();
  await expect(page.locator('#status-text')).toHaveText(/读完了|正在读/);
});

test('连续两秒无进展显示提示，十五秒无进展终止', async ({ page }) => {
  await page.goto('/lrx/');
  await page.clock.install();
  await page.route('**/audio/line-1.mp3', () => {
    // 保持挂起，模拟持续无进展。
  });
  await page.locator('.card').first().click();
  await page.locator('.line').first().click();
  await page.clock.fastForward(2100);
  await expect(page.locator('#status-text')).toHaveText('还在加载，可以停止或重试');
  await page.clock.fastForward(13000);
  await expect(page.locator('#status-text')).toHaveText('没读出来，再点一次');
});

test('加载中可停止，并取消未完成的请求', async ({ page }) => {
  await page.goto('/lrx/');
  await page.clock.install();
  await page.route('**/audio/line-1.mp3', () => {
    // 保持挂起，随后停止应撤销计时器并回到待操作状态。
  });
  await page.locator('.card').first().click();
  await page.locator('.line').first().click();
  await page.locator('[data-action="stop"]').click();
  await expect(page.locator('[data-action="stop"]')).toBeDisabled();
  await expect(page.locator('#status-text')).toHaveText('点一句，听这一句；也可以读整首。');
});

test('页面隐藏后停止并回到可重新点读状态', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await page.locator('.line').nth(0).click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.line.is-active')).toHaveCount(0);
  expect(await page.locator('#poem-audio').evaluate((el) => el.paused)).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  });
  await page.locator('.line').nth(0).click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
});
