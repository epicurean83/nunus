import { updateBasket } from './basket.js';
import { createWorld, drawWorld, eggSlots, findNest, jumpWorld, nestCount, round, speciesFound, stepWorld, takeEgg, turnCamera } from './world.js';

const keyDirections = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const movement = new Map();
const stick = { id: undefined, x: 0, y: 0 };
let stickBox;

const root = document.querySelector('main');
const canvas = root.querySelector('canvas');
const ctx = canvas.getContext('2d');
const stickArea = document.querySelector('#stick');
const lookArea = document.querySelector('#look');
let drag;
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
let world = createWorld();
let nearbyStatus = '';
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
let width;
let height;
let panel;
const positions = new Map();

const ink = '#fff8e8';
const muted = '#d7ded0';
const glass = '#172820e0';
const moss = '#b7dc84';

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
      return { title: '잠깐 쉬어가기', detail: '모은 알은 탐험을 마치면 바구니에 보관돼요.', primary: ['계속하기', start], secondary: ['탐험 마치기', finish] };
    case 'result':
      return {
        title: world.collected.size ? `알 ${world.collected.size}개 획득!` : '탐험을 마쳤어요',
        detail: message || '둥지를 찾아 다시 탐험해 보세요.',
        primary: saved ? ['다시 하기', start] : ['보관 다시 시도', saveResult],
        secondary: saved && world.collected.size > 0 ? ['바구니 열기', openBasket] : undefined,
      };
    case 'basket':
      return {
        title: basketLoaded ? `보관한 알 ${basket.count}개` : '내 알 바구니',
        detail: message || (basket.pending ? '만들다 만 선물 링크가 있어요.' :
          basket.count ? '알 한 개를 친구에게 선물할 수 있어요.' : '월드를 탐험하며 바구니를 채워요.'),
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
        detail: message || '왼쪽 조이스틱으로 이동하고 오른쪽 화면을 밀어 둘러보세요. 둥지가 비면 알을 가져와요.',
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
  const playing = mode === 'playing';
  const { primary, secondary, share } = description;
  lookArea.hidden = !playing;
  stickArea.hidden = !playing;
  primaryAction = primary[1];
  if (playing) {
    const size = Math.max(100, Math.min(126, Math.round(Math.min(width, height) * .33)));
    stickBox = { x, y: bottom - size, size };
    Object.assign(stickArea.style, {
      left: x + 'px', top: stickBox.y + 'px', width: size + 'px', height: size + 'px',
    });
    place('jump', '↑ 점프', x + w - 76, bottom - 48, 76, 48);
    place('primary', primary[0], x + w - 112, bottom - 110, 112, 52, 'interact');
  } else {
    const panelWidth = Math.min(400, w);
    const panelHeight = 184 + (share ? 52 : 0);
    panel = {
      x: x + (w - panelWidth) / 2,
      y: Math.max(y + 54, bottom - panelHeight - (height >= 460 ? 16 : 0)),
      w: panelWidth, h: panelHeight,
    };
    const left = panel.x + 14;
    const inner = panel.w - 28;
    const rowY = panel.y + 122;
    const secondaryWidth = secondary ? 106 : 0;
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
  box = { x: left, y, w: width - left - right, bottom };
  layout();
}

function drawStick() {
  const { x, y, size } = stickBox;
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * .45, 0, Math.PI * 2);
  ctx.fillStyle = '#1728207a';
  ctx.fill();
  ctx.strokeStyle = '#f1f7db8c';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + stick.x * size * .28, cy + stick.y * size * .28, size * .17, 0, Math.PI * 2);
  ctx.fillStyle = stick.id === undefined ? '#f1f7dbb5' : '#f1f7db';
  ctx.fill();
}

