'use strict';
const { test, expect } = require('playwright/test');

const isSample = process.env.POEM_TEST_MODE !== 'release';
const mounts = isSample ? ['/lrx/', '/lrx/preview/yong-e/'] : ['/lrx/'];

for (const mount of mounts) {
  test(`静态挂载可打开：${mount}`, async ({ page }) => {
    const response = await page.goto(mount);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main')).toHaveCount(1);
    expect(await page.evaluate(() => location.pathname)).toBe(mount);
  });
}

test('健康检查使用测试模式', async ({ request }) => {
  const response = await request.get('/__health');
  expect(response.ok()).toBeTruthy();
  expect(await response.text()).toBe(isSample ? 'sample' : 'release');
});
