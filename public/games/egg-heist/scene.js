export function round(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function oval(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function polygon(ctx, color, ...points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function egg(ctx, x, y, size, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const shell = ctx.createLinearGradient(-size, -size, size, size);
  shell.addColorStop(0, '#fff9e8');
  shell.addColorStop(1, '#e4a169');
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * .4, -size, size * .73, -size * .2, size * .72, size * .3);
  ctx.bezierCurveTo(size * .72, size * 1.16, -size * .72, size * 1.16, -size * .72, size * .3);
  ctx.bezierCurveTo(-size * .73, -size * .2, -size * .4, -size, 0, -size);
  ctx.fillStyle = shell;
  ctx.fill();
  oval(ctx, -size * .24, -size * .3, size * .11, size * .28, '#ffffffa0', .4);
  ctx.restore();
}

function hen(ctx, away, bob) {
  ctx.save();
  ctx.translate(0, bob);
  const feather = ctx.createLinearGradient(-40, -120, 30, 38);
  feather.addColorStop(0, '#fff9e5');
  feather.addColorStop(1, '#ebbf87');

  ctx.save();
  ctx.scale(away ? -1 : 1, 1);
  oval(ctx, -62, -31, 21, 54, '#e4b47d', -.74);
  oval(ctx, -72, -29, 14, 39, '#f4d4a1', -.94);
  oval(ctx, -43, -29, 17, 44, '#fff0cc', -.42);
  ctx.strokeStyle = '#9c532b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const x of [-19, 18]) {
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x + 2, 47);
    ctx.lineTo(x + 14, 47);
    ctx.stroke();
  }

  oval(ctx, -9, -11, 63, 51, feather, -.19);
  oval(ctx, 33, -57, 36, 47, feather, .26);
  oval(ctx, 24, -103, 10, 16, '#b53e30', -.35);
  oval(ctx, 36, -104, 9, 18, '#cf4b34', .15);
  oval(ctx, 47, -99, 8, 13, '#cf4b34', .4);
  oval(ctx, 58, -46, 8, 12, '#be422e', .3);
  polygon(ctx, '#a85d24', [60, -76], [83, -65], [59, -61]);
  polygon(ctx, '#f2ad4c', [60, -77], [82, -66], [61, -66]);
  oval(ctx, 48, -67, 11, 8, '#f0aa82');
  oval(ctx, 49, -80, 5, 6, '#3b2b22');
  oval(ctx, 50, -82, 1.6, 1.8, '#fffefa');
  oval(ctx, -23, -8, 36, 22, '#f4d4a2', -.32);
  oval(ctx, -29, -11, 26, 14, '#fae6bd', -.32);
  ctx.restore();
  ctx.restore();
}

export function drawCoop(ctx, { x, y, w, h }, { away = true, time = 0, eggs = 0, reaction = 0 } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.clip();
  ctx.translate(x, y);
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#7f3930');
  wall.addColorStop(.72, '#ba6543');
  wall.addColorStop(.72, '#826544');
  wall.addColorStop(1, '#54412f');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  const plank = Math.max(42, w / 11);
  for (let i = 0; i < w / plank; i++) {
    const left = i * plank;
    ctx.fillStyle = i % 2 ? '#ffda9a0b' : '#4c1c160b';
    ctx.fillRect(left, 0, plank, h * .72);
    ctx.fillStyle = '#59271d46';
    ctx.fillRect(left, 0, 3, h * .72);
    oval(ctx, left + 12, h * (.18 + (i % 4) * .12), 2, 9, '#662b2445', .12);
  }
  ctx.fillStyle = '#522b22';
  ctx.fillRect(0, h * .7, w, h * .024);
  ctx.fillStyle = '#efa76a';
  ctx.fillRect(0, h * .7, w, 2);

  const windowW = Math.min(w * .31, h * .48);
  const windowX = w * .065;
  const windowY = h * .115;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(windowX, windowY, windowW, windowW * .86, 9);
  ctx.clip();
  ctx.fillStyle = '#f4c183';
  ctx.fillRect(windowX, windowY, windowW, windowW);
  oval(ctx, windowX + windowW * .69, windowY + windowW * .27, windowW * .135, windowW * .135, '#ffe9a4');
  oval(ctx, windowX + windowW * .25, windowY + windowW * .92, windowW * .73, windowW * .43, '#a1a069');
  oval(ctx, windowX + windowW * .78, windowY + windowW * .97, windowW * .78, windowW * .38, '#637d55');
  ctx.fillStyle = '#8b4d33';
  ctx.fillRect(windowX + windowW * .48, windowY, 4, windowW);
  ctx.fillRect(windowX, windowY + windowW * .44, windowW, 4);
  ctx.restore();
  ctx.strokeStyle = '#683a28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(windowX, windowY, windowW, windowW * .86, 9);
  ctx.stroke();
  round(ctx, windowX - 4, windowY + windowW * .85, windowW + 8, 6, 2, '#dc9160');

  polygon(ctx, '#ffcb7a16', [windowX, windowY + windowW * .86], [windowX + windowW, windowY + windowW * .86],
    [w * .83, h], [w * .31, h]);
  for (let i = 0; i < 15; i++) {
    const px = w * ((i * 19 % 91) + 5) / 100;
    const py = h * (.76 + (i * 37 % 19) / 100);
    oval(ctx, px, py, 3 + i % 7, 1, i % 3 ? '#a58a50' : '#e1b56c', i - .8);
  }

  const scale = Math.min(w / 330, h / 238, 2.1);
  ctx.translate(w * .475, h * .67);
  ctx.scale(scale, scale);
  oval(ctx, 0, 50, 89, 13, '#3e2e246b');
  hen(ctx, away, Math.sin(time * 5) * 2);

  ctx.translate(83, 45);
  oval(ctx, 2, 10, 58, 14, '#3e2e246b');
  oval(ctx, 0, 5, 53, 18, '#ab713c');
  for (let i = 0; i < 17; i++) {
    const angle = i / 17 * Math.PI * 2;
    oval(ctx, Math.cos(angle) * (42 + i % 8), Math.sin(angle) * 11, 14, 2, i % 2 ? '#e6b45d' : '#c3944c', angle + 1);
  }
  egg(ctx, -18, -6, 16, -.36);
  egg(ctx, 20, -6, 17, .32);
  if (eggs % 3 !== 2) egg(ctx, 1, -9, 19, -.09);

  if (reaction) {
    const t = 1 - Math.abs(reaction);
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    if (reaction > 0) {
      egg(ctx, 12 + 22 * t, -24 - 64 * t, 15, t * .8);
    } else {
      oval(ctx, -8, -69 - 20 * t, 16, 18, '#a9342b');
      ctx.font = 'bold 22px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff4d9';
      ctx.fillText('!', -8, -61 - 20 * t);
    }
  }
  ctx.restore();
}
