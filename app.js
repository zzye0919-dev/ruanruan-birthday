const $ = id => document.getElementById(id);
const stage = $('stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const list = value => Array.isArray(value) ? value : [];
const number = (value, fallback = 0) => Number.isFinite(value) ? Math.max(0, value) : fallback;

function setupStarWish(recipientName) {
  const layer = document.querySelector('#star-trail');
  const toast = document.querySelector('#wish-toast');
  const trigger = document.querySelector('#star-wish');
  if (!layer || !toast || !trigger) return;

  const symbols = ['✦', '✧', '·', '✺'];
  const tones = ['#ffc5df', '#a9d9ff', '#fff0c7', '#d7b7ff'];
  const wishes = [
    '愿你今天的快乐，刚好够用一整年。',
    '愿所有好消息，都在路上向你靠近。',
    '愿你走到哪里，都有自己的光。',
    '愿你被温柔记得，也被快乐拥抱。',
  ];
  let lastTrail = 0;
  let toastTimer;

  function particle(x, y, burst) {
    const spark = node('span', 'star-particle', symbols[Math.floor(Math.random() * symbols.length)]);
    const angle = Math.random() * Math.PI * 2;
    const distance = burst ? 32 + Math.random() * 112 : 8 + Math.random() * 22;
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    spark.style.setProperty('--delay', `${burst ? Math.random() * 90 : 0}ms`);
    spark.style.setProperty('--size', `${burst ? 10 + Math.random() * 15 : 7 + Math.random() * 8}px`);
    spark.style.setProperty('--tone', tones[Math.floor(Math.random() * tones.length)]);
    layer.append(spark);
    spark.addEventListener('animationend', () => spark.remove(), { once: true });
  }

  function showWish() {
    toast.textContent = `${recipientName || '软软'}，${wishes[Math.floor(Math.random() * wishes.length)]}`;
    toast.hidden = false;
    toast.classList.remove('wish-pop');
    void toast.offsetWidth;
    toast.classList.add('wish-pop');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
  }

  function burst(x, y) {
    if (reduced.matches) return;
    for (let index = 0; index < 18; index++) particle(x, y, true);
    showWish();
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch' || event.target.closest('button, a, input, dialog')) return;
    const now = performance.now();
    if (now - lastTrail < 55) return;
    lastTrail = now;
    particle(event.clientX, event.clientY, false);
  }

  function onPointerDown(event) {
    if (event.target.closest('button, a, input, dialog')) return;
    burst(event.clientX, event.clientY);
  }

  trigger.addEventListener('click', () => burst(innerWidth * .5, innerHeight * .42));
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerdown', onPointerDown);
}

function node(tag, className = '', content) {
  const element = document.createElement(tag);
  element.className = className;
  if (content != null) element.textContent = content;
  return element;
}

function button(label, action, className = '') {
  const element = node('button', className, label);
  element.type = 'button';
  if (action) element.addEventListener('click', action);
  return element;
}

function safeURL(value, external = false) {
  if (typeof value !== 'string' || /[\\\x00-\x20]/.test(value)) return null;
  try {
    const url = new URL(value, document.baseURI);
    if (external && /^https:\/\//i.test(value) && !url.username && !url.password) return url.href;
    if (!value.startsWith('./')) return null;
    const base = new URL('./', document.baseURI);
    const path = decodeURIComponent(url.pathname);
    if (url.origin === base.origin && path.startsWith(decodeURIComponent(base.pathname)) &&
        !/[\\%]/.test(path) && !path.split('/').some(part => part === '..' || part === '.')) return value;
  } catch { /* Invalid media reference. */ }
  return null;
}

function image(src, alt = '') {
  const url = safeURL(src);
  if (!url) return null;
  const element = node('img', 'media');
  element.alt = alt;
  element.loading = 'lazy';
  element.src = url;
  element.addEventListener('error', () => element.remove(), { once: true });
  return element;
}

function link(label, href) {
  const url = safeURL(href, true);
  if (!url) return null;
  const element = node('a', 'text-link', label);
  element.href = url;
  return element;
}

function color(value, fallback) {
  return typeof value === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ? value : fallback;
}

function heading(section, title, description) {
  section.append(node('h1', '', title));
  if (description) section.append(node('p', 'lead', description));
}

function lines(text, className = '') {
  const container = node('div', 'lines ' + className);
  list(text).forEach((line, index) => {
    const row = node('p', '', line);
    row.style.animationDelay = Math.min(index * .17, 4) + 's';
    container.append(row);
  });
  return container;
}

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep this session usable. */ }
}

