import { updateBasket } from './basket.js';
import { drawCoop, egg, round } from './scene.js';

const duration = 24;
const maxCaught = 3;
const cycle = [
  { until: 1.2, away: false },
  { until: 3.0, away: true },
  { until: 4.4, away: false },
  { until: 5.6, away: true },
  { until: 7.3, away: false },
  { until: 9.4, away: true },
];

const root = document.querySelector('main');
const canvas = root.querySelector('canvas');
const ctx = canvas.getContext('2d');
const announcement = document.querySelector('#announcement');
const buttons = Object.fromEntries([...document.querySelector('#controls').children].map(node => [node.id, node]));
const fullscreenSupported = document.fullscreenEnabled && Boolean(root.requestFullscreen);
const giftFromUrl = () => new URLSearchParams(location.hash.slice(1)).get('gift');
const validGift = id => /^[0-9a-f]{32}$/.test(id ?? '');
let giftId = giftFromUrl();
const giftMessages = {
  missing: '선물 링크를 찾을 수 없어요.',
  own: '직접 만든 선물이에요. 친구에게 링크를 보내세요.',
  taken: '이미 다른 친구가 받은 선물이에요.',
  received: '선물 받은 알을 바구니에 넣었어요!',
};
let mode = validGift(giftId) ? 'receive' : 'ready';
let basket = { count: 0 };
let basketLoaded = false;
let elapsed = 0;
let eggs = 0;
let caught = 0;
let reaction = 0;
let cooldown = 0;
let away = false;
let resultId;
let saved = true;
let busy = false;
let message = giftId && !validGift(giftId) ? '선물 링크 주소를 확인해 주세요.' : '';
let giftNavigationPending = false;
let primaryAction;
let secondaryAction;
let shareAction;
let frame;
let lastFrame;
let manualTime = false;
let preferFullscreen = true;
let wasFullscreen = false;
let box;
let landscape;
let width;
let height;
let scene;
let panel;
const positions = new Map();

const ink = '#35291f';
const green = '#2e513d';
const muted = '#6a5142';

function speak(text) {
  announcement.textContent = text;
}

