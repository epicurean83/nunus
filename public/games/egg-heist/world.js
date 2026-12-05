import { createCamera } from './camera.js';

const size = 24;
const spawn = { x: 7.5, y: 8.5 };
const rockHeight = .44;
const rockKeys = new Set([8 + 9 * size, 12 + 7 * size, 13 + 10 * size, 14 + 12 * size, 17 + 17 * size]);
const initialYaw = -Math.PI * .75;
const species = {
  chicken: { name: '닭', body: '#f8e8bf', front: '#d0ae7b', detail: '#bb4a32', egg: '#fff0cb' },
  duck: { name: '오리', body: '#b99c59', front: '#896c43', detail: '#526e49', egg: '#e2e9b7' },
  turtle: { name: '거북', body: '#729e4a', front: '#496e3d', detail: '#405d35', egg: '#c4e3ce' },
};
const nests = [
  { x: 5.5, y: 6.5, kind: 'chicken', offset: 0, dx: -2.8, dy: 0 },
  { x: 15.5, y: 7.5, kind: 'duck', offset: 2, dx: 3, dy: 0 },
  { x: 18.5, y: 16.5, kind: 'turtle', offset: 4, dx: 1, dy: 3 },
  { x: 7.5, y: 17.5, kind: 'chicken', offset: 1, dx: -3, dy: 0 },
  { x: 15.5, y: 13.5, kind: 'duck', offset: 5, dx: 0, dy: -3 },
  { x: 20.5, y: 19.5, kind: 'turtle', offset: 3, dx: 0, dy: 2.7 },
];

function noise(x, y) {
  return ((Math.imul(x + 3, 374761393) ^ Math.imul(y + 7, 668265263)) >>> 0) % 100;
}

function tile(x, y) {
  const pond = Math.hypot((x - 19) / 1.2, y - 5);
  if (pond < 3.35) return 'water';
  if (pond < 4.5 || (x >= 17 && y >= 15)) return 'sand';
  if (x === 9 || y === 10 || (x === 14 && y >= 10) || (y === 7 && x >= 10 && x <= 16)) return 'path';
  return 'grass';
}

