export const directions = {
  up: [0, -1],
  left: [-1, 0],
  down: [0, 1],
  right: [1, 0],
};
export const columns = 13;
export const rows = 11;
export const entrance = [1, 1];
export const key = ([x, y]) => y * columns + x;

export function makeMaze(random = Math.random) {
  const grid = Array.from({ length: rows }, () => Array(columns).fill(1));
  const stack = [entrance];
  const parents = new Map();
  const deadEnds = [];
  let exit = entrance;
  let depth = 0;
  grid[1][1] = 0;

  while (stack.length) {
    const cell = stack.at(-1);
    const [x, y] = cell;
    const options = Object.values(directions).filter(([dx, dy]) => {
      const nextX = x + dx * 2;
      const nextY = y + dy * 2;
      return nextX > 0 && nextX < columns - 1 && nextY > 0 && nextY < rows - 1
        && grid[nextY][nextX] === 1;
    });
    if (!options.length) {
      if (grid[y - 1][x] + grid[y + 1][x] + grid[y][x - 1] + grid[y][x + 1] === 3) {
        deadEnds.push(cell);
      }
      stack.pop();
      continue;
    }
    const [dx, dy] = options[Math.floor(random() * options.length)];
    const next = [x + dx * 2, y + dy * 2];
    grid[y + dy][x + dx] = 0;
    grid[next[1]][next[0]] = 0;
    parents.set(key(next), cell);
    stack.push(next);
    if (stack.length > depth) {
      depth = stack.length;
      exit = next;
    }
  }

  const route = [];
  for (let cell = exit; cell; cell = parents.get(key(cell))) route.push(cell);
  route.reverse();
  const bottles = new Set([1, 2, 3, 4, 5].map(i => key(route[Math.floor(i * route.length / 6)])));
  const branch = deadEnds.find(cell => cell !== entrance && cell !== exit);
  if (branch) bottles.add(key(branch));
  return { grid, exit, bottles };
}