function randomId() {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function text(value, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function wrap(value, maxWidth, size, weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const lines = [];
  let line = '';
  for (const word of value.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function place(id, label, x, y, w, h, style = 'plain', disabled = false) {
  const button = buttons[id];
  button.hidden = false;
  button.textContent = label;
  if (button.tagName === 'BUTTON') button.disabled = disabled;
  Object.assign(button.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  positions.set(button, { x, y, w, h, style });
}

function gameDescription() {
  switch (mode) {
    case 'playing':
      return { title: '', detail: '', primary: ['알 가져오기', steal] };
    case 'paused':
      return { title: '잠깐 쉬어가기', detail: '준비되면 이어서 알을 모아요.', primary: ['계속하기', start] };
    case 'result':
      return {
        title: eggs ? `알 ${eggs}개 획득!` : '빈 바구니로 돌아왔어요',
        detail: message || (caught === maxCaught ? '닭에게 세 번 들켰어요.' : '시간이 다 됐어요.'),
        primary: saved ? ['다시 하기', start] : ['보관 다시 시도', saveResult],
        secondary: saved && eggs > 0 ? ['바구니 열기', openBasket] : undefined,
      };
    case 'basket':
      return {
        title: basketLoaded ? `보관한 알 ${basket.count}개` : '내 알 바구니',
        detail: message || (basket.pending ? '만들다 만 선물 링크가 있어요.' :
          basket.count ? '알 한 개를 친구에게 선물할 수 있어요.' : '닭장에서 알을 가져와 바구니를 채워요.'),
        primary: basket.pending ? ['링크 만들기 다시 시도', createGift] :
          basket.count ? ['알 1개 선물하기', createGift] : ['게임 시작', start],
        secondary: basket.count || basket.pending ? ['게임 시작', start] : undefined,
        share: basket.lastGift ? ['최근 선물 링크 복사', copyGift] : undefined,
      };
    case 'receive':
      return {
        title: '친구가 보낸 알',
        detail: message || '친구가 알 한 개를 선물했어요. 받아서 바구니에 담아 볼까요?',
        primary: giftMessages.received === message ? ['바구니 열기', leaveGift] : ['알 받기', receiveGift],
        secondary: ['게임으로', closeGift],
      };
    default:
      return {
        title: '닭 알 훔치기',
        detail: message || '닭이 뒤돌면 버튼을 탭! 24초 안에 알을 가져와요. 세 번 들키면 끝이에요.',
        primary: ['게임 시작', start],
      };
  }
}

let description;

function layout() {
  if (!width || !height) return;
  description = gameDescription();
  positions.clear();
  const { x, y, w, bottom } = box;
  let right = x + w;
  place('gallery', '←', x, y, 44, 44);
  if (fullscreenSupported) {
    right -= 44;
    place('fullscreen', wasFullscreen ? '⤢' : '⛶', right, y, 44, 44);
    right -= 8;
  }
  if (mode === 'playing') place('pause', 'Ⅱ', right - 44, y, 44, 44);
  else if (!['paused', 'basket', 'receive'].includes(mode) && !busy && saved) place('basket', '바구니', right - 62, y, 62, 44);
  const top = y + 54;
  const gap = 12;
  const panelWidth = landscape ? Math.min(380, w * .43) : w;
  const { primary, secondary, share } = description;
  const panelHeight = mode === 'playing' ? 143 : 178 + (share ? 52 : 0);
  panel = landscape
    ? { x: x + w - panelWidth, y: Math.max(top, (bottom + top - panelHeight) / 2), w: panelWidth, h: panelHeight }
    : { x, y: bottom - panelHeight, w: panelWidth, h: panelHeight };
  scene = landscape
    ? { x, y: top, w: w - panelWidth - gap, h: bottom - top }
    : { x, y: top, w, h: panel.y - top - gap };
  const left = panel.x + 12;
  const inner = panel.w - 24;
  const rowY = panel.y + (mode === 'playing' ? 88 : 118);
  const secondaryWidth = secondary ? (mode === 'result' ? 100 : 90) : 0;
  primaryAction = primary[1];
  const primaryWidth = secondary ? inner - secondaryWidth - 8 : inner;
  place('primary', busy ? '잠시만요…' : primary[0], left, rowY, primaryWidth, 46, 'primary', busy);
  if (secondary) {
    secondaryAction = secondary[1];
    place('secondary', secondary[0], left + inner - secondaryWidth, rowY, secondaryWidth, 46, 'plain', busy);
  }
  if (share) {
    shareAction = share[1];
    place('share', share[0], left, rowY + 52, inner, 44, 'plain', busy);
  }
  for (const button of Object.values(buttons)) {
    if (!positions.has(button)) button.hidden = true;
  }
  paint();
}

function resize() {
  const bounds = root.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const safe = getComputedStyle(root);
  const left = parseFloat(safe.paddingLeft) + 12;
  const right = parseFloat(safe.paddingRight) + 12;
  const y = parseFloat(safe.paddingTop) + 8;
  const bottom = height - parseFloat(safe.paddingBottom) - 10;
  const w = Math.min(1060, width - left - right);
  const x = left + (width - left - right - w) / 2;
  box = { x, y, w, bottom };
  landscape = w >= 570 && height < 650;
  layout();
}

function paint() {
  if (!description || !width || !height) return;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.fillStyle = '#f8ebd3';
  ctx.fillRect(0, 0, width, height);
  drawCoop(ctx, scene, { away: mode === 'ready' || mode === 'receive' || away, time: elapsed, eggs, reaction });

  const smallTitle = mode === 'ready' ? '누누스' : '닭 알 훔치기';
  text(smallTitle, box.x + 54, box.y + 22, 15, green, 'left', 850);

  round(ctx, panel.x, panel.y, panel.w, panel.h, 20, '#fff7e8');
  const x = panel.x + 14;
  const y = panel.y;
  const label = mode === 'playing' ? (away ? '지금! 닭이 등을 돌렸어요' : '조심! 닭이 지켜보고 있어요') : description.title;
  if (mode === 'playing') {
    round(ctx, x, y + 10, panel.w - 28, 5, 2, '#e6d8c1');
    const remaining = Math.max(0, 1 - elapsed / duration);
    if (remaining > 0) round(ctx, x, y + 10, (panel.w - 28) * remaining, 5, 2, '#7b9869');
    egg(ctx, x + 8, y + 34, 9);
    text(`알 ${eggs}개`, x + 23, y + 34, 15, ink);
    text(`들킴 ${caught}/${maxCaught}`, panel.x + panel.w / 2, y + 34, 14, muted, 'center');
    text(`${Math.ceil(duration - elapsed)}초`, panel.x + panel.w - 14, y + 34, 15, ink, 'right');
    round(ctx, x, y + 52, panel.w - 28, 28, 8, away ? '#dcebcf' : '#fae3d3');
    text(label, x + 10, y + 66, 14, away ? green : '#873c28');
  } else {
    text(label, x, y + 34, panel.w < 330 ? 25 : 29, ink, 'left', 850);
    wrap(description.detail, panel.w - 28, 14).forEach((line, i) => {
      text(line, x, y + 69 + 19 * i, 14, muted, 'left', 600);
    });
  }
  for (const [button, bounds] of positions) {
    const { x, y, w, h, style } = bounds;
    const active = button.matches(':active');
    const primary = style === 'primary';
    const color = primary ? (button.disabled || (mode === 'playing' && cooldown > 0) ? '#636d51' : active ? '#1f3b2b' : green) :
      active ? '#e2cdb1' : '#efdfc5';
    round(ctx, x, y, w, h, 12, color);
    const size = ['gallery', 'fullscreen', 'pause'].includes(button.id) ? 20 : 14;
    text(button.textContent, x + w / 2, y + h / 2, size, primary ? '#fff8ea' : ink, 'center');
  }
}

function switchTo(next, status = '') {
  mode = next;
  message = status;
  layout();
  speak(status || description.title);
}

function requestFullscreen() {
  if (fullscreenSupported && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
}

function start() {
  if (busy || !saved) return;
  if (preferFullscreen) requestFullscreen();
  if (mode !== 'paused') {
    elapsed = eggs = caught = cooldown = reaction = 0;
    away = false;
  }
  switchTo('playing', '');
  speak(away ? '닭이 등을 돌렸어요.' : '닭이 지켜보고 있어요.');
  root.focus({ preventScroll: true });
  lastFrame = undefined;
  if (!manualTime) frame = requestAnimationFrame(tick);
}

function pause() {
  if (mode !== 'playing') return;
  cancelAnimationFrame(frame);
  switchTo('paused');
  buttons.primary.focus({ preventScroll: true });
}

function finish() {
  cancelAnimationFrame(frame);
  resultId = eggs ? randomId() : undefined;
  saved = !resultId;
  switchTo('result');
  if (!saved) void saveResult();
  buttons.gallery.focus({ preventScroll: true });
}

async function loadBasket() {
  basket = await updateBasket();
  basketLoaded = true;
}

async function openBasket() {
  if (busy || !saved || mode === 'playing') return;
  switchTo('basket');
  try {
    await loadBasket();
    layout();
    speak(description.title);
  } catch {
    switchTo('basket', '이 브라우저에서 바구니를 열 수 없어요.');
  }
  buttons.primary.focus({ preventScroll: true });
}

async function storeReceipt(id, count) {
  basket = await updateBasket(state => {
    if (state.receipts[id]) return;
    state.receipts[id] = true;
    state.count += count;
  });
  basketLoaded = true;
}

async function submit(operation, fallback) {
  if (busy) return;
  busy = true;
  layout();
  speak('잠시만요.');
  try {
    await operation();
  } catch {
    message = fallback;
  } finally {
    busy = false;
    if (giftNavigationPending) {
      openGiftFromUrl();
    } else {
      layout();
      speak(message);
    }
  }
}

function saveResult() {
  return submit(async () => {
    await storeReceipt(resultId, eggs);
    saved = true;
    message = '가져온 알을 바구니에 보관했어요.';
  }, '알을 저장할 수 없어요. 다시 시도해 주세요.');
}

function withTimeout(operation) {
  let timeout;
  return Promise.race([
    operation,
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Gift request timed out')), 12000);
    }),
  ]).finally(() => clearTimeout(timeout));
}

function createGift() {
  return submit(async () => {
    const id = randomId();
    basket = await updateBasket(state => {
      if (state.pending || !state.count) return;
      state.count--;
      state.pending = id;
    });
    const pending = basket.pending;
    if (!pending) {
      message = '바구니에 선물할 알이 없어요.';
      return;
    }

    await withTimeout(import('./gifts.js').then(module => module.publishGift(pending)));
    basket = await updateBasket(state => {
      if (state.pending !== pending) return;
      state.lastGift = pending;
      delete state.pending;
    });
    message = '링크를 복사해 친구에게 보내세요. 한 명이 받을 수 있어요.';
  }, '링크를 만들지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
}

async function copyGift() {
  const url = new URL(location.pathname, location.origin);
  url.hash = 'gift=' + basket.lastGift;
  try {
    await navigator.clipboard.writeText(url.href);
    message = '복사한 링크를 친구에게 보내세요.';
  } catch {
    message = '복사할 수 없어요. 주소창의 링크를 친구에게 보내세요.';
    history.replaceState(null, '', url);
  }
  layout();
  speak(message);
}

function receiveGift() {
  return submit(async () => {
    await loadBasket();
    const status = await withTimeout(import('./gifts.js').then(module => module.claimGift(giftId)));
    if (status === 'received') await storeReceipt(giftId, 1);
    message = giftMessages[status];
  }, '알을 받지 못했어요. 연결과 브라우저 저장 공간을 확인해 주세요.');
}

function closeGift() {
  history.replaceState(null, '', location.pathname);
  switchTo('ready');
}

function leaveGift() {
  history.replaceState(null, '', location.pathname);
  void openBasket();
}

function openGiftFromUrl() {
  giftNavigationPending = busy;
  if (busy) return;
  cancelAnimationFrame(frame);
  giftId = giftFromUrl();
  if (validGift(giftId)) switchTo('receive');
  else switchTo('ready', giftId ? '선물 링크 주소를 확인해 주세요.' : '');
}

function steal() {
  if (mode !== 'playing' || cooldown > 0) return;
  cooldown = .58;
  reaction = away ? 1 : -1;
  if (away) {
    eggs++;
    speak(`알을 가져왔어요. 총 ${eggs}개.`);
  } else {
    caught++;
    speak(`들켰어요. ${caught}/${maxCaught}번.`);
    if (caught === maxCaught) finish();
  }
  paint();
}

function update(dt) {
  elapsed = Math.min(duration, elapsed + dt);
  cooldown = Math.max(0, cooldown - dt);
  reaction = Math.sign(reaction) * Math.max(0, Math.abs(reaction) - dt * 2);
  const cycleTime = elapsed % cycle.at(-1).until;
  const nextAway = cycle.find(phase => cycleTime < phase.until).away;
  if (nextAway !== away) {
    away = nextAway;
    speak(away ? '닭이 등을 돌렸어요.' : '닭이 지켜보고 있어요.');
  }
  if (elapsed >= duration) finish();
}

function tick(now) {
  if (mode !== 'playing') return;
  update(lastFrame === undefined ? 0 : Math.min((now - lastFrame) / 1000, .05));
  lastFrame = now;
  paint();
  if (mode === 'playing') frame = requestAnimationFrame(tick);
}

buttons.primary.addEventListener('click', () => primaryAction());
buttons.secondary.addEventListener('click', () => secondaryAction());
buttons.share.addEventListener('click', () => shareAction());
buttons.basket.addEventListener('click', openBasket);
buttons.pause.addEventListener('click', pause);
window.addEventListener('hashchange', openGiftFromUrl);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

function toggleFullscreen() {
  if (document.fullscreenElement === root) {
    preferFullscreen = false;
    document.exitFullscreen().catch(() => {});
  } else {
    preferFullscreen = true;
    requestFullscreen();
  }
}

buttons.fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === root;
  if (wasFullscreen && !active) pause();
  wasFullscreen = active;
  buttons.fullscreen.setAttribute('aria-label', active ? '전체화면 나가기' : '전체화면');
  resize();
});
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'KeyF') toggleFullscreen();
  if (event.code === 'Escape') pause();
  if (event.code === 'Space' && mode === 'playing' && !event.target.closest('a, button')) {
    event.preventDefault();
    steal();
  }
});

window.render_game_to_text = () => JSON.stringify({
  mode, remaining: +(duration - elapsed).toFixed(2), eggs, caught, away, cooldown: +cooldown.toFixed(2),
  storedEggs: basket.count, hasPendingGift: Boolean(basket.pending), busy, message,
});
window.advanceTime = ms => {
  manualTime = true;
  cancelAnimationFrame(frame);
  let seconds = Math.max(0, Math.min(ms / 1000, duration));
  while (mode === 'playing' && seconds > 0) {
    const step = Math.min(seconds, .02);
    update(step);
    seconds -= step;
  }
  paint();
};

resize();
new ResizeObserver(resize).observe(root);
speak(message || description.title);
