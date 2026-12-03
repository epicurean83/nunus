import { createArt } from './art.js';
import { columns, directions, entrance, key, makeMaze, rows } from './maze.js';

const main = document.querySelector('main');
const canvas = main.querySelector('canvas');
const ctx = canvas.getContext('2d');
const { box, oval, line, label, cloud, star, poop, hero, bottle, gate } = createArt(ctx);
const back = document.querySelector('#back');
const pause = document.querySelector('#pause');
const start = document.querySelector('#start');
const heroes = [...document.querySelectorAll('.hero')];
const arrows = [...document.querySelectorAll('[data-direction]')];
const status = document.querySelector('.status');
const targets = new Map();
const palettes = ['#a45458', '#765db4', '#488e7f', '#51769e'];
const path = new Set();
let mode = 'ready';
let selected = 0;
let maze = makeMaze();
let player = entrance;
let total = maze.bottles.size;
let message = '';
let gesture;
let wasFullscreen = false;
let field;
let width, height, left, right, top, bottom;

function place(element, x, y, w, h, fill, ink, textValue = element.textContent, size = 16) {
  element.hidden = false;
  Object.assign(element.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  targets.set(element, { x, y, w, h });
  box(x, y, w, h, 13, fill, element.matches(':focus-visible') ? '#fff9dc' : undefined);
  if (textValue) label(textValue, x + w / 2, y + h / 2, size, ink, w - 12);
}

function backdrop(won) {
  const gradient = ctx.createLinearGradient(0, 0, width * .4, height);
  gradient.addColorStop(0, won ? '#4675be' : '#44202b');
  gradient.addColorStop(1, won ? '#a996e5' : '#21131f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 37; i++) {
    const x = ((i * 73 + 16) % 311) / 311 * width;
    const y = ((i * 91 + 27) % 277) / 277 * height;
    star(x, y, i % 5 === 0 ? 5 : 2, won ? '#fff7cf80' : '#de8c6250');
  }
  if (won) {
    cloud(width * .1, height * .88, 122, '#e1dbff');
    cloud(width * .85, height * .94, 140, '#f6edff');
    cloud(width * .5, height + 6, 144, '#fff9ee');
  } else {
    poop(width * .09, height * .87, 100);
    poop(width * .91, height * .16, 82);
  }
}

function menu() {
  const wide = right - left > 560 && bottom - top < 480;
  const won = mode === 'won';
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2 + 23;
  const panelW = Math.min(right - left - 24, 480);
  const panelH = wide ? (won ? 238 : 274) : 360;
  const py = cy - panelH / 2;
  box(cx - panelW / 2 + 2, py + 7, panelW, panelH, 25, '#1b102650');
  box(cx - panelW / 2, py, panelW, panelH, 25, won ? '#45396e' : '#522a35', won ? '#cbbcf7' : '#8e4e4c');

  if (won) {
    cloud(cx, py + (wide ? 67 : 99), wide ? 68 : 91, '#eae6ff');
    hero(cx, py + (wide ? 44 : 73), wide ? 63 : 88, selected);
    star(cx - 73, py + 54, 10, '#ffdc83');
    star(cx + 75, py + 36, 13, '#fff2ad');
    label('구름 천국에 도착!', cx, py + (wide ? 115 : 167), 30, '#fff4c4', panelW - 24);
    label(heroes[selected].textContent + '의 탈출 성공 · 간장 ' + total + '병', cx,
      py + (wide ? 145 : 209), 15, '#f6edff', panelW - 24);
  } else {
    poop(cx, py + (wide ? 33 : 53), wide ? 49 : 85);
    label('똥 미로 대탈출', cx, py + (wide ? 70 : 105), 34, '#ffe4ab', panelW - 24);
    label('간장 병을 모아 구름 문을 열어요!', cx, py + (wide ? 99 : 141), 15, '#ffe5d1', panelW - 20);
    const gap = 6;
    const cardW = Math.min(91, (panelW - 26 - gap * 3) / 4);
    const cardY = py + (wide ? 117 : 170);
    const cardH = wide ? 68 : 90;
    heroes.forEach((button, i) => {
      const x = cx - (cardW * 4 + gap * 3) / 2 + i * (cardW + gap);
      const active = i === selected;
      place(button, x, cardY, cardW, cardH, active ? '#ffdb81' : palettes[i], '#fff', '');
      hero(x + cardW / 2, cardY + cardH * .39, Math.min(cardW * .92, cardH * .73), i);
      label(button.textContent, x + cardW / 2, cardY + cardH - 14, 14, active ? '#4b271f' : '#fff');
    });
    label('화살표를 누르거나 미로를 밀어서 이동', cx, py + (wide ? 202 : 278), 13, '#ffdecd', panelW - 20);
  }
  place(start, cx - 83, py + panelH - 60, 166, 46, '#ffda78', '#452329', start.textContent, 17);
}

function drawField() {
  const { x, y, cell } = field;
  const center = ([col, row]) => [x + (col + .5) * cell, y + (row + .5) * cell];
  box(x - 4, y - 4, columns * cell + 8, rows * cell + 8, 13, '#301b25', '#ac624d');
  box(x, y, columns * cell, rows * cell, 9, '#f9c788');
  maze.grid.forEach((row, r) => row.forEach((wall, c) => {
    const px = x + c * cell;
    const py = y + r * cell;
    const variant = (c * 13 + r * 7) % 5;
    if (wall) {
      box(px + .4, py + .4, cell - .8, cell - .8, cell * .22, '#653339');
      box(px + 1.2, py + 1, cell - 2.4, cell * .73, cell * .19,
        ['#a6533c', '#9e4d3a', '#ab5840', '#ad5841', '#994a37'][variant]);
      if (variant < 2) line([[px + cell * .24, py + cell * .26],
        [px + cell * .42, py + cell * .2], [px + cell * .6, py + cell * .25]], '#ce7950', Math.max(1, cell * .065));
      return;
    }
    if (variant !== 1) {
      oval(px + cell * .52, py + cell * .57, cell * .37, cell * .25, '#a15a40');
      oval(px + cell * .4, py + cell * .54, cell * .14, cell * .045, '#eaaa69');
    }
    if (path.has(key([c, r]))) oval(px + cell * .5, py + cell * .54, cell * .074, cell * .074, '#fff2c4');
    if (maze.bottles.has(key([c, r]))) bottle(...center([c, r]), cell * .86);
  }));
  star(...center(entrance), cell * .33, '#fff1c1');
  gate(...center(maze.exit), cell * .96, maze.bottles.size === 0);
  const [px, py] = center(player);
  oval(px, py, cell * .45, cell * .45, '#fff5c5');
  hero(px, py, cell * .95, selected);
}

function play() {
  const areaW = right - left;
  const areaH = bottom - top;
  const wide = areaW > areaH * 1.27;
  const cell = Math.floor(Math.min((areaW - (wide ? 211 : 24)) / columns,
    (areaH - (wide ? 86 : 236)) / rows, 43));
  const boardW = columns * cell;
  const boardH = rows * cell;
  const groupW = boardW + (wide ? 181 : 0);
  const boardX = (left + right - groupW) / 2;
  const boardY = wide ? (top + 66 + bottom - boardH) / 2
    : top + 103 + (areaH - 236 - boardH) / 2;
  field = { x: boardX, y: boardY, cell };

  const cx = wide ? boardX + boardW + 96 : (left + right) / 2;
  const controlsY = wide ? boardY + boardH / 2 - 22 : bottom - 104;
  const statsY = wide ? controlsY - 57 : top + 75;
  const statsW = wide ? 157 : Math.min(268, areaW - 26);
  box(cx - statsW / 2, statsY - 16, statsW, 32, 12, '#673744', '#a96d5c');
  bottle(cx - statsW / 2 + 19, statsY, 21);
  label('간장 ' + (total - maze.bottles.size) + ' / ' + total,
    cx + (wide ? 7 : -49), statsY, 15, '#ffe3a7');
  if (!wide) label(heroes[selected].textContent, cx + statsW * .30, statsY, 14, '#ffe5d4');

  drawField();
  if (mode === 'playing') {
    const points = [[0, 0], [-50, 49], [0, 49], [50, 49]];
    arrows.forEach((button, i) => {
      const [dx, dy] = points[i];
      place(button, cx + dx - 22, controlsY + dy, 44, 44, '#ffd782', '#542b32', button.textContent, 24);
    });
  }
  if (wide) label(message, cx, controlsY + 108, 12, '#ffe8c4', 166);
  else label(message, cx, boardY + boardH + 13, 12, '#ffe8c4', areaW - 16);
}

function render() {
  targets.clear();
  backdrop(mode === 'won');
  if (mode === 'ready' || mode === 'won') menu();
  else {
    play();
    if (mode === 'paused') {
      ctx.fillStyle = '#241426bd';
      ctx.fillRect(0, 0, width, height);
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      box(cx - 130, cy - 75, 260, 150, 22, '#663749', '#e2a46e');
      label('잠깐 쉬는 중', cx, cy - 33, 25, '#ffe4a8');
      place(start, cx - 76, cy + 5, 152, 46, '#ffda78', '#452329');
    }
  }
  place(back, left + 10, top + 8, 44, 44, '#693b4d', '#fff1d4', '←', 23);
  if (mode === 'playing' || mode === 'paused') {
    label('똥 미로 대탈출', (left + right) / 2, top + 30, 18, '#ffe6b6', right - left - 126);
  }
  if (mode === 'playing') place(pause, right - 54, top + 8, 44, 44, '#693b4d', '#fff1d4', 'Ⅱ', 21);
  for (const element of [start, pause, ...heroes, ...arrows]) element.hidden = !targets.has(element);
}

function resize() {
  width = main.clientWidth;
  height = main.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  const style = getComputedStyle(main);
  left = parseFloat(style.paddingLeft);
  right = width - parseFloat(style.paddingRight);
  top = parseFloat(style.paddingTop);
  bottom = height - parseFloat(style.paddingBottom);
  gesture = undefined;
  render();
}

function setMode(next, announcement) {
  mode = next;
  gesture = undefined;
  start.textContent = mode === 'won' ? '다시 하기' : mode === 'paused' ? '계속하기' : '시작';
  canvas.classList.toggle('playing', mode === 'playing');
  status.textContent = announcement;
  render();
  if (mode !== 'playing') start.focus({ preventScroll: true });
}

function suspend() {
  if (mode === 'playing') setMode('paused', '일시정지');
}

function enterFullscreen() {
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    main.requestFullscreen?.().catch(() => {});
  }
}

