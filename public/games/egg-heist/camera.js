const near = .18;

export function createCamera(view, player, look) {
  const forwardX = Math.cos(look.yaw);
  const forwardY = Math.sin(look.yaw);
  const sin = Math.sin(look.pitch);
  const cos = Math.cos(look.pitch);
  const boom = 4.45;
  const eye = {
    x: player.x - forwardX * boom,
    y: player.y - forwardY * boom,
    z: .90 + player.z * .6 + Math.tan(look.pitch) * boom,
  };
  const focal = Math.min(view.h * .88, view.w * .88);
  const centerX = view.x + view.w / 2;
  const centerY = view.y + view.h * .52;

  function transform(x, y, z) {
    const dx = x - eye.x;
    const dy = y - eye.y;
    const ahead = dx * forwardX + dy * forwardY;
    const height = z - eye.z;
    return {
      x: dx * -forwardY + dy * forwardX,
      y: height * cos + ahead * sin,
      depth: ahead * cos - height * sin,
    };
  }

  function screen(point) {
    return [centerX + point.x * focal / point.depth, centerY - point.y * focal / point.depth];
  }

  function project(x, y, z) {
    const point = transform(x, y, z);
    return point.depth >= near ? screen(point) : null;
  }

  // Clip faces crossing the viewing plane so close blocks remain stable during camera turns.
  function polygon(vertices) {
    const raw = vertices.map(vertex => transform(...vertex));
    const clipped = [];
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i];
      const b = raw[(i + 1) % raw.length];
      if (a.depth >= near) clipped.push(a);
      if ((a.depth >= near) !== (b.depth >= near)) {
        const t = (near - a.depth) / (b.depth - a.depth);
        clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, depth: near });
      }
    }
    if (clipped.length < 3) return null;
    const points = clipped.map(screen);
    if (points.every(([x]) => x < view.x) || points.every(([x]) => x > view.x + view.w) ||
        points.every(([, y]) => y < view.y) || points.every(([, y]) => y > view.y + view.h)) return null;
    return { points, depth: raw.reduce((sum, point) => sum + point.depth, 0) / raw.length };
  }

  return { eye, project, polygon, horizon: centerY - Math.tan(look.pitch) * focal };
}