async function json(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('文件读取失败（' + response.status + '）。');
  return response.json();
}

const renderers = { premiere, timeline, gallery, ritual, letters, gifts, finale };

function start(config) {
  const { meta, recipient = {}, theme = {}, economy = {}, privacy = {} } = config;
  if (!meta?.slug || !meta.title || !Array.isArray(config.acts) || !config.acts.length ||
      !config.acts.every(act => act?.id && Object.hasOwn(renderers, act.type)) ||
      new Set(config.acts.map(act => act.id)).size !== config.acts.length) {
    throw new Error('请检查舞台标题、章节类型和章节 ID。');
  }
  const base = theme.tokens || {};
  const acts = config.acts.map(act => ({
    ...act,
    theme: {
      accent: color(act.theme?.accent, color(base.accent, '#ffbb82')),
      accent2: color(act.theme?.accent2, color(base.accent2, '#9dc9ff')),
      skyNight: color(act.theme?.skyNight, color(base.bg, '#0b1021')),
      skyHaze: color(act.theme?.skyHaze, '#342758'),
    },
  }));
  const guide = theme.guide || { type: 'astronaut' };
  const storageKey = meta.storageKey || 'moment-stage-' + meta.slug;
  const state = read(storageKey, {});
  const completed = new Set(list(state?.completed));
  const opened = new Set(list(state?.opened));
  const claimed = new Set(list(state?.claimed));
  const giftsOpened = new Set(list(state?.giftsOpened));
  const free = economy.mode === 'free' || economy.enabled === false;
  const gifted = !free && economy.mode === 'gifted';
  const showBalance = Boolean(economy.enabled && !free);
  const currency = economy.currencyName || '星光点';
  let balance = number(state?.balance, number(economy.initialBalance));
  let active = -1;
  let current;
  let bubbleDismissed = false;
  let cueTimer;
  let cueCommit;
  let world;
  let worldGeneration = 0;
  let stageExternal = false;
  let canvas = $('world-3d');
  let worldReady = false;
  let navigation = 0;
  const cinemaAllowed = new URLSearchParams(location.search).get('cinema') !== '0';
  const effects = window.MomentEffects.initEffects({ storageKey, music: theme.music, fireworks: theme.fireworks });
  setupStarWish(recipient.name);

  document.title = meta.title;
  document.documentElement.lang = meta.locale || 'zh-CN';
  $('site-title').textContent = meta.title;
  $('site-badge').textContent = [meta.badge, meta.dateBadge].filter(Boolean).join(' · ');
  const back = link(meta.backLink?.label || '返回', meta.backLink?.href);
  if (back) $('back-link').replaceWith(back);
  $('balance').hidden = !showBalance;

  function persist() {
    save(storageKey, { balance, completed: [...completed], opened: [...opened], claimed: [...claimed], giftsOpened: [...giftsOpened] });
  }
  function updateBalance() {
    if (showBalance) $('balance').textContent = currency + ' ' + balance;
  }
  updateBalance();

  function setExternal(value) {
    stageExternal = value;
    canvas.hidden = !value;
    effects.setSkyExternal(value);
  }

  function applyWorld() {
    if (!world || !current) return;
    const cake = current.act.type === 'ritual';
    world.setAct(current.act.id, { instant: cake });
    if (cake) {
      world.suspend();
      setExternal(false);
    } else {
      world.resume();
      if (stageExternal || worldReady) setExternal(true);
    }
  }

  async function initWorld() {
    const generation = ++worldGeneration;
    world?.destroy();
    world = undefined;
    worldReady = false;
    setExternal(false);
    if (!cinemaAllowed || reduced.matches) return;
    try {
      const { createCinemaStage } = await import('./stage-3d.js');
      if (generation !== worldGeneration || reduced.matches) return;
      world = createCinemaStage({
        canvas, acts, meta,
        onReady() {
          worldReady = true;
          if (current?.act.type !== 'ritual') setExternal(true);
        },
        onFallback() {
          world = undefined;
          worldReady = false;
          setExternal(false);
        },
      });
      world?.setFireworksEnabled(effects.allowsFireworks());
      if (world && current) world.setAct(current.act.id, { instant: true });
      applyWorld();
    } catch {
      setExternal(false);
    }
  }
  reduced.addEventListener('change', () => {
    if (!reduced.matches) {
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
      initWorld();
      return;
    }
    worldGeneration++;
    world?.destroy();
    world = undefined;
    worldReady = false;
    setExternal(false);
  });
  effects.onFireworksChange(on => world?.setFireworksEnabled(on));

  function anyDialog() { return Boolean(document.querySelector('dialog[open]')); }
  function showBubble(show) {
    const visible = show && !$('guide-avatar').hidden && !anyDialog() && Boolean($('guide-message').textContent);
    $('guide-bubble').hidden = !visible;
    $('guide-avatar').setAttribute('aria-expanded', String(visible));
  }
  $('guide-avatar').addEventListener('click', () => {
    bubbleDismissed = !$('guide-bubble').hidden;
    showBubble(!bubbleDismissed);
  });
  $('guide-close').addEventListener('click', () => { bubbleDismissed = true; showBubble(false); });
  function refreshControls() {
    const ready = current?.ready;
    $('previous').hidden = active <= 0;
    $('next').hidden = active < 0 || active >= acts.length - 1;
    $('next').classList.toggle('primary', Boolean(ready));
    showBubble(Boolean(ready && !bubbleDismissed));
  }

  function markActReady(ctx) {
    if (ctx !== current) return;
    ctx.ready = true;
    if (!completed.has(ctx.act.id)) {
      completed.add(ctx.act.id);
      if (showBalance && (!gifted || ['ritual', 'letters'].includes(ctx.act.type))) {
        balance += number(economy.rewardPerAct, 4);
      }
      persist();
      updateBalance();
    }
    refreshControls();
  }

  function dismissCue() {
    clearTimeout(cueTimer);
    cueCommit = undefined;
    if ($('scene-guide').open) $('scene-guide').close();
  }
  function enter(index, first = false) {
    if (index < 0 || index >= acts.length || (!first && index === active)) return;
    dismissCue();
    const act = acts[index];
    const cue = act.guideCue;
    if (cue && !first) {
      $('scene-title').textContent = cue.title || act.navLabel || '';
      $('scene-narration').textContent = cue.text || '';
      $('scene-continue').textContent = cue.cta || '立即进入';
      const portrait = window.MomentGuides.renderGuide(guide, act.guidePose);
      $('scene-avatar').hidden = !portrait;
      $('scene-avatar').replaceChildren(...(portrait ? [portrait] : []));
      showBubble(false);
      cueCommit = () => {
        dismissCue();
        transition(index);
      };
      $('scene-guide').showModal();
      cueTimer = setTimeout(() => cueCommit?.(), 3000);
    } else transition(index, first);
  }
  $('scene-continue').addEventListener('click', () => cueCommit?.());
  $('scene-guide').addEventListener('cancel', event => {
    event.preventDefault();
    dismissCue();
    refreshControls();
  });

  const nav = acts.map((act, index) => button(act.navLabel || String(index + 1), () => enter(index)));
  $('chapters').replaceChildren(...nav);
  function transition(index, first = false) {
    // Dispose the old scene synchronously even if the browser delays its snapshot.
    current?.dispose();
    showBubble(false);
    const act = acts[index];
    if (act.type === 'ritual') world?.suspend();
    const isDaybreak = act.climax || act.type === 'ritual';
    const revision = ++navigation;
    const draw = () => { if (revision === navigation) render(index, first); };
    if (!first && !reduced.matches && document.startViewTransition) {
      document.documentElement.classList.toggle('daybreak', Boolean(isDaybreak));
      const animation = document.startViewTransition(draw);
      animation.ready.catch(() => { /* A later navigation may supersede this snapshot. */ });
      animation.finished.catch(() => {});
    } else draw();
    if (!first) effects.playTurnSfx(isDaybreak ? 'daybreak' : 'book');
  }

  function render(index, first) {
    current?.dispose();
    active = index;
    const act = acts[index];
    const data = act.data || {};
    const controller = new AbortController();
    const disposeHandlers = [];
    const section = node('section', 'act act-' + act.type);
    const ctx = {
      section, act, data, meta, recipient, privacy, storageKey, signal: controller.signal,
      ready: completed.has(act.id), opened, claimed, giftsOpened, completed, acts, currency, free,
      allow3D: cinemaAllowed,
      advance: () => enter(index + 1),
      restart: () => { if (active === 0) transition(0, true); else enter(0, true); },
      onDispose: cleanup => disposeHandlers.push(cleanup),
      dispose() {
        if (controller.signal.aborted) return;
        controller.abort();
        disposeHandlers.forEach(cleanup => cleanup());
      },
      markActReady: () => markActReady(ctx),
      remember: persist,
      showDialog(dialog) {
        showBubble(false);
        dialog.showModal();
      },
      soundFocus: effects.focus,
      party() {
        effects.startMusic();
        if (stageExternal) world?.triggerPartyLight();
        else effects.triggerBurst();
      },
      giftBurst() {
        effects.playGiftSfx();
        if (stageExternal) world?.triggerGiftBurst(act.id);
        else effects.triggerBurst();
      },
      pay(price, key) {
        if (claimed.has(key)) return true;
        const cost = free ? 0 : number(price);
        if (balance < cost && !gifted) return false;
        if (balance < cost) {
          const qualified = acts.some(item => ['ritual', 'letters'].includes(item.type) && completed.has(item.id));
          if (!qualified) return false;
          // A completed ritual or letter act sponsors the rest of this voucher.
          balance = cost;
        }
        balance -= cost;
        claimed.add(key);
        persist();
        updateBalance();
        return true;
      },
    };
    current = ctx;
    for (const [key, value] of Object.entries(act.theme)) {
      document.documentElement.style.setProperty('--act-' + key.replace(/[A-Z]/g, char => '-' + char.toLowerCase()), value);
    }
    effects.setAct(act);
    applyWorld();
    bubbleDismissed = false;
    $('guide-message').textContent = act.guideHint || (index === acts.length - 1 ? '谢谢你看到这里。' : '准备好就去下一幕吧。');
    const portrait = window.MomentGuides.renderGuide(guide, act.guidePose);
    $('guide-avatar').hidden = !portrait;
    $('guide-avatar').replaceChildren(...(portrait ? [portrait] : []));
    $('guide-avatar').setAttribute('aria-label', guide.name ? guide.name + '的提示' : '向导提示');
    nav.forEach((element, item) => {
      if (item === index) element.setAttribute('aria-current', 'step');
      else element.removeAttribute('aria-current');
    });
    nav[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    stage.replaceChildren(section);
    stage.scrollTop = 0;
    renderers[act.type](ctx);
    refreshControls();
    if (!first) stage.focus({ preventScroll: true });
  }

  $('previous').addEventListener('click', () => enter(active - 1));
  $('next').addEventListener('click', () => current?.advance());
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', refreshControls);
  const fullscreen = $('fullscreen');
  fullscreen.hidden = !document.documentElement.requestFullscreen;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* Preserve windowed mode if fullscreen is denied. */ }
  });
  document.addEventListener('fullscreenchange', () => {
    const enabled = Boolean(document.fullscreenElement);
    document.documentElement.classList.toggle('cinema-ready', enabled);
    fullscreen.setAttribute('aria-pressed', String(enabled));
  });

  enter(0, true);
  initWorld();
}

