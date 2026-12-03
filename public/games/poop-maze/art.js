export function createArt(ctx) {
  function box(x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function oval(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function label(value, x, y, size, color, maxWidth = 800, weight = 800) {
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }

  function cloud(x, y, size, fill) {
    oval(x, y, size, size * .31, fill);
    oval(x - size * .43, y - size * .18, size * .37, size * .37, fill);
    oval(x + size * .13, y - size * .3, size * .48, size * .46, fill);
  }

  function star(x, y, r, color) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const radius = i % 2 ? r * .32 : r;
      ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  function poop(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    oval(0, 29, 51, 11, '#1b0f16');
    box(-47, 5, 94, 25, 13, '#753a30', '#381d22');
    box(-36, -12, 72, 25, 13, '#a55636', '#381d22');
    box(-24, -28, 48, 21, 11, '#bf7449', '#381d22');
    ctx.beginPath();
    ctx.moveTo(-15, -25);
    ctx.quadraticCurveTo(-16, -39, 10, -45);
    ctx.quadraticCurveTo(1, -34, 17, -27);
    ctx.fillStyle = '#bf7449';
    ctx.fill();
    oval(-11, 0, 4, 5, '#fff0c9');
    oval(11, 0, 4, 5, '#fff0c9');
    line([[-4, 8], [0, 10], [4, 8]], '#ffe3bf', 2);
    ctx.restore();
  }

  function hero(x, y, size, index) {
    const shirt = ['#ef494f', '#ef494f', '#80dbbc', '#c9d9ed'][index];
    const bag = ['#252438', '#3265c9', '#263641', '#e4c09b'][index];
    const hair = index === 2 ? '#423032' : '#231e2a';
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    oval(0, 44, 36, 7, '#21172865');
    box(-32, 8, 64, 33, 12, bag);
    box(-26, 9, 52, 34, 12, shirt);
    if (index < 2) {
      line([[-19, 17], [-19, 35]], bag, 7);
      line([[19, 17], [19, 35]], bag, 7);
      line([[23, 17], [25, 24]], '#fff1d5', 2.5);
    } else {
      line([[-18, 16], [12, 38]], bag, 6);
      box(6, 30, 20, 14, 5, bag);
    }
    oval(0, -15, 34, 32, hair);
    oval(-29, -8, 7, 9, '#d68e66');
    oval(29, -8, 7, 9, '#d68e66');
    oval(0, -7, 28, 27, '#fac79a');
    ctx.beginPath();
    ctx.moveTo(-30, -10);
    ctx.bezierCurveTo(-39, -54, 30, -61, 32, -12);
    const fringes = [
      [[23, -20], [13, -15], [-22, -15]],
      [[24, -25], [12, -32], [3, -22], [-3, -28], [-19, -16]],
      [[27, -9], [12, -23], [6, -11], [0, -28], [-14, -10], [-13, -27]],
      [[23, -10], [9, -17], [-9, -19], [-26, -23]],
    ];
    fringes[index].forEach(([px, py]) => ctx.lineTo(px, py));
    ctx.fillStyle = hair;
    ctx.fill();
    oval(-10, -5, 2.6, 3.6, '#33242c');
    oval(10, -5, 2.6, 3.6, '#33242c');
    oval(-17, 3, 4.1, 2.7, '#ed977f');
    oval(17, 3, 4.1, 2.7, '#ed977f');
    line([[-5, 6], [0, 10], [5, 6]], '#9b474e', 2.4);
    ctx.restore();
  }

  function bottle(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    oval(0, 8, 9, 4, '#49242d80');
    box(-5, -8, 10, 18, 3, '#4a2230');
    box(-3.5, -11, 7, 5, 1.5, '#ff7961');
    box(-4, -2, 8, 7, 1, '#ffd47c');
    oval(0, 1.5, 1.4, 2, '#8b4a34');
    ctx.restore();
  }

  function gate(x, y, size, open) {
    box(x - size * .38, y - size * .44, size * .76, size * .82, size * .34,
      open ? '#fff5ae' : '#654052', open ? '#ffdc76' : '#c88f87');
    cloud(x, y + size * .25, size * .44, open ? '#fffdf1' : '#e2b7b2');
    if (open) star(x, y - size * .12, size * .19, '#ce7734');
    else {
      box(x - size * .09, y - size * .22, size * .18, size * .19, size * .08, '#f9cb94');
      box(x - size * .12, y - size * .11, size * .24, size * .17, size * .04, '#f9cb94');
    }
  }

  return { box, oval, line, label, cloud, star, poop, hero, bottle, gate };
}
