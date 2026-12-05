import { createArt } from './art.js';
import { levels } from './maze.js';
import { createAdventure } from './adventure.js';
import { drawWorld } from './world.js';

const main = document.querySelector('main');
const canvas = main.querySelector('canvas');
const ctx = canvas.getContext('2d');
const art = createArt(ctx);
const { box, label, cloud, star, poop, hero, bottle, line } = art;
const back = document.querySelector('#back');
const pause = document.querySelector('#pause');
const start = document.querySelector('#start');
const heroes = [...document.querySelectorAll('.hero')];
const joystick = document.querySelector('#joystick');
const status = document.querySelector('.status');
const jump = document.querySelector('#jump');
const crouch = document.querySelector('#crouch');
const held = new Map();
const targets = new Map();
const positions = new Map();
const palettes = ['#a45458', '#765db4', '#488e7f', '#51769e'];
let mode = 'ready';
let selected = 0;
let adventure = createAdventure();
let animation;
let pulse;
let previous;
let time = 0;
let announced;
let gesture;
let stick;
let wasFullscreen = false;
let field;
let width, height, left, right, top, bottom;

function placeTarget(element, x, y, w, h) {
  const previousBox = positions.get(element);
  if (!previousBox || previousBox.x !== x || previousBox.y !== y || previousBox.w !== w || previousBox.h !== h) {
    Object.assign(element.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    positions.set(element, { x, y, w, h });
  }
  if (element.hidden) element.hidden = false;
  targets.set(element, positions.get(element));
}

function place(element, x, y, w, h, fill, ink, textValue = element.textContent, size = 16) {
  placeTarget(element, x, y, w, h);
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
    label(heroes[selected].textContent + '의 탈출 성공 · 간장 ' + adventure.state.bottles + '병', cx,
      py + (wide ? 145 : 209), 15, '#f6edff', panelW - 24);
  } else {
    poop(cx, py + (wide ? 33 : 53), wide ? 49 : 85);
    label('똥 미로 대탈출', cx, py + (wide ? 70 : 105), 34, '#ffe4ab', panelW - 24);
    label('똥 건물 3층을 올라 천국 문을 찾아요!', cx, py + (wide ? 99 : 141), 15, '#ffe5d1', panelW - 20);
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
    label('왼쪽 조이스틱으로 걷고, 화면을 밀어 둘러봐요', cx, py + (wide ? 202 : 278), 13, '#ffdecd', panelW - 20);
  }
  place(start, cx - 83, py + panelH - 60, 166, 46, '#ffda78', '#452329', start.textContent, 17);
}

function play() {
  const state = adventure.state;
  field = { x: 0, y: 0, w: width, h: height };
  drawWorld(ctx, art, state, field, selected, time);

  const areaW = right - left;
  const areaH = bottom - top;
  const center = (left + right) / 2;
  const wide = areaW > areaH * 1.27;
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, '#241625a8');
  shade.addColorStop(.28, '#20162400');
  shade.addColorStop(.62, '#20162400');
  shade.addColorStop(1, '#201020cc');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  if (state.transition) {
    const veil = Math.sin(state.transition.time / state.transition.duration * Math.PI) * .72;
    ctx.fillStyle = state.transition.kind === 'fall' ? `rgba(50,28,47,${veil})` : `rgba(255,219,151,${veil})`;
    ctx.fillRect(0, 0, width, height);
  }

  box(center - 105, top + 57, 210, 34, 11, '#422735ec', '#bb8c79');
  hero(center - 85, top + 74, 29, selected);
  label((state.floor + 1) + ' / ' + levels.length + '층  ·  ' + heroes[selected].textContent,
    center - 10, top + 74, 14, '#ffe6b6');
  bottle(center + 61, top + 74, 20);
  label(String(state.bottles), center + 82, top + 74, 14, '#ffe6b6');

  const effect = state.effect && (state.effect.kind === 'fast' ? '빠른 똥' : '느린 똥');
  const messageY = wide ? bottom - 34 : bottom - 151;
  const messageW = Math.min(wide ? areaW - 322 : areaW - 20, 342);
  box(center - messageW/2, messageY - 14, messageW, 28, 9, '#392535ed');
  label(state.message, center, messageY, 13, '#fff0ce', messageW - 15);
  if (effect) {
    box(center - 58, top + 96, 116, 25, 9, state.effect.kind === 'fast' ? '#38654b' : '#5d4782');
    label(effect + ' ' + Math.ceil(state.effect.time) + '초', center, top + 108, 12, '#fff4d5');
  }

  if (mode !== 'playing') return;
  const diameter = wide ? 116 : 112;
  const stickX = left + 17;
  const stickY = bottom - diameter - 15;
  placeTarget(joystick, stickX, stickY, diameter, diameter);
  const cx = stickX + diameter / 2;
  const cy = stickY + diameter / 2;
  box(stickX, stickY, diameter, diameter, diameter / 2, '#29233793', '#ffead27a');
  box(cx - 34, cy - 34, 68, 68, 34, '#29233740', '#fcedd136');
  for (const [dx, dy] of [[0,-1], [0,1], [-1,0], [1,0]]) {
    line([[cx+dx*43,cy+dy*43],[cx+dx*49,cy+dy*49]], '#ffebcabf', 2);
  }
  const knobX = cx + (stick?.x ?? 0) * 31;
  const knobY = cy + (stick?.y ?? 0) * 31;
  box(knobX - 22, knobY - 20, 44, 44, 22, '#21152b91');
  box(knobX - 22, knobY - 22, 44, 44, 22, stick ? '#ffc48a' : '#d9c2abbf', '#fff0c9');

  actionButton(jump, right - 81, bottom - 94, 66, 'jump', state.velocity > .05);
  const crouchLabel = state.crouched ? '일어나기' : '기어가기';
  if (crouch.textContent !== crouchLabel) {
    crouch.textContent = crouchLabel;
    crouch.setAttribute('aria-pressed', String(state.crouched));
  }
  actionButton(crouch, right - 145, bottom - 70, 56, 'crouch', state.crouched);
}