function premiere(ctx) {
  const { section, data, meta, recipient } = ctx;
  const copy = node('div', 'premiere-copy');
  const eyebrow = data.eyebrow || meta.tagline;
  if (eyebrow) copy.append(node('p', 'eyebrow', eyebrow));
  heading(copy, data.headline || meta.title, data.subheadline || recipient.subtitle);
  copy.append(lines(data.introLines, 'intro-lines'));
  const cta = button(data.cta || '点亮舞台', () => {
    ctx.party();
    ctx.markActReady();
    // Give the first launch a frame of its own before changing the stage.
    cta.disabled = true;
    const timer = setTimeout(() => { cta.disabled = false; ctx.advance(); }, reduced.matches ? 0 : 480);
    ctx.onDispose(() => clearTimeout(timer));
  }, 'primary');
  copy.append(cta);
  const cover = node('div', 'cover');
  const photo = image(data.coverImage, recipient.name || '');
  if (photo) cover.append(photo);
  const seal = node('div', 'cover-seal');
  seal.append(node('span', 'eyebrow', meta.badge), node('strong', '', meta.milestone),
    node('span', 'eyebrow', meta.dateBadge));
  cover.append(seal);
  section.append(copy, cover);
}

function emblem() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 80');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M60 4 93 23 93 57 60 76 27 57 27 23ZM60 12 85 27 85 53 60 68 35 53 35 27ZM60 20 66 34 81 40 66 46 60 60 54 46 39 40 54 34Z');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  svg.append(path);
  return svg;
}

