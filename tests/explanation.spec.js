'use strict';
const { test, expect } = require('playwright/test');
const { gotoPoem, accelerate } = require('./helpers');

async function openExplanation(page) {
  await page.locator('[data-action="toggle-explanation"]').click();
  await expect(page.locator('.explanation')).toBeVisible();
}

test('讲一讲在原诗下展开三段，保留插图和原诗', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await openExplanation(page);
  await expect(page.locator('.scene img')).toBeVisible();
  await expect(page.locator('.poem-heading h1')).toHaveText('咏鹅');
  await expect(page.locator('.line')).toHaveCount(4);
  await expect(page.locator('.section')).toHaveCount(3);
  await expect(page.locator('.section').nth(0).locator('h3')).toHaveText('意思');
  await expect(page.locator('.section').nth(1).locator('h3')).toHaveText('表达了什么');
  await expect(page.locator('.section').nth(2).locator('h3')).toHaveText('小互动');
});

test('整段讲解按序高亮并可重播', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await openExplanation(page);
  await expect(page.locator('.section.is-active').first()).toHaveCount(1);
  await expect(page.locator('#status-text')).toHaveText(/讲解|准备声音|加载/);
  await expect(page.locator('.section.is-active')).toHaveAttribute('data-ref', 'meaning');
  await expect(page.locator('#status-text')).toHaveText('讲解讲完了，可以和孩子聊一聊。', { timeout: 12000 });
  await page.locator('[data-action="play-explanation"]').click();
  await expect(page.locator('.section.is-active')).toHaveAttribute('data-ref', 'meaning');
});

test('分段重听时高亮对应段落并在结束复原', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await accelerate(page, 8);
  await openExplanation(page);
  await page.locator('.section[data-ref="feeling"]').click();
  await expect(page.locator('.section.is-active')).toHaveAttribute('data-ref', 'feeling');
  await expect(page.locator('#status-text')).toHaveText(/正在读：/);
  await expect(page.locator('#status-text')).toHaveText(/读完了/);
});

test('由讲解切回读诗，讲解面板保持展开', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await openExplanation(page);
  await page.locator('.line').nth(0).click();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
  await expect(page.locator('.explanation')).toBeVisible();
  await expect(page.locator('#status-text')).toHaveText(/正在读：鹅，鹅，鹅/);
});

test('收起讲解：讲解中停止，读诗中保持朗读', async ({ page }) => {
  await gotoPoem(page, '/lrx/');
  await openExplanation(page);
  await page.locator('[data-action="toggle-explanation"]').click();
  await expect(page.locator('.explanation')).toBeHidden();
  await expect(page.locator('#status-text')).toHaveText('点一句，听这一句；也可以读整首。');

  await page.locator('[data-action="toggle-explanation"]').click();
  await expect(page.locator('.explanation')).toBeVisible();
  await page.locator('.line').nth(0).click();
  await expect(page.locator('#status-text')).toHaveText(/正在读：鹅，鹅，鹅/);
  await page.locator('[data-action="toggle-explanation"]').click();
  await expect(page.locator('.explanation')).toBeHidden();
  await expect(page.locator('.line.is-active')).toHaveAttribute('data-ref', 'line-1');
  await expect(page.locator('#status-text')).toHaveText(/正在读：鹅，鹅，鹅/);
});
