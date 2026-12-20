(function (global) {
  'use strict';

  const IDLE = 'idle';
  const LOADING = 'loading';
  const PLAYING = 'playing';
  const ENDED = 'ended';
  const ERROR = 'error';

  class PoemPlayer {
    constructor(options) {
      const opts = options || {};
      this.audio = opts.audio;
      this.onState = typeof opts.onState === 'function' ? opts.onState : function () {};
      this.fetchImpl = opts.fetchImpl || global.fetch.bind(global);
      // 动态取全局定时器，便于 Playwright 时钟在测试中接管。
      this._setTimeout = opts.setTimeout || ((fn, ms) => global.setTimeout(fn, ms));
      this._clearTimeout = opts.clearTimeout || ((id) => global.clearTimeout(id));
      this._content = null;
      this._seq = 0;
      this._target = null;
      this._status = IDLE;
      this._slow = false;
      this._activeRef = null;
      this._endedTarget = null;
      this._slowTimer = 0;
      this._failTimer = 0;
      this._cache = null;
      this._suppressPause = false;
      this._suppressError = false;
      this._boundEvents = {
        playing: this._onPlaying.bind(this),
        pause: this._onPause.bind(this),
        ended: this._onEnded.bind(this),
        error: this._onError.bind(this),
        timeupdate: this._onTimeUpdate.bind(this),
        waiting: this._onStalled.bind(this),
        stalled: this._onStalled.bind(this),
      };
      Object.keys(this._boundEvents).forEach((name) => {
        this.audio.addEventListener(name, this._boundEvents[name]);
      });
    }

    setContent(content) {
      this._clearTimers();
      this._abortLoading();
      this._seq += 1;
      this._stopAudio();
      this._releaseCache();
      this._content = content || null;
      this._target = null;
      this._status = IDLE;
      this._slow = false;
      this._activeRef = null;
      this._endedTarget = null;
      this._notify();
    }

    release() {
      this._clearTimers();
      this._abortLoading();
      this._seq += 1;
      this._stopAudio();
      this._releaseCache();
      this._content = null;
      this._target = null;
      this._status = IDLE;
      this._slow = false;
      this._activeRef = null;
      this._endedTarget = null;
      this._notify();
    }

    playClip(ref, url, label) {
      this._start({
        domain: 'clip',
        ref: ref,
        url: url,
        label: label,
      });
    }

    playTrack(ref, url, cues, label) {
      this._start({
        domain: 'track',
        ref: ref,
        url: url,
        cues: cues || [],
        label: label,
      });
    }

    retry() {
      if (!this._target) {
        return;
      }
      this._start(this._target);
    }

    stop() {
      this._clearTimers();
      this._abortLoading();
      this._seq += 1;
      this._stopAudio();
      this._target = null;
      this._status = IDLE;
      this._slow = false;
      this._activeRef = null;
      this._endedTarget = null;
      this._notify();
    }

    interrupt() {
      this.stop();
    }

    get state() {
      return {
        status: this._status,
        slow: this._slow,
        activeRef: this._activeRef,
        target: this._target,
        endedTarget: this._endedTarget,
      };
    }

    _start(target) {
      this._clearTimers();
      this._abortLoading();
      this._seq += 1;
      const seq = this._seq;
      this._stopAudio();
      this._target = target;
      this._status = LOADING;
      this._slow = false;
      this._activeRef = target.domain === 'clip' ? target.ref : null;
      this._endedTarget = null;
      this._notify();
      this._armProgressTimers(seq);
      if (target.domain === 'clip') {
        this._loadClip(seq, target);
      } else {
        this._loadTrack(seq, target);
      }
    }

    _loadClip(seq, target) {
      // 短句直接用浏览器可缓存的真实地址播放；最近成功载入的短句由
      // HTTP 缓存保持，断网后原址重播仍可用。
      this._setSource(target.url, seq);
      this._safePlay(seq);
    }

    _loadTrack(seq, target) {
      this._setSource(target.url, seq);
      this._safePlay(seq);
    }

    _setSource(url, seq) {
      this.audio.src = url;
      this.audio.load();
    }

    _safePlay(seq) {
      const promise = this.audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch((error) => {
          if (seq !== this._seq) return;
          if (error && error.name === 'AbortError') return;
          this._fail(seq);
        });
      }
    }

    _stopAudio() {
      this._suppressPause = true;
      this.audio.pause();
      this._suppressPause = false;
    }

    _abortLoading() {
      // 音频直接由单一元素播放，切换时 _stopAudio 已停止旧声音；
      // 这里仅作为统一清理入口，供状态切换调用。
    }

    _armProgressTimers(seq) {
      this._clearTimers();
      this._slowTimer = this._setTimeout(() => this._markSlow(seq), 2000);
      this._failTimer = this._setTimeout(() => this._fail(seq), 15000);
    }

    _resetProgressTimers(seq) {
      if (seq !== this._seq) return;
      this._armProgressTimers(seq);
    }

    _clearTimers() {
      if (this._slowTimer) this._clearTimeout(this._slowTimer);
      if (this._failTimer) this._clearTimeout(this._failTimer);
      this._slowTimer = 0;
      this._failTimer = 0;
    }

    _markSlow(seq) {
      if (seq !== this._seq || (this._status !== LOADING && this._status !== PLAYING)) return;
      this._slow = true;
      this._notify();
    }

    _fail(seq) {
      if (seq !== this._seq) return;
      if (this._status === ERROR) return;
      this._clearTimers();
      this._abortLoading();
      this._stopAudio();
      this._status = ERROR;
      this._slow = false;
      this._activeRef = null;
      this._endedTarget = null;
      this._notify();
    }

    _onPlaying() {
      const seq = this._seq;
      this._status = PLAYING;
      this._slow = false;
      this._resetProgressTimers(seq);
      if (this._target && this._target.domain === 'clip') {
        this._cache = {
          version: this._content ? this._content.version : null,
          ref: this._target.ref,
          url: this._target.url,
        };
      }
      if (this._target && this._target.domain === 'track') {
        this._updateTrackRef();
      }
      this._notify();
    }

    _onTimeUpdate() {
      const seq = this._seq;
      if (this._status !== PLAYING) return;
      this._resetProgressTimers(seq);
      if (this._target && this._target.domain === 'track') {
        this._updateTrackRef();
      }
    }

    _updateTrackRef() {
      if (!this._target || !Array.isArray(this._target.cues)) return;
      const ms = this.audio.currentTime * 1000;
      const cue = this._target.cues.find((item) => ms >= item.startMs && ms < item.endMs);
      const ref = cue ? cue.ref : null;
      if (ref !== this._activeRef) {
        this._activeRef = ref;
        this._notify();
      }
    }

    _onStalled() {
      if (this._status === PLAYING) {
        this._resetProgressTimers(this._seq);
      }
    }

    _onPause() {
      if (this._suppressPause) return;
      if (this.audio.ended) return;
      if (this._status !== PLAYING && this._status !== LOADING) return;
      this.stop();
    }

    _onEnded() {
      const seq = this._seq;
      this._clearTimers();
      this._abortLoading();
      this._status = ENDED;
      this._slow = false;
      this._endedTarget = this._target ? { domain: this._target.domain, ref: this._target.ref, label: this._target.label } : null;
      this._activeRef = null;
      this._notify();
    }

    _onError() {
      if (this._suppressError) return;
      this._fail(this._seq);
    }

    _releaseCache() {
      this._cache = null;
    }

    _notify() {
      this.onState(this.state);
    }
  }

  global.PoemPlayer = PoemPlayer;
})(typeof window !== 'undefined' ? window : globalThis);