function drawHud(nearest) {
  const { x, y, w, bottom } = box;
  const near = nearest?.inReach;
  const open = nearest?.targeted && nearest.away;
  const status = world.time < world.noticeUntil ? world.notice :
    !near ? nearest.name + ' 둥지 · ' + Math.ceil(nearest.distance) + '칸' :
    !nearest.targeted ? '둥지 쪽으로 시야를 돌리세요.' :
    open ? nearest.name + ' 둥지가 비었어요!' : nearest.name + ' 둥지에 부모가 있어요.';
  round(ctx, x + 52, y, 82, 44, 11, glass);
  text(`알 ${world.collected.size} / ${nestCount}`, x + 93, y + 22, 15, ink, 'center', 800);

  ctx.font = '700 13px system-ui, sans-serif';
  const hintWidth = Math.min(w, ctx.measureText(status).width + 47);
  const hintX = x + (w - hintWidth) / 2;
  const hintY = y + 54;
  round(ctx, hintX, hintY, hintWidth, 34, 9, open ? '#dceacb' : glass);
  ctx.save();
  ctx.translate(hintX + 16, hintY + 17);
  ctx.rotate((nearest?.angle ?? 0) - Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fillStyle = open ? '#294c32' : moss;
  ctx.fill();
  ctx.restore();
  text(status, hintX + 30, hintY + 17, 13, open ? '#203a2c' : ink);

  const freeWidth = w - stickBox.size - 76;
  const slotSize = Math.min(34, Math.floor((freeWidth - 22) / 3));
  if (slotSize >= 27) {
    const slotX = x + stickBox.size + (freeWidth - 3 * slotSize - 8) / 2;
    eggSlots(world).forEach(({ color, count }, i) => {
      const sx = slotX + i * (slotSize + 4);
      const sy = bottom - slotSize;
      round(ctx, sx, sy, slotSize, slotSize, 7, count ? '#243f2bea' : '#172820b5');
      round(ctx, sx + 6, sy + 7, 9, 13, 3, count ? color : '#a5ad9a');
      text(String(count), sx + slotSize - 5, sy + slotSize - 8, 11, ink, 'right', 850);
    });
  }
  drawStick();
}

function paint() {
  if (!description || !width || !height) return;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  drawWorld(ctx, { x: 0, y: 0, w: width, h: height }, world);

  const nearest = mode === 'playing' ? findNest(world) : null;
  if (mode === 'playing') {
    drawHud(nearest);
  } else {
    ctx.fillStyle = '#10221850';
    ctx.fillRect(0, 0, width, height);
    round(ctx, panel.x, panel.y, panel.w, panel.h, 19, '#1c3026f5');
    const x = panel.x + 15;
    text(description.title, x, panel.y + 34, panel.w < 330 ? 25 : 29, ink, 'left', 850);
    wrap(description.detail, panel.w - 30, 14).forEach((line, i) => {
      text(line, x, panel.y + 69 + 19 * i, 14, muted, 'left', 600);
    });
  }
  for (const [button, bounds] of positions) {
    const { x, y, w, h, style } = bounds;
    const active = button.matches(':active');
    const highlighted = style === 'primary' || (style === 'interact' && nearest?.targeted && nearest.away);
    const color = button.disabled ? '#73826a' :
      highlighted ? (active ? '#d8efa9' : moss) : active ? '#3b5945' : glass;
    round(ctx, x, y, w, h, 11, color);
    const size = ['gallery', 'fullscreen', 'pause'].includes(button.id) ? 20 : 14;
    text(button.textContent, x + w / 2, y + h / 2, size, highlighted ? '#193222' : ink, 'center');
  }
}

function switchTo(next, status = '') {
  if (next !== 'playing') {
    drag = undefined;
    clearStick();
    movement.clear();
  }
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
  if (mode !== 'paused') world = createWorld();
  nearbyStatus = '';
  switchTo('playing', '');
  speak('조이스틱이나 방향키로 이동하세요. 화면 드래그 또는 Q, R로 시야를 돌릴 수 있어요.');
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
  resultId = world.collected.size ? randomId() : undefined;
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
    await storeReceipt(resultId, world.collected.size);
    saved = true;
    message = speciesFound(world).join(' · ') + ' 알을 바구니에 보관했어요.';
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
  if (mode !== 'playing') return;
  speak(takeEgg(world));
  if (world.collected.size === nestCount) finish();
  paint();
}

function update(dt) {
  const keys = new Set(movement.values());
  const ahead = Number(keys.has('up')) - Number(keys.has('down')) - stick.y;
  const across = Number(keys.has('right')) - Number(keys.has('left')) + stick.x;
  stepWorld(world, dt, ahead, across);
  const nest = findNest(world);
  const status = nest?.targeted ?
    nest.name + (nest.away ? ' 둥지가 비었어요!' : ' 둥지를 지키고 있어요.') : '';
  if (status && status !== nearbyStatus) speak(status);
  nearbyStatus = status;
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
lookArea.addEventListener('pointerdown', event => {
  if (mode !== 'playing' || drag || event.button !== 0) return;
  lookArea.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
lookArea.addEventListener('pointermove', event => {
  if (mode !== 'playing' || drag?.id !== event.pointerId) return;
  turnCamera(world, (event.clientX - drag.x) * .012, (event.clientY - drag.y) * .009);
  drag.x = event.clientX;
  drag.y = event.clientY;
  paint();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  lookArea.addEventListener(type, event => {
    if (drag?.id === event.pointerId) drag = undefined;
  });
}

function readStick(event) {
  const rect = stickArea.getBoundingClientRect();
  const dx = (event.clientX - rect.left - rect.width / 2) / (rect.width * .30);
  const dy = (event.clientY - rect.top - rect.height / 2) / (rect.height * .30);
  const length = Math.hypot(dx, dy);
  const strength = Math.max(0, Math.min(1, (length - .13) / .87));
  stick.x = length ? (dx / length) * strength : 0;
  stick.y = length ? (dy / length) * strength : 0;
  paint();
}

function clearStick() {
  if (stick.id !== undefined && stickArea.hasPointerCapture(stick.id)) {
    stickArea.releasePointerCapture(stick.id);
  }
  stick.id = undefined;
  stick.x = stick.y = 0;
}

stickArea.addEventListener('pointerdown', event => {
  if (mode !== 'playing' || stick.id !== undefined || event.button !== 0) return;
  stick.id = event.pointerId;
  stickArea.setPointerCapture(stick.id);
  readStick(event);
});
stickArea.addEventListener('pointermove', event => {
  if (event.pointerId === stick.id) readStick(event);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stickArea.addEventListener(type, event => {
    if (event.pointerId !== stick.id) return;
    clearStick();
    paint();
  });
}

function jump() {
  if (mode === 'playing') jumpWorld(world);
}

buttons.jump.addEventListener('click', jump);
window.addEventListener('blur', pause);
const lookKeys = { KeyQ: [-.15, 0], KeyR: [.15, 0], KeyT: [0, -.08], KeyV: [0, .08] };
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const look = lookKeys[event.code];
  if (mode === 'playing' && look) {
    event.preventDefault();
    turnCamera(world, ...look);
    paint();
    return;
  }
  const direction = keyDirections[event.code];
  if (mode === 'playing' && direction) {
    event.preventDefault();
    movement.set(event.code, direction);
  }
  if (event.repeat) return;
  if (event.code === 'KeyF') toggleFullscreen();
  if (event.code === 'Escape') pause();
  if (mode !== 'playing') return;
  if (event.code === 'KeyE') steal();
  if (event.code === 'Space' && !event.target.closest('a, button')) {
    event.preventDefault();
    jump();
  }
});
document.addEventListener('keyup', event => movement.delete(event.code));

window.render_game_to_text = () => JSON.stringify({
  mode, time: +world.time.toFixed(2), player: world.player, camera: world.look, joystick: { x: stick.x, y: stick.y }, eggs: world.collected.size,
  species: speciesFound(world), caught: world.caught, nearestNest: findNest(world),
  notice: world.time < world.noticeUntil ? world.notice : '',
  storedEggs: basket.count, hasPendingGift: Boolean(basket.pending), busy, message,
});
window.advanceTime = ms => {
  manualTime = true;
  cancelAnimationFrame(frame);
  let seconds = Math.max(0, Math.min(ms / 1000, 60));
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
