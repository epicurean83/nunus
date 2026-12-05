import { directions, levels } from './maze.js';

const tileAt = (floor, x, z) => levels[floor][Math.floor(z)]?.[Math.floor(x)] ?? '#';
const locationKey = (floor, x, z) => `${floor}:${x}:${z}`;
const radius = .19;
const barrierHeight = .62;
const gravity = 12.5;
const entries = levels.map(map => {
  const z = map.findIndex(row => row.includes('S'));
  const x = map[z].indexOf('S');
  const inward = x < map[z].length / 2 ? directions.right : directions.left;
  const [dx, dz] = [inward, ...Object.values(directions)]
    .find(([dx, dz]) => map[z + dz]?.[x + dx] !== '#');
  const yaw = Math.atan2(dx, dz);
  return { x: x + .5, z: z + .5, yaw, facing: yaw, pitch: -.08 };
});

export function createAdventure() {
  const state = {
    floor: 0, ...entries[0], y: 0, velocity: 0, crouched: false, moving: false,
    effect: null, transition: null, bottles: 0, collected: new Set(),
    message: '계단이나 초록색 지름길 문을 찾아요', won: false,
  };

  function say(message) {
    state.message = message;
  }

  function changeFloor(floor, kind, message) {
    state.transition = { floor, kind, time: 0, duration: .68 };
    state.velocity = 0;
    say(message);
  }

  function contact() {
    const tile = tileAt(state.floor, state.x, state.z);
    const key = locationKey(state.floor, Math.floor(state.x), Math.floor(state.z));
    if (tile === '^' && state.y < .24) {
      changeFloor(state.floor, 'spikes', '가시에 닿았어요. 이 층 입구에서 다시!');
    } else if (tile === 'O' && state.y < .08) {
      changeFloor(state.floor - 1, 'fall', '아래층으로 떨어졌어요! 다시 올라가요');
    } else if (tile === 'U' || tile === 'D') {
      changeFloor(state.floor + 1, tile === 'U' ? 'stairs' : 'shortcut',
        tile === 'U' ? '계단으로 한 층 올라가요' : '지름길 문을 찾았어요!');
    } else if (tile === 'H') {
      state.won = true;
    } else if ('+-b'.includes(tile) && !state.collected.has(key)) {
      state.collected.add(key);
      if (tile === 'b') {
        state.bottles++;
        say('간장 병을 찾았어요!');
      } else {
        state.effect = { kind: tile === '+' ? 'fast' : 'slow', time: 5 };
        say(tile === '+' ? '빠른 똥! 5초 동안 빨라져요' : '느린 똥! 5초 동안 느려져요');
      }
    }
  }

  function touches(x, z, blocked) {
    const minX = Math.floor(x - radius);
    const maxX = Math.floor(x + radius);
    const minZ = Math.floor(z - radius);
    const maxZ = Math.floor(z + radius);
    for (let row = minZ; row <= maxZ; row++) {
      for (let col = minX; col <= maxX; col++) {
        if (blocked(tileAt(state.floor, col, row))) return true;
      }
    }
    return false;
  }

  function obstructed(x, z) {
    return touches(x, z, tile => {
      if (tile === '#') return true;
      if (tile === 'B' && state.y < barrierHeight - .015) {
        say('나무 방벽이에요. 점프하면서 앞으로!');
        return true;
      }
      if (tile === 'I' && (!state.crouched || state.y > .16)) {
        say('고드름이 낮아요. 기어가기로 통과해요');
        return true;
      }
      return false;
    });
  }

  function ground() {
    return touches(state.x, state.z, tile => tile === 'B') && state.y >= barrierHeight - .025
      ? barrierHeight : 0;
  }

  function advance(seconds, strafe = 0, forward = 0) {
    if (state.won) return;
    if (state.effect) {
      state.effect.time -= seconds;
      if (state.effect.time <= 0) {
        if (/^(빠른|느린) 똥!/.test(state.message)) say('원래 속도로 돌아왔어요');
        state.effect = null;
      }
    }
    if (state.transition) {
      state.moving = false;
      const transition = state.transition;
      transition.time += seconds;
      if (transition.time >= transition.duration) {
        state.floor = transition.floor;
        Object.assign(state, entries[state.floor]);
        state.y = 0;
        state.crouched = false;
        state.transition = null;
      } else if (transition.kind === 'fall') {
        state.y = -1.45 * (transition.time / transition.duration) ** 2;
      } else if (transition.kind === 'stairs') {
        state.y = transition.time * 1.2;
      }
      return;
    }

    const base = ground();
    if (state.y > base || state.velocity > 0) {
      state.velocity -= gravity * seconds;
      state.y = Math.max(base, state.y + state.velocity * seconds);
      if (state.y <= base) state.velocity = 0;
    }

    const pace = state.effect?.kind === 'fast' ? 1.24 : state.effect?.kind === 'slow' ? .63 : 1;
    // Keep enough forward travel to cross a hazard at the slow walking speed.
    const speed = (state.crouched ? 1.75 : state.y > .12 ? 3.25 : 3.15 * pace) * seconds;
    const move = speed / Math.max(1, Math.hypot(strafe, forward));
    const sin = Math.sin(state.yaw);
    const cos = Math.cos(state.yaw);
    const dx = (cos * strafe + sin * forward) * move;
    const dz = (-sin * strafe + cos * forward) * move;

    const { x, z } = state;
    if (dx && !obstructed(x + dx, z)) state.x += dx;
    if (dz && !obstructed(state.x, z + dz)) state.z += dz;
    state.moving = state.x !== x || state.z !== z;
    if (state.moving) state.facing = Math.atan2(state.x - x, state.z - z);
    contact();
  }

  function jump() {
    if (state.transition || state.won) return;
    if (state.crouched) return say('일어난 다음 점프할 수 있어요');
    if (state.y <= ground() + .01 && state.velocity <= 0) state.velocity = 5.35;
  }

  function crouch() {
    if (state.transition || state.won || state.velocity > 0 || state.y > .02) return;
    if (state.crouched && touches(state.x, state.z, tile => tile === 'I')) {
      return say('고드름 통로 밖에서 일어날 수 있어요');
    }
    state.crouched = !state.crouched;
    say(state.crouched ? '기어가는 중' : '일어났어요');
  }

  function look(yaw, pitch = 0) {
    if (state.transition || state.won) return;
    state.yaw = (state.yaw + yaw) % (Math.PI * 2);
    state.pitch = Math.max(-1.12, Math.min(1.12, state.pitch + pitch));
  }

  return { state, advance, jump, crouch, look };
}

export function isCollected(state, x, z) {
  return state.collected.has(locationKey(state.floor, x, z));
}
