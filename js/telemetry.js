/**
 * Intuitive 3-Step Visual Signal Simulator (STAGE 03 · Cómo funciona).
 * Shows in plain Spanish how Joystick -> MicroPython -> LED Matrix react
 * with a ~250ms traveling signal cascade and 1-step ghost trail.
 */
export function initSignalDemo() {
  const container = document.getElementById('signal-demo');
  const card1 = document.getElementById('sig-card-1');
  const card2 = document.getElementById('sig-card-2');
  const card3 = document.getElementById('sig-card-3');
  const arrow1 = document.getElementById('sig-arrow-1');
  const arrow2 = document.getElementById('sig-arrow-2');
  const joyStatusEl = document.getElementById('sig-joy-status');
  const pyOrderEl = document.getElementById('sig-py-order');
  const canvas = document.getElementById('signal-matrix');
  const buttons = [...document.querySelectorAll('[data-sig-dir]')];

  if (!container || !canvas || !joyStatusEl || !pyOrderEl) {
    return { trigger: () => {} };
  }

  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let blockX = 3;
  let blockY = 3;
  let ghostPos = null;
  let lastManualAt = 0;
  let isVisible = false;
  let timers = [];

  const DIR_COPY = {
    right: { joy: 'Derecha →', py: 'Mover bloque a la derecha', dx: 1, dy: 0 },
    left: { joy: 'Izquierda ←', py: 'Mover bloque a la izquierda', dx: -1, dy: 0 },
    up: { joy: 'Arriba ↑', py: 'Subir bloque', dx: 0, dy: -1 },
    down: { joy: 'Abajo ↓', py: 'Bajar bloque', dx: 0, dy: 1 }
  };

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }

  function drawMatrix() {
    const size = 128;
    const cell = 16; // 8 * 16 = 128px
    ctx.fillStyle = '#07030D';
    ctx.fillRect(0, 0, size, size);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const isCurrent = c >= blockX && c <= blockX + 1 && r >= blockY && r <= blockY + 1;
        const isGhost = ghostPos && c >= ghostPos.x && c <= ghostPos.x + 1 && r >= ghostPos.y && r <= ghostPos.y + 1;
        const cx = c * cell + cell / 2;
        const cy = r * cell + cell / 2;

        if (isCurrent) {
          ctx.beginPath();
          ctx.arc(cx, cy, 6.8, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 46, 147, 0.36)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
          ctx.fillStyle = '#FF2E93';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#FFF8D6';
          ctx.fill();
        } else if (isGhost) {
          ctx.beginPath();
          ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(155, 48, 255, 0.42)';
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
          ctx.fillStyle = '#1D1029';
          ctx.fill();
        }
      }
    }
  }

  function applyDirection(dirKey, isManual = false) {
    const meta = DIR_COPY[dirKey];
    if (!meta) return;
    if (isManual) lastManualAt = Date.now();

    clearTimers();
    [card1, card2, card3].forEach((el) => el?.classList.remove('is-lit'));
    [arrow1, arrow2].forEach((el) => el?.classList.remove('is-pulsing'));

    const prevX = blockX;
    const prevY = blockY;
    const nextX = Math.max(0, Math.min(6, blockX + meta.dx));
    const nextY = Math.max(0, Math.min(6, blockY + meta.dy));

    // Step 1: Joystick lights immediately
    joyStatusEl.textContent = meta.joy;
    card1?.classList.add('is-lit');

    if (reducedMotion) {
      pyOrderEl.textContent = meta.py;
      ghostPos = prevX !== nextX || prevY !== nextY ? { x: prevX, y: prevY } : null;
      blockX = nextX;
      blockY = nextY;
      drawMatrix();
      return;
    }

    // ~250ms traveling signal cascade: Step 1 -> Arrow 1 -> Step 2 -> Arrow 2 -> Step 3
    timers.push(window.setTimeout(() => arrow1?.classList.add('is-pulsing'), 55));
    timers.push(window.setTimeout(() => {
      pyOrderEl.textContent = meta.py;
      card2?.classList.add('is-lit');
    }, 110));
    timers.push(window.setTimeout(() => arrow2?.classList.add('is-pulsing'), 170));
    timers.push(window.setTimeout(() => {
      ghostPos = prevX !== nextX || prevY !== nextY ? { x: prevX, y: prevY } : null;
      blockX = nextX;
      blockY = nextY;
      card3?.classList.add('is-lit');
      drawMatrix();
    }, 225));

    timers.push(window.setTimeout(() => {
      [card1, card2, card3].forEach((el) => el?.classList.remove('is-lit'));
      [arrow1, arrow2].forEach((el) => el?.classList.remove('is-pulsing'));
      ghostPos = null;
      drawMatrix();
    }, 640));
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyDirection(btn.dataset.sigDir, true);
    });
  });

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => { isVisible = e.isIntersecting; });
    }, { threshold: 0.1 });
    obs.observe(container);
  }

  const demoSeq = ['right', 'down', 'left', 'up'];
  let demoIdx = 0;

  if (!reducedMotion) {
    window.setInterval(() => {
      if (!isVisible) return;
      if (Date.now() - lastManualAt < 3000) return;
      const dir = demoSeq[demoIdx % demoSeq.length];
      demoIdx++;
      applyDirection(dir, false);
    }, 1450);
  }

  drawMatrix();

  return {
    trigger: (dx = 0, dy = 0, manual = false) => {
      if (dx > 0) applyDirection('right', manual);
      else if (dx < 0) applyDirection('left', manual);
      else if (dy > 0) applyDirection('down', manual);
      else if (dy < 0) applyDirection('up', manual);
    }
  };
}
