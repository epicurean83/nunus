import { bindActions, bindPlayPointer, createGame } from '/shared/play.js';
import { createFallbackScene } from './fallback-scene.js';
import { createRunnerScene } from './runner-scene.js';
import { createRunnerFeedback } from './feedback.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const fallback = createFallbackScene(canvas, ctx, hash);
let scene = fallback;
canvas.dataset.renderer = 'canvas';

try {
  scene = createRunnerScene(canvas, ctx, hash, fallback, () => game.redraw());
} catch (error) {
  console.warn('Three.js runner could not start. Using the Canvas renderer.', error);
}

const feedback = createRunnerFeedback();

const distanceDisplay = document.querySelector('#distance');
const coinsDisplay = document.querySelector('#coins');
const laneWidth = 2.15;
let distance, coins, lane, playerX, jump, velocity, objects, nextRow, row;

function hash(value) {
  const mixed = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

function populate() {
  while (nextRow < distance + 95) {
    const obstacle = Math.floor(hash(row * 91 + 31) * 3) - 1;
    const reward = (obstacle + 2 + row % 2) % 3 - 1;
    objects.push({ x: obstacle * laneWidth, z: nextRow, kind: 'block' });
    objects.push({ x: reward * laneWidth, z: nextRow, kind: 'coin' });
    row++;
    nextRow += 10 + hash(row * 31) * 8;
  }
}

function reset() {
  distance = coins = lane = playerX = jump = velocity = 0;
  objects = [];
  row = 0;
  nextRow = 24;
  populate();
}

function update(dt) {
  const priorDistance = distance;
  distance += (9 + Math.min(distance / 65, 9)) * dt;
  playerX += (lane * laneWidth - playerX) * Math.min(1, dt * 12);
  if (dt > 0 && (jump > 0 || velocity > 0)) {
    const wasAirborne = jump > 0;
    jump = Math.max(0, jump + velocity * dt);
    velocity = jump === 0 ? 0 : velocity - 17 * dt;
    if (wasAirborne && jump === 0) feedback.play('land');
  }
  populate();
  for (const item of objects) {
    if (item.z < priorDistance - .8 || item.z > distance + .8 || Math.abs(item.x - playerX) > .89) continue;
    if (item.kind === 'coin' && jump < 1.15) {
      coins++;
      item.collected = true;
      feedback.play('coin');
    }
    if (item.kind === 'block' && jump < .79) {
      game.finish('장애물에 부딪혔어요!', Math.floor(distance) + ' m 달렸어요 · 코인 ' + coins + '개');
      feedback.play('crash');
      break;
    }
  }
  objects = objects.filter(item => !item.collected && item.z > distance - 8);
}

function draw() {
  scene.draw({ distance, playerX, jump, objects });
  distanceDisplay.textContent = Math.floor(distance);
  coinsDisplay.textContent = coins;
}

const game = createGame({
  reset, update, draw, resizeField: scene.resize, title: '달릴 준비 됐나요?',
  hint: '좌우로 밀어 이동 · 위로 밀거나 탭해서 점프',
  onStart: feedback.unlock,
  cancelInput() {
    cancelPointer();
    feedback.stop();
  },
});

function act(action) {
  if (action === 'jump') {
    if (jump === 0 && velocity === 0) {
      velocity = 6.8;
      feedback.play('jump');
    }
  } else {
    lane = Math.max(-1, Math.min(1, lane + (action === 'left' ? -1 : 1)));
  }
}

bindActions(game, {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
}, act);

let startX, startY, gestureHandled;
const swipeThreshold = 23;

function detectSwipe(event) {
  if (gestureHandled) return;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < swipeThreshold) return;
  gestureHandled = true;
  if (Math.abs(dx) >= Math.abs(dy)) act(dx < 0 ? 'left' : 'right');
  else if (dy < 0) act('jump');
}

const cancelPointer = bindPlayPointer(canvas, game, {
  start(event) {
    startX = event.clientX;
    startY = event.clientY;
    gestureHandled = false;
  },
  move: detectSwipe,
  end(event) {
    detectSwipe(event);
    if (!gestureHandled) act('jump');
  },
});

for (const button of document.querySelectorAll('[data-feedback]')) {
  const channel = button.dataset.feedback;
  const label = button.getAttribute('aria-label');
  if (!feedback.supports(channel)) {
    button.hidden = true;
    continue;
  }

  function reflect() {
    const active = feedback.enabled(channel);
    button.setAttribute('aria-pressed', String(active));
    button.title = label + (active ? ' 켜짐' : ' 꺼짐');
    button.textContent = (channel === 'sound' ? '♪' : '≋') + (active ? '' : '×');
  }

  button.addEventListener('click', () => {
    feedback.toggle(channel);
    reflect();
    game.redraw();
  });
  reflect();
}
game.redraw();