function timeline(ctx) {
  const { section, data } = ctx;
  heading(section, data.heading, data.intro);
  const eras = list(data.eras);
  if (!eras.length) { ctx.markActReady(); return; }
  const rail = node('div', 'timeline-rail');
  const viewport = node('div', 'timeline-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', '时间轴');
  let page = 0;
  let timer;
  let playing = number(data.autoPlayMs, 3500) > 0 && !reduced.matches && eras.length > 1;
  const controls = node('div', 'actions');
  const previous = button('←', () => move(page - 1));
  previous.setAttribute('aria-label', '上一个节点');
  const next = button('→', () => move(page + 1));
  next.setAttribute('aria-label', '下一个节点');
  const play = button('', () => {
    if (playing) { playing = false; schedule(); }
    else {
      playing = true;
      if (page === eras.length - 1) move(0);
      else schedule();
    }
  });
  const pages = eras.map(era => {
    const panel = node('article', 'era');
    panel.style.setProperty('--card-accent', color(era.accent, 'var(--act-accent)'));
    panel.append(node('p', 'eyebrow', [era.year, era.badge].filter(Boolean).join(' · ')),
      node('h2', '', era.title), node('p', 'lead', era.summary));
    const cards = node('div', 'cards');
    for (const item of list(era.cards)) {
      const card = node('article', 'card');
      const visual = image(item.image);
      const art = node('div', 'card-art');
      art.append(visual || emblem());
      card.append(art, node('h3', '', item.title));
      if (item.subtitle) card.append(node('p', 'eyebrow', item.subtitle));
      card.append(node('p', '', item.note));
      cards.append(card);
    }
    panel.append(cards);
    return panel;
  });
  const stops = eras.map((era, index) => button(era.year || era.title || String(index + 1), () => move(index)));
  viewport.append(...pages);
  rail.append(...stops);
  controls.append(previous, play, next);
  section.append(rail, viewport, controls);

  function schedule() {
    clearTimeout(timer);
    play.textContent = playing ? '暂停' : page === eras.length - 1 ? '重播' : '自动播放';
    if (playing && !document.hidden) timer = setTimeout(() => move(page + 1), Math.max(350, number(data.autoPlayMs, 3500) || 3500));
  }
  function settle(index) {
    page = index;
    stops.forEach((stop, i) => {
      if (i === page) stop.setAttribute('aria-current', 'step');
      else stop.removeAttribute('aria-current');
    });
    previous.disabled = page === 0;
    next.disabled = page === eras.length - 1;
    if (next.disabled) { playing = false; ctx.markActReady(); }
    schedule();
  }
  function move(index) {
    const target = Math.max(0, Math.min(eras.length - 1, index));
    viewport.scrollTo({ left: target * viewport.clientWidth, behavior: 'instant' });
    settle(target);
  }
  viewport.addEventListener('scroll', () => {
    const index = Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth));
    if (index !== page && index >= 0 && index < eras.length) settle(index);
  }, { passive: true });
  viewport.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(page + (event.key === 'ArrowRight' ? 1 : -1));
  });
  document.addEventListener('visibilitychange', schedule, { signal: ctx.signal });
  reduced.addEventListener('change', () => { if (reduced.matches) playing = false; schedule(); }, { signal: ctx.signal });
  ctx.onDispose(() => clearTimeout(timer));
  play.hidden = eras.length === 1;
  settle(0);
}