function actionButton(button, x, y, size, action, active) {
  placeTarget(button, x, y, size, size);
  const cx = x + size / 2;
  const cy = y + size / 2 - 8;
  const fill = action === 'jump' ? (active ? '#ffd79d' : '#a5593fe8')
    : (active ? '#a7dff0' : '#33445be8');
  const ink = active ? '#2d2339' : '#fff5df';
  box(x, y, size, size, size / 2, fill, button.matches(':focus-visible') ? '#fff' : '#ffe6bc9e');
  if (action === 'jump') {
    line([[cx,cy+8],[cx,cy-9]], ink, 3);
    line([[cx-7,cy-2],[cx,cy-9],[cx+7,cy-2]], ink, 3);
  } else {
    box(cx+5, cy-6, 7, 7, 3, ink);
    line([[cx-10,cy+7],[cx-5,cy+1],[cx+4,cy+2],[cx+9,cy+6]], ink, 3);
    line([[cx-6,cy+7],[cx+3,cy+7]], ink, 3);
  }
  label(button.textContent, cx, y + size - 15, 11, ink, size - 9);
}

function render() {
  targets.clear();
  if (mode === 'ready' || mode === 'won') {
    backdrop(mode === 'won');
    menu();
  }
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
  for (const element of [start, pause, jump, crouch, ...heroes, joystick]) {
    if (!element.hidden && !targets.has(element)) element.hidden = true;
  }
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
  clearInput();
  render();
}

function clearInput() {
  if (stick && joystick.hasPointerCapture(stick.id)) joystick.releasePointerCapture(stick.id);
  if (gesture && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id);
  stick = undefined;
  gesture = undefined;
  pulse = undefined;
  held.clear();
}

function setMode(next, announcement) {
  mode = next;
  clearInput();
  if (mode !== 'playing' && document.pointerLockElement === canvas) document.exitPointerLock();
  cancelAnimationFrame(animation);
  previous = undefined;
  if (mode === 'playing') animation = requestAnimationFrame(frame);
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
    adventure = createAdventure();
    time = 0;
    announced = undefined;
  }
  setMode('playing', adventure.state.message);
  canvas.focus({ preventScroll: true });
}

function tick(seconds) {
  if (mode !== 'playing') return;
  time += seconds;
  const active = new Set([...held.values()].map(input => input.direction));
  if (pulse) {
    active.add(pulse.direction);
    pulse.time -= seconds;
    if (pulse.time <= 0) pulse = undefined;
  }
  adventure.look((Number(active.has('turnRight')) - Number(active.has('turnLeft'))) * seconds * 1.8);
  const power = Math.max(0, ((stick?.magnitude ?? 0) - .12) / .88);
  const response = power > 0 ? power ** 1.25 / stick.magnitude : 0;
  adventure.advance(seconds,
    (stick?.x ?? 0) * response + Number(active.has('right')) - Number(active.has('left')),
    -(stick?.y ?? 0) * response + Number(active.has('up')) - Number(active.has('down')));
  const state = adventure.state;
  if (state.won) {
    setMode('won', heroes[selected].textContent + ', 구름 천국에 도착! 탈출 성공!');
    return;
  }
  if (state.transition) clearInput();
  if (state.message !== announced) {
    announced = state.message;
    status.textContent = announced;
  }
}

function frame(now) {
  tick(previous === undefined ? 0 : Math.min((now - previous) / 1000, .05));
  previous = now;
  if (mode === 'playing') {
    render();
    animation = requestAnimationFrame(frame);
  }
}

