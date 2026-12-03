// The DOM supplies keyboard focus and hit targets. The canvas supplies every visible pixel.
export function createCanvasUI(root, canvas) {
  const ctx = canvas.getContext('2d');
  const overlay = root.querySelector('.overlay');
  const hud = root.querySelector('.hud');
  const title = root.querySelector('h1');
  const buttons = [...root.querySelectorAll('.game-icon, .controls button, .overlay button')];
  const heading = overlay.querySelector('h2');
  const message = overlay.querySelector('p');
  const start = overlay.querySelector('button');
  let boxes, width, height;

  function layout() {
    const view = canvas.getBoundingClientRect();
    width = view.width;
    height = view.height;
    boxes = new Map([title, hud, heading, message, ...buttons].map(element => {
      const rect = element.getBoundingClientRect();
      return [element, { x: rect.left - view.left, y: rect.top - view.top, w: rect.width, h: rect.height }];
    }));
  }

  function panel(box, fill, radius = 12, outline = '#ffffff38') {
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(value, x, y, size, color, align = 'center', maxWidth = width) {
    ctx.font = '750 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }

  function paint() {
    if (!width || !height) return;
    ctx.save();
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    if (!overlay.hidden) {
      ctx.fillStyle = '#10172269';
      ctx.fillRect(0, 0, width, height);
      const top = boxes.get(heading);
      const bottom = boxes.get(start);
      const w = Math.min(width - 24, 420);
      panel({ x: (width - w) / 2, y: top.y - 18, w, h: bottom.y + bottom.h - top.y + 36 }, '#141c2dec', 20);
      text(heading.textContent, width / 2, top.y + top.h / 2, Math.min(28, Math.max(19, width * .052)), '#fff', 'center', w - 24);
      const detail = boxes.get(message);
      text(message.textContent, width / 2, detail.y + detail.h / 2, 13, '#d3deec', 'center', w - 24);
    }

    const titleBox = boxes.get(title);
    const bar = ctx.createLinearGradient(0, 0, 0, titleBox.y + titleBox.h + 26);
    bar.addColorStop(0, '#0d1525e8');
    bar.addColorStop(1, '#0d152500');
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, width, titleBox.y + titleBox.h + 26);
    text(title.textContent, titleBox.x + 2, titleBox.y + titleBox.h / 2, 16, '#fff', 'left', titleBox.w - 4);

    const stats = boxes.get(hud);
    panel(stats, '#172239e0', 14);
    text([...hud.children].map(span => span.textContent.trim()).join('   ·   '),
      stats.x + stats.w / 2, stats.y + stats.h / 2, 12, '#eef7ff', 'center', stats.w - 12);

    for (const button of buttons) {
      const box = boxes.get(button);
      if (button.hidden || !box.w || !box.h || button.closest('[inert]')) continue;
      const primary = button === start || ['jump', 'fire'].includes(button.dataset.action);
      const active = button.matches(':active');
      const focused = button.matches(':focus-visible');
      panel(box, primary ? (active ? '#a6d658' : '#d3f987') : (active ? '#3f5875ef' : '#172239e0'),
        12, focused ? '#ffffff' : '#ffffff38');
      const label = button.textContent.trim();
      text(label, box.x + box.w / 2, box.y + box.h / 2 + 1, label.length < 3 ? 20 : 16,
        primary ? '#182516' : button.disabled ? '#8998ae' : '#fff');
    }
    ctx.restore();
  }

  return { layout, paint };
}
