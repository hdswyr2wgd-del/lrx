(function () {
  'use strict';

  const app = document.getElementById('app');
  const statusText = document.getElementById('status-text');
  const statusActions = document.getElementById('status-actions');
  const player = new window.PoemPlayer({
    audio: document.getElementById('poem-audio'),
    onState: handlePlayerState,
  });

  const state = {
    catalog: null,
    catalogError: false,
    poem: null,
    detailUrl: null,
    content: null,
    pinyinOpen: false,
    explanationOpen: false,
    currentDomain: 'idle',
  };
  let renderToken = 0;

  const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff]/;
  const SECTION_TITLES = {
    meaning: '意思',
    feeling: '表达了什么',
    interaction: '小互动',
  };

  function makeElement(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        const value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (value === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(value));
        }
      });
    }
    if (children) {
      append(node, children);
    }
    return node;
  }

  function append(parent, children) {
    const list = Array.isArray(children) ? children : [children];
    list.forEach((child) => {
      if (child === null || child === undefined) return;
      parent.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return parent;
  }

  function clear(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function currentRoute() {
    const hash = location.hash || '';
    const match = hash.match(/^#poem\/([a-z0-9-]+)$/);
    if (match) {
      return { view: 'poem', id: match[1] };
    }
    return { view: 'home' };
  }

  function resolveUrl(path, base) {
    return new URL(path, base).href;
  }

  function fetchJson(url) {
    return fetch(url).then((response) => {
      if (!response.ok) {
        throw new Error('bad-status');
      }
      return response.json();
    });
  }

  function ensureCatalog() {
    if (state.catalog) return Promise.resolve(state.catalog);
    const url = resolveUrl('content/catalog.json', document.baseURI);
    return fetchJson(url).then(
      (catalog) => {
        state.catalog = catalog;
        state.catalogError = false;
        return catalog;
      },
      () => {
        state.catalogError = true;
        throw new Error('catalog-error');
      },
    );
  }

  async function render() {
    const token = ++renderToken;
    player.release();
    const route = currentRoute();
    clear(app);
    if (route.view === 'home') {
      await renderHome(token);
    } else {
      await renderPoem(route.id, token);
    }
  }

  async function renderHome(token) {
    const frame = makeElement('div', { class: 'home' });
    const hero = makeElement('header', { class: 'home-hero' });
    append(hero, [
      makeElement('p', { class: 'brand' }, '小诗屋'),
      makeElement('h1', null, '和宝宝一起听古诗'),
      makeElement('p', { class: 'lead' }, '点一幅画，选一首诗；点一句话，听这一句。'),
    ]);
    frame.appendChild(hero);

    if (token !== renderToken) return;
    let catalog;
    try {
      catalog = await ensureCatalog();
    } catch (error) {
      if (token !== renderToken) return;
      frame.appendChild(buildError('诗单没打开，再试一次。', 'retry-home', '再试一次'));
      app.appendChild(frame);
      return;
    }
    if (token !== renderToken) return;
    const poems = Array.isArray(catalog.poems) ? catalog.poems : [];
    if (!poems.length) {
      frame.appendChild(buildError('还没有可以读的诗。', 'retry-home', '再试一次'));
      app.appendChild(frame);
      return;
    }
    const grid = makeElement('div', { class: 'cards' });
    poems.forEach((item) => {
      grid.appendChild(buildCard(item, resolveUrl('content/catalog.json', document.baseURI)));
    });
    frame.appendChild(grid);
    frame.appendChild(
      makeElement('p', { class: 'hint' }, '孩子点画认诗，妈妈选好诗后，和孩子一起点句子。'),
    );
    app.appendChild(frame);
    setStatus('选一首诗，点开就能读。');
  }

  function buildCard(item, catalogUrl) {
    const link = makeElement(
      'a',
      { class: 'card', href: '#poem/' + item.id, 'aria-label': item.title + '，点开读这首诗' },
    );
    const img = makeElement('img', {
      src: resolveUrl(item.cover, catalogUrl),
      alt: item.title + '的绘本插图',
      loading: 'lazy',
      decoding: 'async',
      width: '880',
      height: '720',
    });
    img.addEventListener('error', () => {
      link.classList.add('card-image-failed');
    });
    const title = makeElement('span', { class: 'card-title' }, item.title);
    append(link, [img, title]);
    return link;
  }

  async function renderPoem(id, token) {
    const frame = makeElement('div', { class: 'poem' });
    app.appendChild(frame);
    let catalog;
    try {
      catalog = await ensureCatalog();
    } catch (error) {
      if (token !== renderToken) return;
      frame.appendChild(buildError('诗单没打开，再试一次。', 'retry-home', '返回首页'));
      return;
    }
    if (token !== renderToken) return;
    const item = (Array.isArray(catalog.poems) ? catalog.poems : []).find((entry) => entry.id === id);
    if (!item) {
      frame.appendChild(
        buildError('没有找到这首诗。', 'retry-home', '返回首页'),
      );
      setStatus('没有找到这首诗。');
      return;
    }
    let poem;
    try {
      poem = await fetchJson(resolveUrl(item.detail, resolveUrl('content/catalog.json', document.baseURI)));
    } catch (error) {
      if (token !== renderToken) return;
      frame.appendChild(buildError('这首诗没打开，再试一次。', 'retry-poem', '再试一次'));
      setStatus('这首诗没打开，再试一次。');
      return;
    }
    if (token !== renderToken) return;
    state.poem = poem;
    state.detailUrl = resolveUrl(item.detail, resolveUrl('content/catalog.json', document.baseURI));
    state.pinyinOpen = false;
    state.explanationOpen = false;
    state.content = buildContent(poem, state.detailUrl);
    player.setContent(state.content);
    clear(frame);
    buildPoem(frame, poem, item);
    setStatus('点一句，听这一句；也可以读整首。');
  }

  function buildContent(poem, detailUrl) {
    const clips = {};
    (poem.lines || []).forEach((line) => {
      clips[line.id] = { url: resolveUrl(line.audio, detailUrl), label: line.text };
    });
    (poem.sections || []).forEach((section) => {
      clips[section.kind] = { url: resolveUrl(section.audio, detailUrl), label: section.text };
    });
    return {
      version: poem.version,
      clips: clips,
      tracks: {
        reading: {
          url: resolveUrl(poem.reading.src, detailUrl),
          cues: poem.reading.cues,
          label: '读整首',
        },
        explanation: {
          url: resolveUrl(poem.explanation.src, detailUrl),
          cues: poem.explanation.cues,
          label: '讲一讲',
        },
      },
    };
  }

  function buildPoem(frame, poem, item) {
    const back = makeElement('a', { class: 'back', href: '#/', 'aria-label': '返回首页' }, '‹ 返回首页');
    const heading = makeElement('header', { class: 'poem-heading' });
    append(heading, [
      makeElement('h1', null, poem.title),
      makeElement('p', { class: 'attribution' }, [poem.dynasty, poem.attribution].filter(Boolean).join(' · ')),
    ]);

    const figure = makeElement('figure', { class: 'scene' });
    const img = makeElement('img', {
      src: resolveUrl(poem.image, state.detailUrl),
      alt: poem.alt,
      decoding: 'async',
      width: '1200',
      height: '900',
    });
    img.addEventListener('error', () => {
      figure.classList.add('image-failed');
    });
    figure.appendChild(img);

    const lines = makeElement('div', { class: 'poem-lines' });
    (poem.lines || []).forEach((line) => {
      lines.appendChild(buildLine(line));
    });

    const controls = makeElement('div', { class: 'controls' });
    append(controls, [
      makeElement('button', { type: 'button', class: 'control primary', 'data-action': 'read-all' }, '▶ 读整首'),
      makeElement('button', { type: 'button', class: 'control', 'data-action': 'toggle-pinyin', 'aria-expanded': 'false' }, '显示拼音'),
      makeElement('button', { type: 'button', class: 'control', 'data-action': 'toggle-explanation', 'aria-expanded': 'false' }, '讲一讲'),
      makeElement('button', { type: 'button', class: 'control stop', 'data-action': 'stop', disabled: '' }, '■ 停止'),
    ]);

    const explanation = buildExplanation(poem);
    append(frame, [back, heading, figure, lines, controls, explanation]);
  }

  function buildLine(line) {
    const button = makeElement('button', {
      type: 'button',
      class: 'line',
      'data-action': 'play-line',
      'data-ref': line.id,
      'aria-label': '点读：' + line.text,
    });
    const copy = makeElement('span', { class: 'line-copy', 'aria-hidden': 'true' });
    const pinyin = Array.isArray(line.pinyin) ? line.pinyin : [];
    let index = 0;
    for (const character of line.text) {
      if (HAN_RE.test(character)) {
        const ruby = makeElement('ruby', null);
        append(ruby, [
          makeElement('span', { class: 'char' }, character),
          makeElement('rt', null, pinyin[index] || ''),
        ]);
        copy.appendChild(ruby);
        index += 1;
      } else {
        copy.appendChild(makeElement('span', { class: 'punct' }, character));
      }
    }
    const icon = makeElement('span', { class: 'line-icon', 'aria-hidden': 'true' }, '♪');
    append(button, [copy, icon]);
    return button;
  }

  function buildExplanation(poem) {
    const section = makeElement('section', { class: 'explanation', hidden: '' });
    append(section, [
      makeElement('h2', null, '讲一讲'),
      makeElement('p', { class: 'explanation-intro' }, '先听意思，再说说感受，最后一起做个小互动。'),
      makeElement('button', {
        type: 'button',
        class: 'control secondary',
        'data-action': 'play-explanation',
      }, '▶ 重听讲解'),
    ]);
    const list = makeElement('div', { class: 'sections' });
    (poem.sections || []).forEach((part) => {
      const title = SECTION_TITLES[part.kind] || part.kind;
      const article = makeElement('article', {
        class: 'section',
        'data-ref': part.kind,
        'data-action': 'play-section',
      });
      append(article, [
        makeElement('h3', null, title),
        makeElement('p', null, part.text),
        makeElement('button', {
          type: 'button',
          class: 'section-play',
          'data-action': 'play-section',
          'data-ref': part.kind,
          'aria-label': '重听' + title,
        }, '▶ 重听'),
      ]);
      list.appendChild(article);
    });
    section.appendChild(list);
    return section;
  }

  function buildError(message, action, label) {
    const box = makeElement('div', { class: 'message-box', role: 'status' });
    append(box, [
      makeElement('p', null, message),
      makeElement('button', { type: 'button', class: 'control', 'data-action': action }, label),
    ]);
    return box;
  }

  app.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.getAttribute('data-action');
    if (action === 'retry-home') {
      state.catalog = null;
      state.catalogError = false;
      if (location.hash && location.hash !== '#/' && location.hash !== '#') {
        location.hash = '#/';
      } else {
        render();
      }
      return;
    }
    if (action === 'retry-poem') {
      render();
      return;
    }
    if (action === 'play-line') {
      playLine(trigger.getAttribute('data-ref'));
      return;
    }
    if (action === 'play-section') {
      playSection(trigger.getAttribute('data-ref'));
      return;
    }
    if (action === 'read-all') {
      playReading();
      return;
    }
    if (action === 'play-explanation') {
      playExplanation();
      return;
    }
    if (action === 'stop') {
      player.stop();
      return;
    }
    if (action === 'toggle-pinyin') {
      togglePinyin();
      return;
    }
    if (action === 'toggle-explanation') {
      toggleExplanation();
      return;
    }
    if (action === 'retry-audio') {
      player.retry();
    }
  });

  function playLine(ref) {
    const clip = state.content && state.content.clips[ref];
    if (!clip) return;
    state.currentDomain = 'line';
    player.playClip(ref, clip.url, clip.label);
  }

  function playSection(ref) {
    const clip = state.content && state.content.clips[ref];
    if (!clip) return;
    state.currentDomain = 'section';
    player.playClip(ref, clip.url, clip.label);
  }

  function playReading() {
    const track = state.content && state.content.tracks.reading;
    if (!track) return;
    state.currentDomain = 'reading';
    player.playTrack('reading', track.url, track.cues, track.label);
  }

  function playExplanation() {
    const track = state.content && state.content.tracks.explanation;
    if (!track) return;
    state.currentDomain = 'explanation';
    player.playTrack('explanation', track.url, track.cues, track.label);
  }

  function togglePinyin() {
    state.pinyinOpen = !state.pinyinOpen;
    const button = app.querySelector('[data-action="toggle-pinyin"]');
    const lines = app.querySelector('.poem-lines');
    if (button) {
      button.setAttribute('aria-expanded', String(state.pinyinOpen));
      button.textContent = state.pinyinOpen ? '收起拼音' : '显示拼音';
    }
    if (lines) {
      lines.classList.toggle('pinyin-open', state.pinyinOpen);
    }
  }

  function toggleExplanation() {
    const button = app.querySelector('[data-action="toggle-explanation"]');
    const explanation = app.querySelector('.explanation');
    if (!button || !explanation) return;
    if (state.explanationOpen) {
      if (state.currentDomain === 'explanation' || state.currentDomain === 'section') {
        player.stop();
      }
      state.explanationOpen = false;
      explanation.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      button.textContent = '讲一讲';
    } else {
      state.explanationOpen = true;
      explanation.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      button.textContent = '收起讲解';
      playExplanation();
    }
  }

  function handlePlayerState(playerState) {
    updateHighlight(playerState.activeRef);
    updateControls(playerState.status);
    updateStatusMessage(playerState);
  }

  function updateHighlight(activeRef) {
    app.querySelectorAll('.is-active').forEach((node) => node.classList.remove('is-active'));
    if (!activeRef) return;
    const target = app.querySelector('[data-ref="' + activeRef + '"]');
    if (target) {
      target.classList.add('is-active');
    }
  }

  function updateControls(status) {
    const stopButton = app.querySelector('[data-action="stop"]');
    if (stopButton) {
      stopButton.disabled = status !== 'loading' && status !== 'playing';
    }
  }

  function updateStatusMessage(playerState) {
    const target = playerState.target;
    if (playerState.status === 'loading' || (playerState.status === 'playing' && playerState.slow)) {
      if (playerState.slow) {
        setStatus('还在加载，可以停止或重试', ['retry-audio', 'stop']);
      } else {
        setStatus('正在准备声音…');
      }
      return;
    }
    if (playerState.status === 'playing') {
      if (target && target.domain === 'clip') {
        setStatus('正在读：' + target.label);
      } else if (target && target.ref === 'reading') {
        setStatus('正在读整首…');
      } else if (target && target.ref === 'explanation') {
        setStatus('正在讲解…');
      }
      return;
    }
    if (playerState.status === 'ended') {
      const ended = playerState.endedTarget;
      if (ended && ended.domain === 'track' && ended.ref === 'reading') {
        setStatus('读完了整首诗。你听到大白鹅唱歌了吗？');
      } else if (ended && ended.domain === 'track' && ended.ref === 'explanation') {
        setStatus('讲解讲完了，可以和孩子聊一聊。');
      } else if (ended && ended.domain === 'clip') {
        setStatus('“' + ended.label + '”读完了。');
      } else {
        setStatus('读完了。');
      }
      return;
    }
    if (playerState.status === 'error') {
      setStatus('没读出来，再点一次', ['retry-audio']);
      return;
    }
    setStatus('点一句，听这一句；也可以读整首。');
  }

  function setStatus(text, actions) {
    statusText.textContent = text;
    clear(statusActions);
    if (actions && actions.length) {
      actions.forEach((action) => {
        if (action === 'stop') {
          statusActions.appendChild(
            makeElement('button', { type: 'button', class: 'mini', 'data-action': 'stop' }, '停止'),
          );
        } else if (action === 'retry-audio') {
          statusActions.appendChild(
            makeElement('button', { type: 'button', class: 'mini', 'data-action': 'retry-audio' }, '再试一次'),
          );
        }
      });
    }
  }

  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      player.interrupt();
    }
  });
  window.addEventListener('pagehide', () => {
    player.interrupt();
  });

  render();
})();