function gallery(ctx) {
  const { section, data } = ctx;
  heading(section, data.heading, data.intro);
  const awards = node('div', 'cards awards');
  for (const award of list(data.awards)) {
    const card = node('article', 'card award');
    card.append(node('span', 'award-icon', award.icon || '✦'), node('h2', '', award.title), node('p', '', award.reason));
    awards.append(card);
  }
  const moments = list(data.moments);
  const categories = [...new Set(moments.map(item => item.category).filter(Boolean))];
  const filters = node('div', 'actions filters');
  const wall = node('div', 'cards');
  const choices = [null, ...categories];
  const options = choices.map(category => button(category || '全部', () => draw(category)));
  function draw(category) {
    options.forEach((option, index) => option.setAttribute('aria-pressed', String(category === choices[index])));
    wall.replaceChildren();
    for (const item of moments.filter(item => category === null || item.category === category)) {
      const card = node('article', 'card moment');
      const photo = image(item.image);
      if (photo) card.append(photo);
      card.append(node('p', 'eyebrow', [item.date, item.category].filter(Boolean).join(' · ')),
        node('h2', '', item.title), node('p', 'prose', item.note));
      const more = link('查看瞬间', item.link);
      if (more) card.append(more);
      wall.append(card);
    }
  }
  filters.append(...options);
  section.append(awards);
  if (categories.length) section.append(filters);
  section.append(wall);
  draw(null);
  ctx.markActReady();
}

