import { bindActions, bindPlayPointer, createGame } from '/shared/play.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const landscapeWidth = canvas.width;
const fieldHeight = canvas.height;
let width = landscapeWidth;
let height = fieldHeight;
let fieldOffset = 0;
const healthDisplay = document.querySelector('#health');
const waveDisplay = document.querySelector('#wave');
const scoreDisplay = document.querySelector('#score');
const maxHealth = 8;
const waves = 4;
const cannon = { x: 191, y: 386 };
const lanes = [302, 388, 473];
let health, wave, score, angle, cooldown, pending, nextEnemy, enemies, shots, bursts, time;
let aiming = false;
let heldFor = 0;
let firedWhileHeld = false;

function resizeField(viewWidth, viewHeight) {
  const aspect = viewWidth / viewHeight;
  const minimumWidth = aspect < 1 ? 640 : landscapeWidth;
  const nextWidth = Math.round(Math.max(minimumWidth, aspect * fieldHeight));
  const ratio = (nextWidth - cannon.x) / (width - cannon.x);
  for (const entity of [...enemies, ...shots]) entity.x = cannon.x + (entity.x - cannon.x) * ratio;
  width = canvas.width = nextWidth;
  height = canvas.height = Math.round(width / aspect);
  fieldOffset = Math.round((height - fieldHeight) * .57);
}

function enemySpeedScale() {
  return (width - cannon.x) / (landscapeWidth - cannon.x);
}

function waveSize(number) {
  return 4 + number * 2;
}

function reset() {
  health = maxHealth;
  wave = 1;
  score = angle = cooldown = time = 0;
  pending = waveSize(wave);
  nextEnemy = 1.3;
  enemies = [];
  shots = [];
  bursts = [];
}

function spawn() {
  const index = waveSize(wave) - pending;
  const armored = wave >= 2 && index % 3 === 2;
  enemies.push({
    x: width + 20,
    y: lanes[(index + wave - 1) % lanes.length],
    speed: 85 + wave * 15 + (index % 2) * 16 - (armored ? 17 : 0),
    hp: armored ? 2 : 1,
    armored,
  });
  pending--;
  nextEnemy = 1.18 - wave * .13;
}

function fire() {
  if (cooldown > 0) return false;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  shots.push({ x: cannon.x + dx * 46, y: cannon.y + dy * 46, vx: dx * 670, vy: dy * 670 });
  cooldown = .28;
  return true;
}

function update(dt) {
  time += dt;
  cooldown = Math.max(0, cooldown - dt);
  if (aiming) {
    heldFor += dt;
    if (heldFor >= .18 && fire()) firedWhileHeld = true;
  }
  nextEnemy -= dt;
  if (pending && nextEnemy <= 0) spawn();

  const speedScale = enemySpeedScale();
  for (const enemy of enemies) enemy.x -= enemy.speed * speedScale * dt;
  for (const shot of shots) {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    const hit = enemies.find(enemy =>
      enemy.hp > 0 && Math.abs(enemy.x - shot.x) < 33 && Math.abs(enemy.y - shot.y) < 29);
    if (hit) {
      hit.hp--;
      shot.spent = true;
      bursts.push({ x: hit.x, y: hit.y, life: .24 });
      if (hit.hp === 0) score++;
    }
  }
  for (const burst of bursts) burst.life -= dt;
  bursts = bursts.filter(burst => burst.life > 0);
  shots = shots.filter(shot => !shot.spent && shot.x < width + 20 && shot.y > -fieldOffset - 20 && shot.y < height - fieldOffset + 20);
  enemies = enemies.filter(enemy => {
    if (enemy.hp === 0) return false;
    if (enemy.x > cannon.x + 16) return true;
    health = Math.max(0, health - 1);
    bursts.push({ x: cannon.x, y: enemy.y, life: .24 });
    return false;
  });

  if (health === 0) {
    game.finish('성이 무너졌어요!', '몬스터 ' + score + '마리를 막았어요.');
  } else if (pending === 0 && enemies.length === 0) {
    if (wave === waves) {
      game.finish('성을 지켰어요!', '모든 웨이브를 버텼어요 · 막아낸 적 ' + score + '마리');
    } else {
      wave++;
      pending = waveSize(wave);
      nextEnemy = 1.8;
    }
  }
}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ridge(points, color) {
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (const [x, y] of points) ctx.lineTo(x * width / landscapeWidth, y);
  ctx.lineTo(width, height);
  ctx.fillStyle = color;
  ctx.fill();
}

function castle() {
  rect(0, 249, 161, 232, '#51496a');
  rect(0, 213, 118, 273, '#807895');
  rect(118, 270, 38, 211, '#66617e');
  for (const left of [0, 43, 86]) rect(left, 188, 31, 37, '#a59bbb');
  rect(0, 225, 118, 9, '#a59bbb');
  for (let column = 0; column < 4; column++) {
    for (let tier = 0; tier < 5; tier++) {
      rect(column * 31 + (tier % 2) * 11, 256 + tier * 45, 20, 5, '#716981');
    }
  }
  rect(37, 275, 24, 48, '#3e3358');
  rect(42, 284, 14, 29, '#f8bf73');
  rect(34, 396, 58, 91, '#392f52');
  rect(41, 406, 43, 81, '#6d4c59');
  rect(53, 149, 5, 60, '#e6cba7');
  ridgeFlag();
}

