/**
 * Live Hardware Signal Telemetry Bar (STAGE 03 · Cómo funciona).
 * Mirrors joystick ADC reads -> MicroPython dx/dy -> MAX7219 SPI hex bytes
 * and renders a live 8x8 test LED matrix.
 */
export function initTelemetryDeck() {
  const deck = document.getElementById('telemetry-deck');
  const adcEl = document.getElementById('tel-adc');
  const pyEl = document.getElementById('tel-py');
  const spiEl = document.getElementById('tel-spi');
  const canvas = document.getElementById('telemetry-matrix');
  const buttons = [...document.querySelectorAll('[data-tel-dir]')];

  if (!deck || !canvas || !adcEl || !pyEl || !spiEl) {
    return { setSignal: () => {} };
  }

  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cursorX = 3;
  let cursorY = 3;
  let lastManualAt = 0;
  let isVisible = false;

  const formatSigned = (n) => (n > 0 ? `+${n}` : String(n));
  const toHexByte = (bits) => `0x${bits.toString(16).toUpperCase().padStart(2, '0')}`;

  function renderMatrixAndSpi() {
    const rows = Array(8).fill(0);
    // 2x2 luminous pixel probe inside the 8x8 test matrix
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const px = Math.max(0, Math.min(7, cursorX + dx));
        const py = Math.max(0, Math.min(7, cursorY + dy));
        rows[py] |= 1 << (7 - px);
      }
    }

    const rTop = Math.max(0, cursorY - 1);
    const activeBytes = [
      toHexByte(rows[rTop]),
      toHexByte(rows[cursorY]),
      toHexByte(rows[Math.min(7, cursorY + 1)])
    ];
    spiEl.textContent = activeBytes.join(' ');

    const cell = 11; // 8 * 11 = 88px
    ctx.fillStyle = '#07030D';
    ctx.fillRect(0, 0, 88, 88);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const on = (rows[r] & (1 << (7 - c))) !== 0;
        const cx = c * cell + cell / 2;
        const cy = r * cell + cell / 2;

        if (on) {
          ctx.beginPath();
          ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 46, 147, 0.35)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#FF2E93';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
          ctx.fillStyle = '#FFF8D6';
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = '#1D1029';
          ctx.fill();
        }
      }
    }
  }

  function setSignal(dx = 0, dy = 0, manual = false) {
    if (manual) lastManualAt = Date.now();
    const clampedX = Math.max(-1, Math.min(1, Math.round(dx)));
    const clampedY = Math.max(-1, Math.min(1, Math.round(dy)));

    if (clampedX !== 0) cursorX = Math.max(0, Math.min(6, cursorX + clampedX));
    if (clampedY !== 0) cursorY = Math.max(0, Math.min(6, cursorY + clampedY));

    const adcX = clampedX === 0 ? 2048 : clampedX > 0 ? 3820 : 280;
    const adcY = clampedY === 0 ? 2048 : clampedY > 0 ? 3820 : 280;

    adcEl.textContent = `X: ${adcX} · Y: ${adcY}`;
    pyEl.textContent = `dx = ${formatSigned(clampedX)} · dy = ${formatSigned(clampedY)}`;
    renderMatrixAndSpi();
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.telDir;
      if (dir === 'left') setSignal(-1, 0, true);
      else if (dir === 'right') setSignal(1, 0, true);
      else if (dir === 'up') setSignal(0, -1, true);
      else if (dir === 'down') setSignal(0, 1, true);
    });
  });

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => { isVisible = e.isIntersecting; });
    }, { threshold: 0.1 });
    obs.observe(deck);
  }

  const demoMoves = [
    [1, 0], [1, 0], [0, 1], [-1, 0], [-1, 0], [0, -1], [0, 0]
  ];
  let demoStep = 0;

  if (!reducedMotion) {
    window.setInterval(() => {
      if (!isVisible) return;
      if (Date.now() - lastManualAt < 2500) return;
      const [dx, dy] = demoMoves[demoStep % demoMoves.length];
      demoStep++;
      setSignal(dx, dy, false);
    }, 900);
  }

  setSignal(0, 0, false);
  return { setSignal };
}