function ritual(ctx) {
  const { section, data, meta, storageKey } = ctx;
  const copy = node('div', 'ritual-copy');
  heading(copy, data.heading, data.subtext);
  const logicalCount = Math.floor(number(data.candlesCount));
  const candleCount = logicalCount > 24 ? Math.min(24, Math.max(1, Math.floor(number(data.symbolicCap, 12)))) : logicalCount;
  const topperLabel = data.topperLabel || (logicalCount > 24 ? String(logicalCount) : logicalCount === 0 ? meta.milestone : '');
  const board = node('div', 'cake-board');
  board.setAttribute('role', 'img');
  const surface = node('div', 'cake-surface');
  const rest = node('div', 'cake-rest');
  const slice = node('div', 'cake-slice');
  surface.append(rest, slice);
  board.append(surface);
  const status = node('p', 'cake-status', candleCount ? '点亮愿望，吹熄烛光。' : '现在可以一起切蛋糕。');
  status.setAttribute('role', 'status');
  const mic = button('开启麦克风吹蜡烛');
  mic.setAttribute('aria-pressed', 'false');
  const breeze = button('按住吹气', null, 'primary breeze');
  const candles = button('拔下一根蜡烛');
  const clearCandles = button('一键收起蜡烛');
  const fallback = button('切一块蛋糕', null, 'primary');
  candles.hidden = clearCandles.hidden = fallback.hidden = true;
  const controls = node('div', 'actions cake-controls');
  controls.append(mic, breeze, candles, clearCandles, fallback);
  const notice = node('dialog');
  notice.setAttribute('aria-label', '切蛋糕');
  const cut = button('开始切蛋糕', null, 'primary');
  notice.append(node('h2', '', '一起切蛋糕'), node('p', '', '从中心划向边缘，两刀就能分出第一块。'), cut);
  const flavors = node('div', 'actions flavors');
  const flavorButtons = Object.entries({ citrus: '柑橘巧克力', strawberry: '草莓鲜奶油', vanilla: '经典香草', chocolate: '浓巧克力' }).map(([key, label]) => {
    const control = button(label);
    control.dataset.flavor = key;
    return control;
  });
  flavors.append(...flavorButtons);
  copy.append(flavors, status, controls);
  const presentation = node('div', 'cake-presentation');
  presentation.append(board);
  section.append(copy, presentation, notice);
  ctx.onDispose(window.MomentPartyCake.attach({
    board, rest, slice, status, mic, breeze, cut, fallback, candles, clearCandles, notice,
    candleCount, topperLabel, allow3D: ctx.allow3D,
    soundFocus: ctx.soundFocus, flavorButtons,
    initialFlavor: read(storageKey + '-flavor', data.defaultFlavor),
    rememberFlavor: flavor => save(storageKey + '-flavor', flavor),
    onComplete() {
      status.textContent = data.completedNote || '第一块蛋糕切好了。';
      ctx.markActReady();
    },
  }));
}

