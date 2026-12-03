import { createCanvasUI } from './canvas-ui.js';

export function createGame({ reset, update, draw, resizeField, title, hint, onStart = () => {}, cancelInput = () => {} }) {
  const root = document.querySelector('.game');
  const canvas = root.querySelector('canvas');
  const overlay = root.querySelector('.overlay');
  const heading = overlay.querySelector('h2');
  const message = overlay.querySelector('p');
  const start = overlay.querySelector('button');
  const pause = root.querySelector('[data-pause]');
  const fullscreen = root.querySelector('[data-fullscreen]');
  const controls = root.querySelector('.controls');
  const ui = createCanvasUI(root, canvas);
  let state = 'ready';
  let preferFullscreen = true;
  let wasFullscreen = false;
  let previous;
  let animation;

  function render() {
    draw();
    ui.paint();
  }

  function refresh() {
    ui.layout();
    render();
  }

  function frame(now) {
    if (state !== 'playing') return;
    const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, .05);
    previous = now;
    update(dt);
    render();
    if (state === 'playing') animation = requestAnimationFrame(frame);
  }

  function show(headingText, messageText, buttonText) {
    heading.textContent = headingText;
    message.textContent = messageText;
    start.textContent = buttonText;
    overlay.hidden = false;
  }

  function stop(nextState, headingText, messageText, buttonText) {
    state = nextState;
    cancelAnimationFrame(animation);
    cancelInput();
    pause.disabled = true;
    controls.inert = true;
    show(headingText, messageText, buttonText);
    start.focus({ preventScroll: true });
    refresh();
  }

  function suspend() {
    if (state === 'playing') stop('paused', '일시정지', hint, '계속하기');
  }

  function enterFullscreen() {
    if (!fullscreen.hidden && !document.fullscreenElement) {
      root.requestFullscreen().catch(() => {});
    }
  }

  fullscreen.hidden = !document.fullscreenEnabled || !root.requestFullscreen;
  fullscreen.addEventListener('click', () => {
    if (document.fullscreenElement === root) {
      preferFullscreen = false;
      document.exitFullscreen().catch(() => {});
    } else {
      preferFullscreen = true;
      enterFullscreen();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === root;
    const label = active ? '전체화면 나가기' : '전체화면';
    fullscreen.textContent = active ? '⤢' : '⛶';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.setAttribute('aria-pressed', String(active));
    fullscreen.title = label;
    if (wasFullscreen && !active) suspend();
    wasFullscreen = active;
    refresh();
  });

  start.addEventListener('click', () => {
    if (state === 'playing') return;
    onStart();
    if (preferFullscreen) enterFullscreen();
    if (state !== 'paused') reset();
    previous = undefined;
    state = 'playing';
    overlay.hidden = true;
    pause.disabled = false;
    controls.inert = false;
    canvas.focus({ preventScroll: true });
    refresh();
    animation = requestAnimationFrame(frame);
  });

  pause.addEventListener('click', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });

  reset();
  resizeField(root.clientWidth, root.clientHeight);
  show(title, hint, '시작');
  start.disabled = false;
  refresh();

  const observer = new ResizeObserver(() => {
    if (!root.clientWidth || !root.clientHeight) return;
    cancelInput();
    resizeField(root.clientWidth, root.clientHeight);
    refresh();
  });
  observer.observe(root);
  root.addEventListener('focusin', () => {
    if (state !== 'playing') render();
  });

  return {
    get running() { return state === 'playing'; },
    redraw: refresh,
    finish(headingText, messageText) {
      stop('finished', headingText, messageText, '다시 하기');
    },
  };
}

export function bindActions(game, keys, action) {
  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      if (game.running) action(button.dataset.action);
    });
  }

  window.addEventListener('keydown', event => {
    const name = keys[event.code];
    if (!game.running || !name || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Space' && event.target.matches?.('button, a')) return;
    event.preventDefault();
    if (!event.repeat) action(name);
  });
}

export function bindPlayPointer(canvas, game, { start, move, end, cancel = () => {} }) {
  let pointerId;

  function clear() {
    if (pointerId === undefined) return;
    const id = pointerId;
    pointerId = undefined;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    cancel();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!game.running || pointerId !== undefined || event.button !== 0) return;
    pointerId = event.pointerId;
    canvas.setPointerCapture(pointerId);
    start(event);
  });

  canvas.addEventListener('pointermove', event => {
    if (game.running && pointerId === event.pointerId) move(event);
  });

  canvas.addEventListener('pointerup', event => {
    if (pointerId !== event.pointerId) return;
    if (game.running) end(event);
    clear();
  });

  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (pointerId === event.pointerId) clear();
    });
  }
  return clear;
}