const trees = [];
const treeKeys = new Set();
for (let x = 1; x < size - 1; x++) {
  for (let y = 1; y < size - 1; y++) {
    if (rockKeys.has(y * size + x) || tile(x, y) !== 'grass' || noise(x, y) > (x < 10 && y > 12 ? 14 : 6)) continue;
    const center = { x: x + .5, y: y + .5 };
    if ([spawn, ...nests].some(point => distance(point, center) < 2.5)) continue;
    trees.push(center);
    treeKeys.add(y * size + x);
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld() {
  return {
    player: { ...spawn, stride: 0, z: 0, vz: 0 },
    look: { yaw: initialYaw, pitch: .33 },
    time: 0, caught: 0, collected: new Set(), notice: '', noticeUntil: 0,
  };
}

function guard(nest, time) {
  const phase = (time + nest.offset) % 11;
  const walk = Math.max(0, Math.min(1, (phase - 3.5) / 1.3, (11 - phase) / 1.3));
  return {
    x: nest.x + nest.dx * walk + .43,
    y: nest.y + nest.dy * walk - .42,
    away: phase >= 4.8 && phase < 9.7,
  };
}

export function findNest(world) {
  let index = -1;
  let closest = Infinity;
  nests.forEach((nest, i) => {
    if (world.collected.has(i)) return;
    const value = distance(world.player, nest);
    if (value >= closest) return;
    closest = value;
    index = i;
  });
  if (index < 0) return null;
  const nest = nests[index];
  const angle = Math.atan2(nest.y - world.player.y, nest.x - world.player.x) - world.look.yaw;
  const inReach = closest <= 1.60;
  const targeted = inReach && (closest < .52 || Math.cos(angle) >= .54);
  return { index, ...nest, ...species[nest.kind], distance: closest, angle, inReach, targeted, away: guard(nest, world.time).away };
}

function walkable(x, y) {
  if (x < .22 || y < .22 || x > size - .22 || y > size - .22) return false;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  return tile(tx, ty) !== 'water' && !treeKeys.has(ty * size + tx);
}

function ground(x, y) {
  return rockKeys.has(Math.floor(y) * size + Math.floor(x)) ? rockHeight : 0;
}

export function jumpWorld(world) {
  const player = world.player;
  if (player.vz === 0 && player.z === ground(player.x, player.y)) player.vz = 5.1;
}

export function stepWorld(world, seconds, ahead, across) {
  world.time += seconds;
  const player = world.player;
  if (player.vz || player.z > ground(player.x, player.y)) {
    player.vz -= seconds * 13;
    player.z += player.vz * seconds;
    const floor = ground(player.x, player.y);
    if (player.z <= floor && player.vz < 0) {
      player.z = floor;
      player.vz = 0;
    }
  }

  const length = Math.hypot(ahead, across);
  if (!length) return;
  const cos = Math.cos(world.look.yaw);
  const sin = Math.sin(world.look.yaw);
  const step = seconds * 4.6 / Math.max(1, length);
  const dx = (ahead * cos - across * sin) * step;
  const dy = (ahead * sin + across * cos) * step;
  const beforeX = player.x;
  const beforeY = player.y;
  if (walkable(player.x + dx, player.y) && player.z >= ground(player.x + dx, player.y)) player.x += dx;
  if (walkable(player.x, player.y + dy) && player.z >= ground(player.x, player.y + dy)) player.y += dy;
  player.stride += Math.hypot(player.x - beforeX, player.y - beforeY);
}

export function turnCamera(world, yaw, pitch) {
  const look = world.look;
  look.yaw = Math.atan2(Math.sin(look.yaw + yaw), Math.cos(look.yaw + yaw));
  look.pitch = Math.max(.09, Math.min(.66, look.pitch + pitch));
}

export function takeEgg(world) {
  const nest = findNest(world);
  if (!nest?.inReach) {
    world.notice = '둥지에 더 가까이 가세요.';
  } else if (!nest.targeted) {
    world.notice = '둥지 쪽으로 시야를 돌리세요.';
  } else if (!nest.away) {
    world.caught++;
    world.player = { ...spawn, stride: 0, z: 0, vz: 0 };
    world.notice = nest.name + '에게 들켜 출발점으로 돌아왔어요.';
  } else {
    world.collected.add(nest.index);
    world.notice = nest.name + ' 알을 가져왔어요!';
  }
  world.noticeUntil = world.time + 2.35;
  return world.notice;
}

export function speciesFound(world) {
  return [...new Set([...world.collected].map(index => species[nests[index].kind].name))];
}

export function eggSlots(world) {
  const counts = [...world.collected].map(index => nests[index].kind);
  return Object.entries(species).map(([kind, animal]) => ({
    name: animal.name, color: animal.egg, count: counts.filter(egg => egg === kind).length,
  }));
}

export const nestCount = nests.length;

export function round(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function face(ctx, color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

const colors = {
  grass: ['#8aae55', '#95b862', '#82a650', '#9cbc6d'],
  water: ['#66afbf', '#6ab4c4', '#71b9c6', '#76bbca'],
  sand: ['#d7bc7a', '#dfc788', '#dabe7c', '#e3cc91'],
  path: ['#bcab76', '#c4b07b', '#cabb86', '#b9a472'],
};

export function drawWorld(ctx, view, world) {
  const { x, y, w, h } = view;
  const camera = createCamera(view, world.player, world.look);
  const surfaces = [];
  let actorFacing = null;

  function surface(color, ...vertices) {
    const shape = camera.polygon(vertices);
    if (shape) surfaces.push({ ...shape, color });
  }

  function block(x, y, z, width, depth, height, top, right, left) {
    function vertex(vx, vy, vz) {
      if (!actorFacing) return [vx, vy, vz];
      const { x: ax, y: ay, cos, sin } = actorFacing;
      return [ax + (vx - ax) * cos - (vy - ay) * sin, ay + (vx - ax) * sin + (vy - ay) * cos, vz];
    }
    const a = vertex(x, y, z + height);
    const b = vertex(x + width, y, z + height);
    const c = vertex(x + width, y + depth, z + height);
    const d = vertex(x, y + depth, z + height);
    const e = vertex(x, y, z);
    const f = vertex(x + width, y, z);
    const g = vertex(x + width, y + depth, z);
    const h = vertex(x, y + depth, z);
    if (camera.eye.z > z + height) surface(top, a, b, c, d);
    if (camera.eye.z < z) surface(left, h, g, f, e);
    let { x: eyeX, y: eyeY } = camera.eye;
    if (actorFacing) {
      const dx = eyeX - actorFacing.x;
      const dy = eyeY - actorFacing.y;
      eyeX = actorFacing.x + dx * actorFacing.cos + dy * actorFacing.sin;
      eyeY = actorFacing.y - dx * actorFacing.sin + dy * actorFacing.cos;
    }
    if (eyeX >= x + width) surface(right, b, c, g, f);
    if (eyeX <= x) surface(left, d, a, e, h);
    if (eyeY >= y + depth) surface(left, c, d, h, g);
    if (eyeY <= y) surface(right, a, b, f, e);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h * .6);
  sky.addColorStop(0, '#79b8d7');
  sky.addColorStop(1, '#e0edd0');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#b1bf88';
  ctx.fillRect(x, Math.max(y, camera.horizon), w, h);
  for (let i = -2; i <= 3; i++) {
    const cloudX = x + (i * .48 - world.look.yaw / 3.5 + .3) * w;
    const cloudY = camera.horizon - h * (.18 + (i % 2) * .08);
    ctx.fillStyle = '#f5fbecb0';
    ctx.fillRect(cloudX, cloudY, w * .18, h * .034);
    ctx.fillRect(cloudX + w * .05, cloudY - h * .021, w * .085, h * .024);
  }

  for (let tx = -8; tx < size + 8; tx += 4) {
    for (let ty = -8; ty < size + 8; ty += 4) {
      if (tx >= 0 && tx < size && ty >= 0 && ty < size) continue;
      const ground = noise(tx, ty) % 2 ? '#a1b579' : '#a7b87e';
      surface(ground, [tx, ty, 0], [tx + 4.01, ty, 0], [tx + 4.01, ty + 4.01, 0], [tx, ty + 4.01, 0]);
    }
  }
  for (let tx = 0; tx < size; tx++) {
    for (let ty = 0; ty < size; ty++) {
      const terrain = tile(tx, ty);
      const shade = noise(tx, ty);
      surface(colors[terrain][shade % 4], [tx, ty, 0], [tx + 1.008, ty, 0],
        [tx + 1.008, ty + 1.008, 0], [tx, ty + 1.008, 0]);
      if (shade < 32) {
        const speck = terrain === 'water' ? '#abd6d8' : terrain === 'grass' ? '#77a052' : '#e6c88b';
        const sx = tx + .26;
        const sy = ty + .41;
        surface(speck, [sx, sy, .012], [sx + .24, sy, .012],
          [sx + .24, sy + .055, .012], [sx, sy + .055, .012]);
      }
    }
  }
  // Ground tiles share a plane and may be painted before the raised scenery.
  for (const item of surfaces) face(ctx, item.color, ...item.points);
  surfaces.length = 0;

  const hills = [[-3, 0, 5, 3], [2, -4, 5, 4], [11, -4, 6, 3], [23, -3, 5, 3],
    [24, 10, 4, 4], [24, 22, 4, 3], [5, 24, 7, 4], [-4, 15, 4, 5]];
  for (const [hx, hy, hw, hd] of hills) {
    block(hx, hy, -.12, hw, hd, 1.25, '#7d9a55', '#8b815e', '#706d50');
    block(hx + 1, hy + .7, 1.13, hw - 2, hd - 1.4, 1.1, '#8ca964', '#758354', '#687b4f');
  }

  for (const key of rockKeys) {
    const rx = key % size;
    const ry = Math.floor(key / size);
    block(rx, ry, 0, 1, 1, rockHeight, '#a9ad91', '#767c6c', '#909680');
  }

  const target = findNest(world);
  const objects = [
    ...trees.map(tree => ({ ...tree, type: 'tree' })),
    ...nests.flatMap((nest, i) => [
      { ...nest, type: 'nest', empty: world.collected.has(i) },
      { ...guard(nest, world.time), kind: nest.kind, type: 'guard' },
    ]),
    { ...world.player, type: 'player' },
  ];

  const labels = [];
  for (const object of objects) {
    const { x: ox, y: oy, kind, type } = object;
    if (distance(camera.eye, object) > 29) continue;
    surface('#31492145', [ox - .32, oy - .26, .021], [ox + .32, oy - .26, .021],
      [ox + .32, oy + .26, .021], [ox - .32, oy + .26, .021]);
    if (type === 'tree') {
      block(ox - .15, oy - .15, 0, .30, .30, 1.15, '#ba8a54', '#775032', '#94633a');
      block(ox - .60, oy - .60, .82, 1.20, 1.20, .83, '#668e48', '#47673c', '#557c43');
      block(ox - .40, oy - .40, 1.59, .8, .8, .55, '#83a851', '#557841', '#6e9448');
    } else if (type === 'nest') {
      block(ox - .39, oy - .39, 0, .78, .78, .15, '#be923e', '#7f572b', '#9d7134');
      if (object.empty) continue;
      block(ox - .14, oy - .14, .15, .28, .28, .36, species[kind].egg, '#aa8f6c', '#d1be98');
      block(ox - .09, oy - .09, .51, .18, .18, .08, '#fff8dc', '#bda57d', species[kind].egg);
      if (target?.targeted && target.x === ox && target.y === oy) {
        const glow = target.away ? '#ecf2a9' : '#ffd493';
        block(ox - .46, oy - .46, .03, .92, .92, .08, glow, glow, glow);
      }
      const anchor = camera.project(ox, oy, .87);
      const nestDistance = distance(world.player, object);
      if (anchor && nestDistance > 1.60 && nestDistance < 12) {
        labels.push({ x: anchor[0], y: anchor[1], label: species[kind].name });
      }
    } else if (type === 'guard') {
      const art = species[kind];
      const turtle = kind === 'turtle';
      block(ox - .30, oy - .25, .11, .62, .52, turtle ? .38 : .48, art.body, art.front, art.detail);
      block(ox + .13, oy - .26, turtle ? .18 : .49, .31, .31, .28,
        kind === 'duck' ? art.detail : art.body, art.front, art.body);
      block(ox + .41, oy - .2, turtle ? .24 : .53, .14, .16, .11,
        turtle ? '#8eb16a' : '#edab4b', art.detail, '#be894b');
      if (kind === 'chicken') block(ox + .23, oy - .17, .77, .11, .13, .12, '#eb7547', '#a53729', art.detail);
    } else {
      actorFacing = { x: ox, y: oy, cos: Math.cos(world.look.yaw), sin: Math.sin(world.look.yaw) };
      const lift = world.player.z;
      const stride = Math.sin(world.player.stride * 5.1) * .14;
      block(ox - .11 + stride, oy - .21, lift, .22, .18, .43, '#345f67', '#29434d', '#395460');
      block(ox - .11 - stride, oy + .03, lift, .22, .18, .43, '#345f67', '#29434d', '#395460');
      block(ox - .18, oy - .26, .39 + lift, .36, .52, .42, '#45a6a0', '#287775', '#328280');
      block(ox - .23, oy - .15, .39 + lift, .10, .30, .30, '#c89455', '#896039', '#af793f');
      block(ox - .19, oy - .19, .81 + lift, .38, .38, .37, '#edbe88', '#b2754a', '#d29462');
      block(ox - .26, oy - .26, 1.13 + lift, .52, .52, .10, '#f0ce71', '#94663b', '#bc8e47');
      block(ox - .15, oy - .15, 1.22 + lift, .30, .30, .17, '#f6d888', '#a57949', '#d5ac5a');
      actorFacing = null;
    }
  }

  surfaces.sort((a, b) => b.depth - a.depth);
  for (const item of surfaces) face(ctx, item.color, ...item.points);

  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const label of labels) {
    const labelWidth = ctx.measureText(label.label).width + 16;
    round(ctx, label.x - labelWidth / 2, label.y - 10, labelWidth, 20, 6, '#273d2bdc');
    ctx.fillStyle = '#fff6e1';
    ctx.fillText(label.label, label.x, label.y);
  }
  ctx.restore();
}