function letters(ctx) {
  const { section, data, privacy, act } = ctx;
  heading(section, data.heading, data.subtext);
  const dialog = $('letter-dialog');
  const body = $('letter-body');
  const clearLetter = () => body.replaceChildren();
  dialog.addEventListener('close', clearLetter, { signal: ctx.signal });
  ctx.onDispose(() => { if (dialog.open) dialog.close(); clearLetter(); });
  function envelopes(items) {
    const rack = node('div', 'cards envelopes');
    const keys = items.map((item, index) => JSON.stringify([act.id, item.id ?? index]));
    const controls = items.map((item, index) => {
      const control = button('', () => {
        $('letter-title').textContent = item.title || '来自' + (item.from || '亲友') + '的信';
        const author = [item.from, item.role].filter(Boolean).join(' · ');
        body.replaceChildren(node('p', 'eyebrow', author));
        const photo = image(item.photo, item.photoAlt || '');
        if (photo) body.append(photo);
        body.append(node('p', 'prose', item.text));
        const audioUrl = safeURL(item.audio);
        if (audioUrl) {
          const audio = node('audio');
          audio.src = audioUrl;
          audio.controls = true;
          audio.preload = 'none';
          body.append(audio);
        }
        body.scrollTop = 0;
        ctx.showDialog(dialog);
        ctx.opened.add(keys[index]);
        ctx.remember();
        update();
      }, 'envelope card');
      control.append(node('span', 'envelope-seal', '✦'), node('strong', '', item.title || item.from || '信笺'),
        node('span', 'eyebrow', [item.from, item.role].filter(Boolean).join(' · ')), node('small'));
      return control;
    });
    function update() {
      const next = keys.findIndex(key => !ctx.opened.has(key));
      controls.forEach((control, index) => {
        const seen = ctx.opened.has(keys[index]);
        control.disabled = Boolean(data.ordered && !seen && index !== next);
        control.lastElementChild.textContent = seen ? '已拆阅' : control.disabled ? '等待前一封' : '拆开信笺';
      });
      if (next < 0) ctx.markActReady();
    }
    rack.append(...controls);
    section.append(rack);
    if (!items.length) rack.append(node('p', '', '这一幕暂无信笺。'));
    update();
  }

  if (!data.sealed) { envelopes(list(data.items)); return; }
  const form = node('form', 'card lock');
  const label = node('label', '', '密信口令');
  const input = node('input');
  input.type = 'password';
  input.id = 'letters-passphrase';
  input.autocomplete = 'off';
  input.required = true;
  label.htmlFor = input.id;
  const submit = node('button', 'primary', '解锁信笺');
  const status = node('p', '', '');
  status.setAttribute('role', 'status');
  const hint = data.sealedHint || privacy.hint;
  if (hint) form.append(node('p', 'lead', hint));
  form.append(node('p', '', '本页使用浏览器本地加密，仅用于防路人顺手查看，不适合存放高敏影音或极弱口令。'),
    label, input, submit, status);
  section.append(form);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = '正在解锁…';
    try {
      const url = safeURL(data.sealedFile ?? './sealed-letters.json');
      if (!url) throw new Error('密信文件路径无效。');
      const passphrase = input.value;
      input.value = '';
      const envelope = await json(url, ctx.signal);
      const payload = await window.MomentCryptoLock.decryptSealedPayload(envelope, passphrase);
      if (ctx.signal.aborted) return;
      if (!Array.isArray(payload?.items)) throw new Error('密信内没有可读取的信笺。');
      form.remove();
      envelopes(payload.items);
    } catch (error) {
      if (ctx.signal.aborted) return;
      status.textContent = error instanceof TypeError ? '密信文件无法读取，请稍后重试。' : error.message;
      submit.disabled = false;
      input.focus();
    }
  });
}

