'use strict';

const isSample = process.env.POEM_TEST_MODE !== 'release';
const mounts = isSample ? ['/lrx/', '/lrx/preview/yong-e/'] : ['/lrx/'];
const POEM_HASH = '#poem/yong-e';
const poemCount = isSample ? 1 : 10;

function poemUrl(mount) {
  return `${mount}${POEM_HASH}`;
}

async function gotoPoem(page, mount) {
  await page.goto(poemUrl(mount));
  await page.locator('.line').first().waitFor();
}

async function accelerate(page, rate = 16) {
  await page.evaluate((value) => {
    const audio = document.getElementById('poem-audio');
    // load() 会把 playbackRate 重置为 defaultPlaybackRate，测试中同时设置两者。
    audio.defaultPlaybackRate = value;
    audio.playbackRate = value;
  }, rate);
}

module.exports = { isSample, mounts, POEM_HASH, poemCount, poemUrl, gotoPoem, accelerate };
