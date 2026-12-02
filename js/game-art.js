/**
 * Animated 90s CRT pixel-art showcases for Stage 04 ("Los juegos").
 * Uses exclusively the approved neon palette (zero pure white) and pauses
 * cleanly when scrolled off-screen or when prefers-reduced-motion is active.
 */
const PALETTE = {
  c: '#00F0FF', // cyan CRT
  g: '#5CFF7A', // phosphor green
  p: '#FF2E93', // arcade pink
  s: '#FF85C2', // soft pink
  y: '#FFD23F', // coin yellow
  o: '#FF7A2F', // sunset orange
  v: '#9B30FF', // electric violet
  l: '#FFF8D6', // warm phosphor cream
  d: '#1D0B30'  // dark bezel cell shadow
};

function drawGrid(canvas, rows, cellSize) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cols = rows[0].length;
  canvas.width = cols * cellSize;
  canvas.height = rows.length * cellSize;

  ctx.fillStyle = '#07030D';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = PALETTE.d;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, cellSize - 2);
    }
  }

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const color = PALETTE[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, cellSize - 2);
      // Crisp 90s top-left pixel highlight
      ctx.fillStyle = 'rgba(255, 248, 214, 0.26)';
      ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, Math.max(2, Math.floor(cellSize * 0.22)));
    }
  }
}

export function renderGameArt() {
  const tetrisCanvas = document.getElementById('art-tetris');
  const invadersCanvas = document.getElementById('art-invaders');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let frameTick = 0;
  let tetrisVisible = true;
  let invadersVisible = true;

  function renderTetrisFrame(tick) {
    if (!tetrisCanvas) return;
    const base = [
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '......c...',
      '......c...',
      '......c...',
      'p.....c...',
      'ppp....o..',
      'yy.ss.ooo.',
      'yyssgg.cc.',
      'pppsgg.ccl',
      'cppvvgyyyl',
      'ccccvgyyyl',
      'ccccoogg.l'
    ].map((r) => r.split(''));

    // Animated falling pink T-piece + ghost outline
    const dropY = Math.min(4, tick % 7);
    const ghostY = 5;
    if (dropY < ghostY) {
      [[3, ghostY], [4, ghostY], [5, ghostY], [4, ghostY + 1]].forEach(([gx, gy]) => {
        if (base[gy][gx] === '.') base[gy][gx] = 'v';
      });
    }
    [[3, dropY], [4, dropY], [5, dropY], [4, dropY + 1]].forEach(([px, py]) => {
      base[py][px] = 'p';
    });

    // Periodic bottom-line phosphor flash
    if (tick % 7 === 6) {
      for (let c = 0; c < 10; c++) {
        base[15][c] = c % 2 === 0 ? 'l' : 'p';
      }
    }

    drawGrid(tetrisCanvas, base.map((r) => r.join('')), 16);
  }

  function renderInvadersFrame(tick) {
    if (!invadersCanvas) return;
    const grid = Array.from({ length: 26 }, () => Array(40).fill('.'));
    const stamp = (sprite, ox, oy, token) => {
      sprite.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '#' && grid[oy + r] && ox + c >= 0 && ox + c < 40) {
            grid[oy + r][ox + c] = token;
          }
        }
      });
    };

    const invFrameA = [
      '..#.....#..',
      '...#...#...',
      '..#######..',
      '.##.###.##.',
      '###########',
      '#.#######.#',
      '#.#.....#.#',
      '...##.##...'
    ];
    const invFrameB = [
      '..#.....#..',
      '#..#...#..#',
      '#.#######.#',
      '###.###.###',
      '###########',
      '.#########.',
      '..#.....#..',
      '.#.......#.'
    ];

    const sprite = tick % 2 === 0 ? invFrameA : invFrameB;
    const shiftX = tick % 4 === 1 || tick % 4 === 2 ? 1 : 0;

    [
      [1 + shiftX, 1, 'g'],
      [14 + shiftX, 1, 'c'],
      [27 + shiftX, 1, 'y'],
      [1 + shiftX, 10, 'p'],
      [14 + shiftX, 10, 'o'],
      [27 + shiftX, 10, 'v']
    ].forEach(([x, y, token]) => stamp(sprite, x, y, token));

    // Pixel defense shields
    stamp(['#####', '##.##'], 6, 19, 'y');
    stamp(['#####', '##.##'], 29, 19, 'y');

    // Sliding green defender ship + laser bolt + periodic explosion burst
    const shipOffsets = [14, 16, 18, 16];
    const sx = shipOffsets[tick % shipOffsets.length];
    stamp(['...#...', '..###..', '#######'], sx, 22, 'g');

    const laserY = 19 - (tick % 4) * 3;
    stamp(['#', '#'], sx + 3, laserY, 'l');

    if (tick % 4 === 3) {
      stamp(['#.#', '.#.', '#.#'], sx + 2, 13, 'y');
    }

    drawGrid(invadersCanvas, grid.map((r) => r.join('')), 8);
  }

  renderTetrisFrame(0);
  renderInvadersFrame(0);

  if (reducedMotion) return;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === tetrisCanvas) tetrisVisible = entry.isIntersecting;
        if (entry.target === invadersCanvas) invadersVisible = entry.isIntersecting;
      });
    }, { threshold: 0.05 });

    if (tetrisCanvas) observer.observe(tetrisCanvas);
    if (invadersCanvas) observer.observe(invadersCanvas);
  }

  window.setInterval(() => {
    frameTick++;
    if (tetrisVisible) renderTetrisFrame(frameTick);
    if (invadersVisible) renderInvadersFrame(frameTick);
  }, 360);
}