heroes.forEach((button, i) => button.addEventListener('click', () => {
  selected = i;
  heroes.forEach((option, index) => option.setAttribute('aria-pressed', String(index === selected)));
  render();
}));
start.addEventListener('click', startPlay);
pause.addEventListener('click', suspend);
for (const [button, action] of [[jump, 'jump'], [crouch, 'crouch']]) {
  button.addEventListener('pointerdown', event => {
    if (mode === 'playing' && event.button === 0) adventure[action]();
  });
  button.addEventListener('click', event => {
    if (mode === 'playing' && event.detail === 0) adventure[action]();
  });
}
function moveStick(event) {
  const bounds = joystick.getBoundingClientRect();
  const radius = bounds.width * .31;
  const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
  const y = (event.clientY - bounds.top - bounds.height / 2) / radius;
  const magnitude = Math.hypot(x, y);
  const clamp = Math.max(1, magnitude);
  stick = { id: event.pointerId, x: x / clamp, y: y / clamp, magnitude: Math.min(1, magnitude) };
}

joystick.addEventListener('pointerdown', event => {
  if (event.button !== 0 || mode !== 'playing' || adventure.state.transition || stick) return;
  event.preventDefault();
  joystick.setPointerCapture(event.pointerId);
  moveStick(event);
});
joystick.addEventListener('pointermove', event => {
  if (stick?.id === event.pointerId) moveStick(event);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => { if (stick?.id === event.pointerId) stick = undefined; });
}
const keyDirections = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', KeyQ: 'turnLeft', KeyE: 'turnRight',
};
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const direction = keyDirections[event.code];
  if (mode === 'playing' && direction) {
    event.preventDefault();
    if (!event.repeat) held.set(event.code, { direction, start: time });
  } else if (mode === 'playing' && event.code === 'Space' && !event.target.closest('button, a')) {
    event.preventDefault();
    if (!event.repeat) adventure.jump();
  } else if (mode === 'playing' && (event.code === 'ShiftLeft' || event.code === 'ShiftRight')) {
    if (!event.repeat) adventure.crouch();
  } else if (event.code === 'KeyF' && !event.repeat) {
    if (document.fullscreenElement === main) document.exitFullscreen().catch(() => {});
    else enterFullscreen();
  } else if (event.key === 'Escape' && !document.fullscreenElement && !document.pointerLockElement) suspend();
});
document.addEventListener('keyup', event => {
  const input = held.get(event.code);
  if (input && time === input.start) pulse = { direction: input.direction, time: .04 };
  held.delete(event.code);
});
window.addEventListener('blur', clearInput);
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === main;
  if (wasFullscreen && !active) suspend();
  wasFullscreen = active;
});
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });

canvas.addEventListener('pointerdown', event => {
  if (mode !== 'playing' || gesture || event.button !== 0 || document.pointerLockElement === canvas) return;
  canvas.setPointerCapture(event.pointerId);
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
});
canvas.addEventListener('pointermove', event => {
  if (mode !== 'playing') return;
  if (document.pointerLockElement === canvas) {
    adventure.look(event.movementX * .003, -event.movementY * .003);
  } else if (gesture?.id === event.pointerId) {
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const sign = event.pointerType === 'mouse' ? 1 : -1;
    adventure.look(sign * dx * .007, -sign * dy * .006);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    gesture.travel += Math.abs(dx) + Math.abs(dy);
  }
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  if (event.pointerType === 'mouse') {
    canvas.focus({ preventScroll: true });
    if (gesture.travel < 6) canvas.requestPointerLock?.()?.catch(() => {});
  }
  gesture = undefined;
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => { if (gesture?.id === event.pointerId) gesture = undefined; });
}

main.addEventListener('focusin', render);
main.addEventListener('focusout', () => queueMicrotask(render));
new ResizeObserver(resize).observe(main);
resize();

window.render_game_to_text = () => {
  const state = adventure.state;
  return JSON.stringify({
    mode, character: heroes[selected].textContent, floor: state.floor + 1,
    player: [state.x, state.z], height: state.y, yaw: state.yaw, pitch: state.pitch,
    crouched: state.crouched, velocity: state.velocity, effect: state.effect, transition: state.transition,
    bottles: state.bottles, collected: [...state.collected], message: state.message,
    stick: stick && { x: stick.x, y: stick.y },
    map: levels[state.floor], field, targets: Object.fromEntries([...targets].map(([element, rect]) =>
      [element.id || element.dataset.direction || element.textContent, rect])),
  });
};
window.advanceTime = milliseconds => {
  const steps = Math.max(1, Math.ceil(milliseconds / 16));
  for (let i = 0; i < steps; i++) tick(milliseconds / steps / 1000);
  render();
};