function ridgeFlag() {
  ctx.beginPath();
  ctx.moveTo(58, 151);
  ctx.lineTo(105, 160);
  ctx.lineTo(58, 177);
  ctx.fillStyle = '#e4878c';
  ctx.fill();
}

function monster(enemy) {
  const { x, y, hp, armored } = enemy;
  const hop = Math.sin(time * 11 + y) * 4;
  rect(x - 26, y + 25, 52, 5, '#493660');
  rect(x - 19, y + 12 + hop, 12, 14, '#323850');
  rect(x + 8, y + 12 + hop, 12, 14, '#323850');
  rect(x - 25, y - 21 + hop, 50, 43, armored ? '#e7a354' : '#75bca0');
  rect(x - 21, y - 27 + hop, 11, 10, armored ? '#ffd485' : '#ace0ae');
  rect(x + 10, y - 27 + hop, 11, 10, armored ? '#ffd485' : '#ace0ae');
  rect(x - 18, y - 10 + hop, 9, 9, '#251e42');
  rect(x + 3, y - 10 + hop, 9, 9, '#251e42');
  rect(x - 9, y + 7 + hop, 12, 4, '#251e42');
  if (armored) {
    rect(x - 24, y - 39, 48, 5, '#53344b');
    rect(x - 24, y - 39, 24 * hp, 5, '#f8dd99');
  }
}

function draw() {
  const sky = ctx.createLinearGradient(0, 0, 0, fieldOffset + 350);
  sky.addColorStop(0, '#302655');
  sky.addColorStop(1, '#d1819a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  circle(width * .76, 95 + fieldOffset * .58, 47, '#ffdb9e');
  ctx.save();
  ctx.translate(0, fieldOffset);
  ridge([[0, 239], [183, 141], [302, 204], [434, 156], [613, 232], [810, 140], [960, 224]], '#795681');
  ridge([[0, 272], [141, 237], [329, 259], [491, 210], [695, 258], [873, 213], [960, 244]], '#574365');
  rect(0, 270, width, height - fieldOffset - 270, '#694b74');
  for (const y of lanes) {
    rect(160, y + 29, width - 160, 3, '#795781');
    for (let x = 238; x < width; x += 73) rect(x + y % 35, y + 37, 13, 3, '#8b648b');
  }
  castle();

  for (const enemy of enemies) monster(enemy);
  if (time === 0) {
    monster({ x: width * .66, y: 388, hp: 1 });
    monster({ x: width * .81, y: 473, hp: 1 });
    monster({ x: width * .90, y: 302, hp: 2, armored: true });
  }
  ctx.save();
  ctx.translate(cannon.x, cannon.y);
  ctx.rotate(angle);
  ctx.setLineDash([3, 11]);
  ctx.strokeStyle = aiming ? '#ffe9b9' : '#fbe0b28c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(53, 0);
  ctx.lineTo(aiming ? width : 285, 0);
  ctx.stroke();
  rect(-12, -13, 60, 26, '#34334b');
  rect(32, -16, 14, 32, '#ad8aa0');
  ctx.restore();
  circle(cannon.x - 4, cannon.y + 12, 18, '#352b45');
  circle(cannon.x - 4, cannon.y + 12, 7, '#b88c9e');

  for (const shot of shots) {
    circle(shot.x - shot.vx * .022, shot.y - shot.vy * .022, 6, '#d98572');
    circle(shot.x, shot.y, 8, '#ffdf9a');
  }
  for (const burst of bursts) circle(burst.x, burst.y, (1 - burst.life / .24) * 30 + 5, '#ffda94');
  ctx.restore();
  healthDisplay.textContent = health;
  waveDisplay.textContent = wave;
  scoreDisplay.textContent = score;
}

function aim(radians) {
  angle = Math.max(-1.32, Math.min(1.32, radians));
}

const game = createGame({
  reset, update, draw, resizeField, title: '성을 지킬 시간이에요!',
  hint: '탭해서 발사 · 누른 채 밀어서 조준하고 연사',
  cancelInput: () => cancelPointer(),
});

bindActions(game, { ArrowUp: 'up', ArrowDown: 'down', Space: 'fire' }, action => {
  if (action === 'fire') fire();
  else aim(angle + (action === 'up' ? -.085 : .085));
});

function aimAt(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * width / bounds.width;
  const y = (event.clientY - bounds.top) * height / bounds.height - fieldOffset;
  aim(Math.atan2(y - cannon.y, Math.max(1, x - cannon.x)));
}

canvas.addEventListener('pointermove', event => {
  if (game.running && event.pointerType === 'mouse') aimAt(event);
});

const cancelPointer = bindPlayPointer(canvas, game, {
  start(event) {
    aimAt(event);
    aiming = true;
    heldFor = 0;
    firedWhileHeld = false;
  },
  move: aimAt,
  end(event) {
    aimAt(event);
    if (!firedWhileHeld) fire();
  },
  cancel() {
    aiming = false;
  },
});
