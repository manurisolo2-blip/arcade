/**
 * 3-Layer Interactive Arcade Cursor System:
 *   1. Native pointer preserved + 14x7 geometric inertia follower with velocity tilt
 *   2. 40x40 grid-aligned large pixel trail behind content (#cursor-grid-canvas)
 *   3. Shrinking micro-pixel particle trail over content (#cursor-fx-canvas)
 * Uses a single self-pausing rAF loop and disables on touch / reduced-motion.
 */
const GRID_SIZE = 40;
const REST_ANGLE = (-35 * Math.PI) / 180;
const LERP_POS = 0.18;
const MAX_PARTICLES = 32;
const EMIT_DIST = 12;

const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  '[role="button"]',
  '[role="application"]',
  '.component-item',
  '.schematic-module',
  '#joystick-mount',
  '#coin-slot-btn'
].join(', ');

const CYAN_ACCENT_SELECTOR = [
  '.btn-arcade--cyan',
  '.hw-switch--cyan',
  '#joystick-mount',
  '#deck-btn-action',
  '[data-module="esp32"]',
  '[data-select-module="esp32"]',
  '[data-launch-game="tetris"]'
].join(', ');

function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function initArcadeCursor({ getContext = () => ({ game: 'tetris', turboRgb: false }) } = {}) {
  const gridCanvas = document.getElementById('cursor-grid-canvas');
  const fxCanvas = document.getElementById('cursor-fx-canvas');
  if (!gridCanvas || !fxCanvas) return { destroy: () => {} };

  const touchOrReduced =
    window.matchMedia('(hover: none)').matches ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (touchOrReduced) return { destroy: () => {} };

  const gridCtx = gridCanvas.getContext('2d');
  const fxCtx = fxCanvas.getContext('2d');
  if (!gridCtx || !fxCtx) return { destroy: () => {} };

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvases() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    [gridCanvas, fxCanvas].forEach((cv) => {
      cv.width = Math.floor(viewW * dpr);
      cv.height = Math.floor(viewH * dpr);
    });
    gridCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvases();

  let resizeRaf = null;
  const onResize = () => {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = null;
      resizeCanvases();
      ensureRunning();
    });
  };

  // Follower & trail state
  let targetX = viewW / 2;
  let targetY = viewH / 2;
  let fx = targetX;
  let fy = targetY;
  let hasMoved = false;

  let angle = REST_ANGLE;
  let targetAngle = REST_ANGLE;
  let followerAlpha = 0;
  let targetAlpha = 0;

  let isPressed = false;
  let hoverAccent = null; // null | '#FFD23F' | '#2CE6FF'
  let zoneGame = null;    // null | 'tetris' | 'invaders'
  let scaleX = 1;
  let scaleY = 1;

  let lastEmitX = fx;
  let lastEmitY = fy;
  let lastGridKey = '';
  let colorTick = 0;

  const gridCells = new Map();
  const particles = [];
  let rafId = null;

  function pickParticleColor() {
    const state = getContext() || {};
    const palette = ['#FF3B9A', '#FF8EC7', '#9B30FF'];
    const activeGame = zoneGame || state.game;

    if (activeGame === 'tetris') palette.push('#2CE6FF');
    else if (activeGame === 'invaders') palette.push('#5CFF7A');
    if (state.turboRgb) palette.push('#FFD23F');

    colorTick = (colorTick + 1) % palette.length;
    return palette[colorTick];
  }

  function lightGridCell(col, row, alpha) {
    if (col < 0 || row < 0 || col * GRID_SIZE > viewW || row * GRID_SIZE > viewH) return;
    const key = `${col},${row}`;
    const existing = gridCells.get(key);
    if (existing) {
      existing.alpha = Math.max(existing.alpha, alpha);
    } else {
      gridCells.set(key, { col, row, alpha });
    }
  }

  function emitParticle(x, y) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push({
      x,
      y,
      age: 0,
      opacity: 0.92,
      baseSize: 10,
      color: pickParticleColor()
    });
  }

  function detectTargetContext(el) {
    if (!el || typeof el.closest !== 'function') {
      hoverAccent = null;
      zoneGame = null;
      return;
    }

    const interactive = el.closest(INTERACTIVE_SELECTOR);
    if (interactive) {
      hoverAccent = interactive.closest(CYAN_ACCENT_SELECTOR) ? '#2CE6FF' : '#FFD23F';
    } else {
      hoverAccent = null;
    }

    if (el.closest('.game-band--tetris, #stage-02')) {
      zoneGame = 'tetris';
    } else if (el.closest('.game-band--invaders')) {
      zoneGame = 'invaders';
    } else {
      zoneGame = null;
    }
  }

  function onMouseMove(e) {
    targetX = e.clientX + 12;
    targetY = e.clientY + 14;
    if (!hasMoved || followerAlpha < 0.05) {
      fx = targetX;
      fy = targetY;
      lastEmitX = fx;
      lastEmitY = fy;
      hasMoved = true;
    }
    targetAlpha = 1;
    detectTargetContext(e.target);
    ensureRunning();
  }

  function onMouseDown(e) {
    isPressed = true;
    detectTargetContext(e.target);
    ensureRunning();
  }

  function onMouseUp() {
    isPressed = false;
    ensureRunning();
  }

  function onMouseLeave() {
    targetAlpha = 0;
    isPressed = false;
    hoverAccent = null;
    ensureRunning();
  }

  function updateAndDraw() {
    // 1. Update follower inertia & rotation
    const prevX = fx;
    const prevY = fy;
    fx += (targetX - fx) * LERP_POS;
    fy += (targetY - fy) * LERP_POS;

    const vx = fx - prevX;
    const vy = fy - prevY;
    const speed = Math.hypot(vx, vy);

    targetAngle = speed > 0.35 ? Math.atan2(vy, vx) : REST_ANGLE;
    angle += shortestAngleDiff(angle, targetAngle) * 0.2;

    followerAlpha += (targetAlpha - followerAlpha) * 0.16;
    if (followerAlpha < 0.005 && targetAlpha === 0) followerAlpha = 0;

    const targetScaleX = isPressed ? 0.82 : hoverAccent ? 1.12 : 1;
    const targetScaleY = isPressed ? 0.78 : hoverAccent ? 1.12 : 1;
    scaleX += (targetScaleX - scaleX) * 0.25;
    scaleY += (targetScaleY - scaleY) * 0.25;

    // 2. Light 40x40 background grid cells when moving
    if (followerAlpha > 0.12 && hasMoved) {
      const col = Math.floor(fx / GRID_SIZE);
      const row = Math.floor(fy / GRID_SIZE);
      const key = `${col},${row}`;
      const cur = gridCells.get(key);
      if (key !== lastGridKey || (speed > 0.8 && (!cur || cur.alpha < 0.24))) {
        lastGridKey = key;
        lightGridCell(col, row, 0.32);
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const [ox, oy] = dirs[Math.floor(Math.random() * dirs.length)];
        lightGridCell(col + ox, row + oy, 0.12);
      }

      // 3. Emit micro-pixel particles every >= 12px traveled
      if (Math.hypot(fx - lastEmitX, fy - lastEmitY) >= EMIT_DIST) {
        lastEmitX = fx;
        lastEmitY = fy;
        emitParticle(fx, fy);
      }
    }

    // Draw Layer 2: 40x40 background grid trail
    gridCtx.clearRect(0, 0, viewW, viewH);
    for (const [key, cell] of gridCells.entries()) {
      cell.alpha -= 0.015;
      if (cell.alpha <= 0.005) {
        gridCells.delete(key);
        continue;
      }
      // Shift from bright arcade pink (#FF2E93) to deep burgundy (#4A0E38) as it fades
      const t = Math.min(1, cell.alpha / 0.32);
      const r = Math.round(74 + (255 - 74) * t);
      const g = Math.round(14 + (46 - 14) * t);
      const b = Math.round(56 + (147 - 56) * t);
      gridCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${cell.alpha.toFixed(3)})`;
      gridCtx.fillRect(cell.col * GRID_SIZE, cell.row * GRID_SIZE, GRID_SIZE - 1, GRID_SIZE - 1);
    }

    // Draw Layer 3 & Layer 1 on foreground FX canvas
    fxCtx.clearRect(0, 0, viewW, viewH);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age++;
      p.opacity -= 0.04;
      if (p.opacity <= 0.01) {
        particles.splice(i, 1);
        continue;
      }
      const sizeMultiplier = Math.max(0.3, 1 - (1 - p.opacity) * 0.7);
      const size = p.baseSize * sizeMultiplier;
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, p.opacity);
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      fxCtx.restore();
    }

    if (followerAlpha > 0.01 && hasMoved) {
      const fill = hoverAccent || '#FCEAF4';
      const shadow = hoverAccent === '#FFD23F' ? '#FF3B9A' : hoverAccent === '#2CE6FF' ? '#0B0214' : '#FF3B9A';

      fxCtx.save();
      fxCtx.globalAlpha = followerAlpha;
      fxCtx.translate(fx, fy);
      fxCtx.rotate(angle);
      fxCtx.scale(scaleX, scaleY);

      // Crisp solid offset shadow
      fxCtx.fillStyle = shadow;
      fxCtx.fillRect(-5, -1.5, 14, 7);

      // Sharp rectangular arcade follower block (14x7, zero blur, never pure white)
      fxCtx.fillStyle = fill;
      fxCtx.fillRect(-7, -3.5, 14, 7);
      fxCtx.restore();
    }

    // Pause rAF loop cleanly when idle
    const settled =
      gridCells.size === 0 &&
      particles.length === 0 &&
      Math.abs(targetX - fx) < 0.25 &&
      Math.abs(targetY - fy) < 0.25 &&
      Math.abs(shortestAngleDiff(angle, targetAngle)) < 0.005 &&
      Math.abs(targetScaleX - scaleX) < 0.005 &&
      Math.abs(targetAlpha - followerAlpha) < 0.01;

    if (settled) {
      rafId = null;
    } else {
      rafId = window.requestAnimationFrame(updateAndDraw);
    }
  }

  function ensureRunning() {
    if (rafId === null) {
      rafId = window.requestAnimationFrame(updateAndDraw);
    }
  }

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('mousedown', onMouseDown, { passive: true });
  window.addEventListener('mouseup', onMouseUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave);
  window.addEventListener('blur', onMouseLeave);

  return {
    destroy: () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('blur', onMouseLeave);
      gridCtx.clearRect(0, 0, viewW, viewH);
      fxCtx.clearRect(0, 0, viewW, viewH);
    }
  };
}