function downloadVoucher(meta, item) {
  const text = [meta.title, item.name || item.label, item.detail, meta.date].filter(Boolean).join('\n\n') + '\n';
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const download = node('a');
  const slug = String(meta.slug).replace(/[^a-z0-9-]/gi, '-') || 'moment';
  const id = String(item.id ?? 'voucher').replace(/[^a-z0-9-]/gi, '-');
  download.download = slug + '-' + id + '.txt';
  download.href = url;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function gifts(ctx) {
  const { section, data, act, meta } = ctx;
  heading(section, data.heading, data.subtext);
  const shelf = node('div', 'cards vouchers');
  const entries = list(data.vouchers);
  function finishIfClaimed() {
    if (entries.every((item, index) => ctx.claimed.has(JSON.stringify([act.id, item.id ?? index])))) ctx.markActReady();
  }
  entries.forEach((item, index) => {
    const key = JSON.stringify([act.id, item.id ?? index]);
    const card = node('article', 'card voucher');
    card.style.setProperty('--card-accent', color(item.accent, 'var(--act-accent)'));
    const photo = image(item.image);
    if (photo) card.append(photo);
    const status = node('p', 'voucher-status');
    status.setAttribute('role', 'status');
    const control = button('', () => {
      if (ctx.claimed.has(key)) { downloadVoucher(meta, item); return; }
      if (!ctx.pay(item.price, key)) {
        status.textContent = '余额不足，可先完成其他章节。';
        return;
      }
      status.textContent = '纪念券已领取。';
      update();
      ctx.giftBurst();
      finishIfClaimed();
    }, 'primary');
    function update() {
      control.textContent = ctx.claimed.has(key) ? '下载纪念券' : ctx.free ? '免费领取/预约' : '领取纪念券';
    }
    update();
    card.append(node('p', 'eyebrow', item.label), node('h2', '', item.name), node('p', 'prose', item.detail));
    if (!ctx.free) card.append(node('p', 'eyebrow', number(item.price) + ' ' + ctx.currency));
    card.append(control, status);
    shelf.append(card);
  });
  section.append(shelf);
  const gift = data.finalGift;
  if (gift) {
    const card = node('article', 'card final-gift');
    const gate = gift.gate === 'after-letters' ? 'letters' : gift.gate === 'after-ritual' ? 'ritual' : null;
    const required = ctx.acts.filter(item => item.type === gate);
    const pending = required.filter(item => !ctx.completed.has(item.id));
    const locked = Boolean(gate && (pending.length || !required.length));
    const revealed = ctx.giftsOpened.has(act.id);
    const message = node('p', 'prose', gift.message);
    message.hidden = !revealed;
    const open = button(gift.buttonLabel || '打开压轴礼物', () => {
      ctx.giftsOpened.add(act.id);
      ctx.remember();
      message.hidden = false;
      open.hidden = true;
      ctx.giftBurst();
      ctx.markActReady();
    }, 'primary');
    open.disabled = locked;
    open.hidden = revealed;
    card.append(node('p', 'eyebrow', '压轴礼物'), node('h2', '', gift.name), open, message);
    if (locked && !revealed) {
      const steps = pending.map(item => item.navLabel).filter(Boolean).join('、') || (gate === 'letters' ? '拆阅信笺' : '完成蛋糕仪式');
      card.append(node('p', '', [gift.lockedHint, '待完成：' + steps].filter(Boolean).join(' ')));
    }
    section.append(card);
  }
  finishIfClaimed();
}

function finale(ctx) {
  const { section, data } = ctx;
  heading(section, data.heading, data.subline);
  section.append(lines(data.lines), node('p', 'closing-line', data.closingLine));
  const actions = node('div', 'actions finale-actions');
  actions.append(button('重温旅程', ctx.restart, 'primary'));
  const blessings = list(data.staticBlessings);
  if (blessings.length) {
    actions.append(button('祝福墙', () => {
      const entries = blessings.map(item => {
        const card = node('article', 'card');
        card.append(node('h3', '', item.author), node('p', 'eyebrow', item.tag), node('p', 'prose', item.message));
        return card;
      });
      $('blessings').replaceChildren(...entries);
      ctx.showDialog($('blessings-dialog'));
    }));
  }
  section.append(actions);
  ctx.markActReady();
}

json('./site.config.json')
  .then(start)
  .catch(error => stage.replaceChildren(node('p', 'load-error', '舞台未能启动。' + error.message)));
