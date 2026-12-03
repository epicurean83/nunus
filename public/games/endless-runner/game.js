import { bindActions, bindPlayPointer, createGame } from '/shared/play.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
let width, height, focalLength;

function resizeField(viewWidth, viewHeight) {
  const aspect = viewWidth / viewHeight;
  const portrait = aspect < 1;
  width = canvas.width = Math.round(Math.max(portrait ? 540 : 960, aspect * 540));
  height = canvas.height = Math.round(width / aspect);
  focalLength = portrait ? 480 : 620;
}

const distanceDisplay = document.querySelector('#distance');
const coinsDisplay = document.querySelector('#coins');
const laneWidth = 2.15;
const terrain = [
  ['#83bf63', '#64a150', '#548b44'],
  ['#54bc91', '#409b76', '#367f60'],
  ['#c9ba69', '#a89952', '#8c8043'],
];
let distance, coins, lane, playerX, jump, velocity, objects, nextRow, row, cameraX;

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
  if (jump > 0 || velocity > 0) {
    jump = Math.max(0, jump + velocity * dt);
    velocity = jump === 0 ? 0 : velocity - 17 * dt;
  }
  populate();
  for (const item of objects) {
    if (item.z < priorDistance - .8 || item.z > distance + .8 || Math.abs(item.x - playerX) > .89) continue;
    if (item.kind === 'coin' && jump < 1.15) {
      coins++;
      item.collected = true;
    }
    if (item.kind === 'block' && jump < .79) {
      game.finish('장애물에 부딪혔어요!', Math.floor(distance) + ' m 달렸어요 · 코인 ' + coins + '개');
      break;
    }
  }
  objects = objects.filter(item => !item.collected && item.z > distance - 8);
}

// Perspective camera tilted down from behind the runner.
function polygon(vertices, fill) {
  ctx.beginPath();
  for (const [index, [x, y, z]] of vertices.entries()) {
    const depth = z + 8;
    const vertical = y - 4.6;
    const viewZ = depth * .966 - vertical * .259;
    if (viewZ < .5) return;
    const scale = focalLength / viewZ;
    const px = width / 2 + (x - cameraX) * scale;
    const py = Math.max(height * .41, height - 430) - (vertical * .966 + depth * .259) * scale;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function box(x, y, z, w, h, d, colors) {
  const left = x - w / 2;
  const right = x + w / 2;
  const near = z - d / 2;
  const far = z + d / 2;
  const top = y + h;
  if (top < 4.6) polygon([[left, top, near], [right, top, near], [right, top, far], [left, top, far]], colors[0]);
  if (cameraX < left) polygon([[left, y, near], [left, top, near], [left, top, far], [left, y, far]], colors[2]);
  if (cameraX > right) polygon([[right, y, near], [right, top, near], [right, top, far], [right, y, far]], colors[2]);
  polygon([[left, y, near], [right, y, near], [right, top, near], [left, top, near]], colors[1]);
}

function ground(x, z, w, length, color, y = 0) {
  polygon([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y, z + length], [x - w / 2, y, z + length]], color);
}

function tree(x, z, tint) {
  box(x, 0, z, .57, 2.3, .57, ['#c99768', '#9b6643', '#744b37']);
  box(x, 1.65, z, 2.1, 1.1, 2, tint);
  box(x, 2.65, z, 1.35, .75, 1.35, tint);
}

function character() {
  const step = Math.sin(distance * 2.6) * .27;
  const blue = ['#89e5ee', '#35aecd', '#267789'];
  const navy = ['#536280', '#364260', '#25304b'];
  const skin = ['#ffe6ab', '#efbd78', '#d5965c'];
  ground(playerX, -.6, 1.3, 1.15, '#806848', .015);
  box(playerX - .23, jump, step, .38, .59, .46, navy);
  box(playerX + .23, jump, -step, .38, .59, .46, navy);
  box(playerX, jump + .55, 0, .83, .67, .51, blue);
  box(playerX - .55, jump + .5, -step, .23, .6, .29, blue);
  box(playerX + .55, jump + .5, step, .23, .6, .29, blue);
  box(playerX, jump + 1.19, 0, .64, .58, .62, skin);
  box(playerX, jump + 1.65, .015, .71, .18, .68, ['#f7dd83', '#d88143', '#a95b30']);
}

function draw() {
  cameraX = playerX * .65;
  const sky = ctx.createLinearGradient(0, 0, 0, height * .55);
  sky.addColorStop(0, '#60b6e7');
  sky.addColorStop(1, '#e4f9ef');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f8efad';
  ctx.fillRect(width * .77, 18, 42, 42);

  const chunks = Math.floor(distance / 6);
  const scenery = [];
  // Clip ground strips at the camera so a new strip never leaves a hole at the bottom.
  for (let i = chunks + 19; i >= chunks - 2; i--) {
    const z = i * 6 - distance;
    const near = Math.max(-6.7, z);
    const length = z + 6 - near;
    if (length <= 0) continue;
    const tint = terrain[Math.floor(Math.max(0, i) / 15) % terrain.length];
    ground(0, near, 145, length, tint[i % 2 === 0 ? 0 : 1]);
    ground(0, near, 7, length, i % 2 === 0 ? '#d9b47b' : '#d2aa74', .008);
    for (const x of [-1.075, 1.075]) ground(x, near, .045, Math.min(length, 2), '#efd098', .015);
    if (z < -5) continue;
    for (const side of [-1, 1]) {
      const x = side * (5 + hash(i * 55 + side) * 11);
      scenery.push({ z, draw: () => tree(x, z, tint) });
      const hillX = side * (20 + hash(i * 444 + side) * 26);
      const hillHeight = 1 + hash(i * 777 + side) * 3;
      scenery.push({ z: z + 2, draw: () => box(hillX, 0, z + 2, 8, hillHeight, 5, tint) });
    }
  }
  for (const item of objects) {
    const z = item.z - distance;
    if (z < -5.5) continue;
    scenery.push({ z, draw: () => {
      if (item.kind === 'block') {
        box(item.x, 0, z, 1.42, .9, 1.37, ['#ffcc80', '#b66443', '#914935']);
        box(item.x, .9, z, 1.48, .11, 1.43, ['#ffdf91', '#e99b58', '#bb7043']);
      } else {
        const spin = .16 + .35 * Math.abs(Math.cos(distance * .42 + z * .07));
        box(item.x, .55 + .12 * Math.sin(distance), z, spin, .52, .2, ['#fff3a4', '#ffd34d', '#e18e2d']);
      }
    } });
  }
  scenery.push({ z: 0, draw: character });
  scenery.sort((a, b) => b.z - a.z);
  for (const item of scenery) item.draw();
  distanceDisplay.textContent = Math.floor(distance);
  coinsDisplay.textContent = coins;
}

const game = createGame({
  reset, update, draw, resizeField, title: '달릴 준비 됐나요?',
  hint: '좌우로 밀어 이동 · 위로 밀거나 탭해서 점프',
  cancelInput: () => cancelPointer(),
});

function act(action) {
  if (action === 'jump') {
    if (jump === 0 && velocity === 0) velocity = 6.8;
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
