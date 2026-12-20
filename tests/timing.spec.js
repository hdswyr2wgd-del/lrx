'use strict';
const { test, expect } = require('playwright/test');

async function loadPlayer(page) {
  await page.goto('about:blank');
  await page.addScriptTag({ path: 'docs/player.js' });
}

test('按可控播放进度检查时间标记边界、停顿与高亮', async ({ page }) => {
  await loadPlayer(page);
  const result = await page.evaluate(() => {
    const events = {};
    const audio = {
      currentTime: 0,
      paused: true,
      _src: '',
      playCalls: 0,
      addEventListener(name, fn) {
        (events[name] = events[name] || []).push(fn);
      },
      removeEventListener() {},
      play() {
        this.playCalls += 1;
        this.paused = false;
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.emit('pause');
      },
      load() {},
      removeAttribute() {
        this.src = '';
      },
      set src(value) {
        this._src = value;
      },
      get src() {
        return this._src;
      },
      emit(name) {
        (events[name] || []).forEach((fn) => fn.call(this, {}));
      },
    };
    let snapshot = null;
    const player = new window.PoemPlayer({ audio, onState: (state) => (snapshot = state) });
    player.setContent({ version: '1', clips: {}, tracks: {} });
    const cues = [
      { ref: 'line-1', startMs: 0, endMs: 1000 },
      { ref: 'line-2', startMs: 1500, endMs: 2500 },
    ];
    player.playTrack('reading', 'reading.mp3', cues, '读整首');
    audio.emit('playing');
    const out = { playing: snapshot.status };
    for (const [key, ms] of [
      ['t0500', 500],
      ['t0999', 999],
      ['t1000', 1000],
      ['t1499', 1499],
      ['t1500', 1500],
      ['t2499', 2499],
      ['t2500', 2500],
    ]) {
      audio.currentTime = ms / 1000;
      audio.emit('timeupdate');
      out[key] = snapshot.activeRef;
    }
    out.playCalls = audio.playCalls;
    return out;
  });
  expect(result.playing).toBe('playing');
  expect(result.t0500).toBe('line-1');
  expect(result.t0999).toBe('line-1');
  expect(result.t1000).toBeNull();
  expect(result.t1499).toBeNull();
  expect(result.t1500).toBe('line-2');
  expect(result.t2499).toBe('line-2');
  expect(result.t2500).toBeNull();
  expect(result.playCalls).toBe(1);
});

test('播放被系统打断后暂停恢复，且始终只有一个声音来源', async ({ page }) => {
  await loadPlayer(page);
  const result = await page.evaluate(() => {
    const events = {};
    const audio = {
      currentTime: 0,
      paused: true,
      _src: '',
      playCalls: 0,
      addEventListener(name, fn) {
        (events[name] = events[name] || []).push(fn);
      },
      removeEventListener() {},
      play() {
        this.playCalls += 1;
        this.paused = false;
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.emit('pause');
      },
      load() {},
      removeAttribute() {
        this.src = '';
      },
      set src(value) {
        this._src = value;
      },
      get src() {
        return this._src;
      },
      emit(name) {
        (events[name] || []).forEach((fn) => fn.call(this, {}));
      },
    };
    let snapshot = null;
    const player = new window.PoemPlayer({ audio, onState: (state) => (snapshot = state) });
    player.setContent({ version: '1', clips: {}, tracks: {} });
    const cues = [{ ref: 'line-1', startMs: 0, endMs: 1000 }];
    player.playTrack('reading', 'reading.mp3', cues, '读整首');
    audio.emit('playing');
    const playingBefore = snapshot.status;
    audio.emit('pause');
    const afterInterrupt = snapshot.status;
    const activeAfterInterrupt = snapshot.activeRef;
    player.playTrack('reading', 'reading.mp3', cues, '读整首');
    audio.emit('playing');
    audio.currentTime = 0.5;
    audio.emit('timeupdate');
    return {
      playingBefore,
      afterInterrupt,
      activeAfterInterrupt,
      resumed: snapshot.status,
      resumedActive: snapshot.activeRef,
      playCalls: audio.playCalls,
    };
  });
  expect(result.playingBefore).toBe('playing');
  expect(result.afterInterrupt).toBe('idle');
  expect(result.activeAfterInterrupt).toBeNull();
  expect(result.resumed).toBe('playing');
  expect(result.resumedActive).toBe('line-1');
  expect(result.playCalls).toBe(2);
});