function startPlay() {
  enterFullscreen();
  if (mode !== 'paused') {
    maze = makeMaze();
    total = maze.bottles.size;
    player = entrance;
    path.clear();
    message = '간장 병을 모두 찾아요';
  }
  setMode('playing', message);
  pause.focus({ preventScroll: true });
  render();
}

function move(direction) {
  if (mode !== 'playing') return;
  const [dx, dy] = directions[direction];
  const [x, y] = player;
  const next = [x + dx, y + dy];
  if (maze.grid[next[1]]?.[next[0]] !== 0) return;
  path.add(key(player));
  player = next;
  if (maze.bottles.delete(key(player))) {
    message = maze.bottles.size ? '간장 ' + (total - maze.bottles.size) + '병 찾았다!'
      : '구름 문이 열렸어요!';
    status.textContent = message;
  }
  if (key(player) === key(maze.exit)) {
    if (!maze.bottles.size) {
      setMode('won', heroes[selected].textContent + ', 구름 천국에 도착! 탈출 성공!');
      return;
    }
    message = '간장 ' + maze.bottles.size + '병을 더 찾아요';
    status.textContent = message;
  }
  render();
}

heroes.forEach((button, i) => button.addEventListener('click', () => {
  selected = i;
  heroes.forEach((option, index) => option.setAttribute('aria-pressed', String(index === selected)));
  render();
}));
start.addEventListener('click', startPlay);
pause.addEventListener('click', suspend);
arrows.forEach(button => button.addEventListener('click', () => move(button.dataset.direction)));
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const direction = event.key.startsWith('Arrow') ? event.key.slice(5).toLowerCase() : '';
  if (mode === 'playing' && Object.hasOwn(directions, direction)) {
    event.preventDefault();
    move(direction);
  } else if (event.key.toLowerCase() === 'f' && !event.repeat) {
    if (document.fullscreenElement === main) document.exitFullscreen().catch(() => {});
    else enterFullscreen();
  } else if (event.key === 'Escape' && !document.fullscreenElement) suspend();
});
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === main;
  if (wasFullscreen && !active) suspend();
  wasFullscreen = active;
});
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });

canvas.addEventListener('pointerdown', event => {
  if (mode !== 'playing' || gesture || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = undefined;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => { if (gesture?.id === event.pointerId) gesture = undefined; });
}

main.addEventListener('focusin', render);
main.addEventListener('focusout', () => queueMicrotask(render));
new ResizeObserver(resize).observe(main);
resize();

window.render_game_to_text = () => JSON.stringify({
  mode, character: heroes[selected].textContent, player, exit: maze.exit, grid: maze.grid,
  bottles: [...maze.bottles].map(index => [index % columns, Math.floor(index / columns)]),
  total, message, field, targets: Object.fromEntries([...targets].map(([element, rect]) =>
    [element.id || element.dataset.direction || element.textContent, rect])),
  coordinates: 'grid: [column, row] from top left; field and targets: CSS pixels',
});
