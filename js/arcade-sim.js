/**
 * RGB 8x32 LED Matrix Arcade Simulator (4 stacked 8x8 MAX7219 modules).
 * Features persistent per-game HI-SCORE in localStorage, NEW RECORD! celebration,
 * and secret TURBO RGB mode.
 */
const COLS = 8;
const ROWS = 32;
const CELL = 21;
const SEAM_GAP = 10;
const PAD_X = 4;
const PAD_Y = 1;
const LOGICAL_W = 176;
const LOGICAL_H = 704;
const HISCORE_STORAGE_KEY = 'itrt_arcade_hiscores_v1';

const RGB_CYCLE = ['#FF2E93', '#FFD23F', '#5CFF7A', '#00F0FF', '#9B30FF'];

const TETROMINO_DEFS = [
  { coords: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#00F0FF' },
  { coords: [[0, 0], [1, 0], [0, 1], [1, 1]], color: '#FFD23F' },
  { coords: [[0, 0], [1, 0], [2, 0], [1, 1]], color: '#FF2E93' },
  { coords: [[1, 0], [2, 0], [0, 1], [1, 1]], color: '#5CFF7A' },
  { coords: [[0, 0], [1, 0], [1, 1], [2, 1]], color: '#FF7A2F' },
  { coords: [[0, 0], [0, 1], [1, 1], [2, 1]], color: '#9B30FF' },
  { coords: [[2, 0], [0, 1], [1, 1], [2, 1]], color: '#FF85C2' }
];

const GLYPHS_3X5 = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  'P': ['111', '101', '111', '100', '100'],
  'G': ['111', '100', '101', '101', '111'],
  'O': ['111', '101', '101', '101', '111'],
  'C': ['111', '100', '100', '100', '111'],
  'R': ['110', '101', '110', '101', '101'],
  'B': ['110', '101', '110', '101', '110'],
  'W': ['101', '101', '111', '111', '101'],
  '!': ['010', '010', '010', '000', '010']
};

function loadHiScores() {
  try {
    const raw = window.localStorage.getItem(HISCORE_STORAGE_KEY);
    if (!raw) return { tetris: 0, invaders: 0 };
    const parsed = JSON.parse(raw);
    return {
      tetris: Math.max(0, Number(parsed?.tetris) || 0),
      invaders: Math.max(0, Number(parsed?.invaders) || 0)
    };
  } catch {
    return { tetris: 0, invaders: 0 };
  }
}

function saveHiScores(scores) {
  try {
    window.localStorage.setItem(HISCORE_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function createEmptyGrid(fill = null) {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(fill));
}

function rotateShape(coords, turns = 1) {
  let out = coords.map(([x, y]) => [x, y]);
  for (let i = 0; i < turns; i++) {
    out = out.map(([x, y]) => [y, -x]);
  }
  const minX = Math.min(...out.map(([x]) => x));
  const minY = Math.min(...out.map(([, y]) => y));
  return out.map(([x, y]) => [x - minX, y - minY]);
}

function normalizeShape(coords) {
  const minX = Math.min(...coords.map(([x]) => x));
  const minY = Math.min(...coords.map(([, y]) => y));
  return coords.map(([x, y]) => [x - minX, y - minY]);
}

export function createArcadeSimulator({
  canvas,
  audio,
  deferBoot = false,
  onHudUpdate = () => {},
  onJoystickMove = () => {},
  onActionPress = () => {}
}) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = LOGICAL_W * dpr;
  canvas.height = LOGICAL_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let currentGame = 'tetris';
  let simState = 'attract';
  let score = 0;
  const hiScores = loadHiScores();

  let runBaselineHi = hiScores.tetris;
  let newRecordCelebrated = false;
  let newRecordMs = 0;
  let turboRgb = false;
  let rgbPhase = 0;

  let bootProgress = reducedMotion ? 1 : 0;
  let bootPending = !reducedMotion && Boolean(deferBoot);
  let booting = !reducedMotion && !bootPending;
  let banner = null;
  let countdownValue = 9;
  let countdownAccum = 0;
  let p1FlashMs = 0;
  let destroyed = false;

  const trailGrid = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ color: '#FFF8D6', alpha: 0 }))
  );

  let joyResetTimer = null;
  const nudgeJoystick = (dx, dy) => {
    onJoystickMove(dx, dy);
    if (joyResetTimer) window.clearTimeout(joyResetTimer);
    joyResetTimer = window.setTimeout(() => onJoystickMove(0, 0), 170);
  };

  function notifyHud() {
    onHudUpdate({
      game: currentGame,
      state: simState,
      score,
      hiScore: hiScores[currentGame],
      hiScores: { ...hiScores },
      countdown: countdownValue,
      isNewRecord: newRecordMs > 0,
      turboRgb
    });
  }

  function setScore(next) {
    score = next;
    if (simState === 'playing' && score > hiScores[currentGame]) {
      hiScores[currentGame] = score;
      saveHiScores(hiScores);
      if (!newRecordCelebrated && score > runBaselineHi && score > 0) {
        newRecordCelebrated = true;
        newRecordMs = 2200;
        if (audio) audio.playNewRecord();
      }
    }
    notifyHud();
  }

  // =========================================================
  // TETRIS STATE & ENGINE
  // =========================================================
  let tGrid = createEmptyGrid(null);
  let tPiece = null;
  let tLinesCleared = 0;
  let tLevel = 1;
  let tClearing = null;

  function fitsTetris(shape, px, py, grid = tGrid) {
    return shape.every(([sx, sy]) => {
      const x = sx + px;
      const y = sy + py;
      if (x < 0 || x >= COLS || y >= ROWS) return false;
      if (y < 0) return true;
      return !grid[y][x];
    });
  }

  function evaluateBestTetrisPlacement(baseShape) {
    let best = { rot: 0, x: 2, score: Infinity };
    for (let rot = 0; rot < 4; rot++) {
      const shape = rotateShape(baseShape, rot);
      const width = Math.max(...shape.map(([x]) => x)) + 1;
      for (let px = 0; px <= COLS - width; px++) {
        let py = -2;
        if (!fitsTetris(shape, px, 0)) continue;
        while (fitsTetris(shape, px, py + 1)) py++;

        const sim = tGrid.map((r) => r.slice());
        let overflow = false;
        shape.forEach(([sx, sy]) => {
          const y = sy + py;
          if (y < 0) overflow = true;
          else sim[y][sx + px] = '#FFF8D6';
        });
        if (overflow) continue;

        let cleared = 0;
        const kept = sim.filter((row) => {
          const full = row.every(Boolean);
          if (full) cleared++;
          return !full;
        });
        while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));

        let holes = 0;
        let maxHeight = 0;
        for (let c = 0; c < COLS; c++) {
          let seenBlock = false;
          for (let r = 0; r < ROWS; r++) {
            if (kept[r][c]) {
              seenBlock = true;
              maxHeight = Math.max(maxHeight, ROWS - r);
            } else if (seenBlock) {
              holes++;
            }
          }
        }
        const cost = maxHeight * 1.4 + holes * 6 - cleared * 9;
        if (cost < best.score) {
          best = { rot, x: px, score: cost };
        }
      }
    }
    return best;
  }

  function spawnTetrisPiece() {
    const def = TETROMINO_DEFS[Math.floor(Math.random() * TETROMINO_DEFS.length)];
    const shape = normalizeShape(def.coords);
    const width = Math.max(...shape.map(([x]) => x)) + 1;
    const startX = Math.floor((COLS - width) / 2);

    if (!fitsTetris(shape, startX, 0)) {
      if (simState === 'playing') {
        enterCountdown();
        return;
      }
      tGrid = createEmptyGrid(null);
      setScore(0);
    }

    const plan = evaluateBestTetrisPlacement(shape);
    tPiece = {
      shape,
      color: def.color,
      rot: 0,
      x: startX,
      y: -1,
      targetRot: plan.rot,
      targetX: plan.x
    };
  }

  function lockTetrisPiece() {
    if (!tPiece) return;
    tPiece.shape.forEach(([sx, sy]) => {
      const y = sy + tPiece.y;
      if (y >= 0 && y < ROWS) {
        tGrid[y][sx + tPiece.x] = tPiece.color;
      }
    });
    tPiece = null;

    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (tGrid[r].every(Boolean)) fullRows.push(r);
    }

    if (fullRows.length > 0) {
      tClearing = { rows: fullRows, step: 0, accum: 0 };
      if (simState === 'playing' && audio) audio.playLineClear();
    } else if (simState === 'playing' && audio) {
      audio.playDrop();
    }
  }

  function finishTetrisClear() {
    if (!tClearing) return;
    const clearedSet = new Set(tClearing.rows);
    const count = tClearing.rows.length;
    tGrid = tGrid.filter((_, idx) => !clearedSet.has(idx));
    while (tGrid.length < ROWS) {
      tGrid.unshift(Array(COLS).fill(null));
    }
    tLinesCleared += count;
    tLevel = 1 + Math.floor(tLinesCleared / 4);
    const pts = [0, 100, 300, 500, 800][count] || count * 200;
    setScore(score + pts);
    tClearing = null;
  }

  function stepTetrisGravity() {
    if (tClearing) return;
    if (!tPiece) {
      spawnTetrisPiece();
      return;
    }
    if (fitsTetris(tPiece.shape, tPiece.x, tPiece.y + 1)) {
      tPiece.y++;
    } else {
      lockTetrisPiece();
    }
  }

  function stepTetrisAttractAI() {
    if (tClearing) return;
    if (!tPiece) {
      spawnTetrisPiece();
      return;
    }
    if (tPiece.rot !== tPiece.targetRot) {
      const rotated = rotateShape(tPiece.shape, 1);
      if (fitsTetris(rotated, tPiece.x, tPiece.y)) {
        tPiece.shape = rotated;
        tPiece.rot = (tPiece.rot + 1) % 4;
        onActionPress();
      } else {
        tPiece.targetRot = tPiece.rot;
      }
    } else if (tPiece.x !== tPiece.targetX) {
      const dir = Math.sign(tPiece.targetX - tPiece.x);
      if (fitsTetris(tPiece.shape, tPiece.x + dir, tPiece.y)) {
        tPiece.x += dir;
        nudgeJoystick(dir, 0);
      }
    }
    stepTetrisGravity();
  }

  // =========================================================
  // SPACE INVADERS STATE & ENGINE
  // =========================================================
  const INVADER_ROW_COLORS = ['#FF2E93', '#00F0FF', '#5CFF7A'];
  let invList = [];
  let invDir = 1;
  let invWave = 1;
  let invTick = 0;
  let invAnimFrame = 0;
  let shipX = 3;
  let playerShot = null;
  let enemyShot = null;
  let shields = [];
  let explosions = [];

  function spawnInvadersWave(resetScore = false) {
    invList = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        invList.push({ x: 1 + c * 2, y: 2 + r * 2, row: r });
      }
    }
    shields = [
      { x: 1, y: ROWS - 5, hp: 2 },
      { x: 2, y: ROWS - 5, hp: 2 },
      { x: 5, y: ROWS - 5, hp: 2 },
      { x: 6, y: ROWS - 5, hp: 2 }
    ];
    invDir = 1;
    invAnimFrame = 0;
    shipX = 3;
    playerShot = null;
    enemyShot = null;
    explosions = [];
    if (resetScore) {
      invWave = 1;
      setScore(0);
    }
  }

  function stepInvaders() {
    invTick++;

    explosions.forEach((ex) => { ex.ttl--; });
    explosions = explosions.filter((ex) => ex.ttl > 0);

    if (playerShot) {
      playerShot.y--;
      const shieldHit = shields.find((s) => s.hp > 0 && s.x === playerShot.x && s.y === playerShot.y);
      if (shieldHit) {
        shieldHit.hp--;
        playerShot = null;
        if (simState === 'playing' && audio) audio.playShieldHit();
      } else {
        const hitIdx = invList.findIndex(
          (inv) => inv.x === playerShot.x && (inv.y === playerShot.y || inv.y === playerShot.y + 1)
        );
        if (hitIdx >= 0) {
          const hit = invList[hitIdx];
          explosions.push({ x: hit.x, y: hit.y, ttl: 3 });
          invList.splice(hitIdx, 1);
          playerShot = null;
          setScore(score + 50);
          if (simState === 'playing' && audio) audio.playInvaderHit();
        } else if (playerShot.y < 0) {
          playerShot = null;
        }
      }
    }

    if (simState === 'playing') {
      if (enemyShot) {
        if (invTick % 2 === 0) {
          enemyShot.y++;
          const shieldHit = shields.find((s) => s.hp > 0 && s.x === enemyShot.x && s.y === enemyShot.y);
          if (shieldHit) {
            shieldHit.hp--;
            enemyShot = null;
            if (audio) audio.playShieldHit();
          } else {
            const hitShip =
              (enemyShot.y === ROWS - 1 && Math.abs(enemyShot.x - shipX) <= 1) ||
              (enemyShot.y === ROWS - 2 && enemyShot.x === shipX);
            if (hitShip) {
              explosions.push({ x: shipX, y: ROWS - 1, ttl: 4 });
              enterCountdown();
              return;
            }
            if (enemyShot.y >= ROWS) enemyShot = null;
          }
        }
      } else if (invList.length && invTick % Math.max(12, 20 - invWave * 2) === 0) {
        const shooter = invList[Math.floor(Math.random() * invList.length)];
        enemyShot = { x: shooter.x, y: shooter.y + 1 };
      }
    }

    const marchCadence = Math.max(2, Math.floor((6 - Math.min(3, invWave - 1)) * (invList.length / 9 + 0.45)));
    if (invList.length && invTick % marchCadence === 0) {
      invAnimFrame = invAnimFrame ^ 1;
      const maxX = Math.max(...invList.map((i) => i.x));
      const minX = Math.min(...invList.map((i) => i.x));
      if ((invDir > 0 && maxX >= COLS - 1) || (invDir < 0 && minX <= 0)) {
        invDir *= -1;
        invList.forEach((i) => i.y++);
      } else {
        invList.forEach((i) => {
          i.x += invDir;
        });
      }
    }

    if (invList.some((i) => i.y >= ROWS - 3)) {
      if (simState === 'playing') {
        enterCountdown();
        return;
      }
      spawnInvadersWave(true);
      return;
    }

    if (!invList.length) {
      invWave++;
      setScore(score + 250);
      if (simState === 'playing') {
        if (audio) audio.playWaveClear();
        banner = {
          lines: [['W', String(Math.min(9, invWave))]],
          color: '#5CFF7A',
          ttlMs: 520,
          nextState: 'playing'
        };
        simState = 'banner';
        notifyHud();
      }
      spawnInvadersWave(false);
      return;
    }

    if (simState === 'attract') {
      const target = invList.reduce((lowest, inv) => (inv.y > lowest.y ? inv : lowest), invList[0]);
      const dir = Math.sign(target.x - shipX);
      if (dir !== 0 && invTick % 2 === 0) {
        shipX = Math.max(1, Math.min(COLS - 2, shipX + dir));
        nudgeJoystick(dir, 0);
      }
      if (!playerShot && invList.some((i) => i.x === shipX) && invTick % 4 === 0) {
        playerShot = { x: shipX, y: ROWS - 3 };
        onActionPress();
      }
    }
  }

  // =========================================================
  // STATE MACHINE: ATTRACT / COIN / TAKEOVER / COUNTDOWN / TURBO RGB
  // =========================================================
  function resetCurrentGame() {
    tClearing = null;
    newRecordCelebrated = false;
    newRecordMs = 0;
    runBaselineHi = hiScores[currentGame];
    setScore(0);
    if (currentGame === 'tetris') {
      tGrid = createEmptyGrid(null);
      tPiece = null;
      tLinesCleared = 0;
      tLevel = 1;
      spawnTetrisPiece();
    } else {
      spawnInvadersWave(true);
    }
  }

  function enterCountdown() {
    simState = 'countdown';
    countdownValue = 9;
    countdownAccum = 0;
    newRecordMs = 0;
    if (audio) audio.playGameOver();
    notifyHud();
  }

  function insertCoin(targetGame = currentGame) {
    if (targetGame !== currentGame) {
      currentGame = targetGame;
    }
    resetCurrentGame();
    if (audio) audio.playCoin();
    simState = 'banner';
    banner = {
      lines: [['1', 'C'], ['G', 'O']],
      color: '#FFD23F',
      ttlMs: reducedMotion ? 120 : 600,
      nextState: 'playing'
    };
    notifyHud();
    drawMatrix();
  }

  function takeover(initialAction = null) {
    if (simState === 'banner') return;
    if (simState === 'attract' || simState === 'countdown') {
      resetCurrentGame();
      simState = 'playing';
      p1FlashMs = reducedMotion ? 0 : 420;
      if (audio) audio.playStart();
      notifyHud();
    }
    if (initialAction) {
      triggerControl(initialAction);
    }
  }

  function returnToAttract() {
    if (simState === 'attract') return;
    simState = 'attract';
    banner = null;
    p1FlashMs = 0;
    newRecordMs = 0;
    resetCurrentGame();
    notifyHud();
    drawMatrix();
  }

  function setGame(game) {
    if (game !== 'tetris' && game !== 'invaders') return;
    currentGame = game;
    banner = null;
    if (simState === 'countdown') simState = 'attract';
    resetCurrentGame();
    notifyHud();
    drawMatrix();
  }

  function toggleTurboRgb() {
    turboRgb = !turboRgb;
    if (audio) {
      if (turboRgb) audio.playSecretUnlock();
      else audio.playSwitch();
    }
    if (turboRgb) {
      const resumeState = simState === 'playing' ? 'playing' : 'attract';
      banner = {
        lines: [['R', 'G'], ['B', '!']],
        color: '#00F0FF',
        ttlMs: reducedMotion ? 120 : 620,
        nextState: resumeState
      };
      simState = 'banner';
    }
    notifyHud();
    drawMatrix();
    return turboRgb;
  }

  function triggerControl(action) {
    if (simState === 'banner') return;
    if (simState === 'attract' || simState === 'countdown') {
      takeover(action);
      return;
    }

    if (currentGame === 'tetris') {
      if (tClearing) return;
      if (!tPiece) spawnTetrisPiece();
      if (!tPiece) return;

      if (action === 'left') {
        if (fitsTetris(tPiece.shape, tPiece.x - 1, tPiece.y)) tPiece.x--;
        nudgeJoystick(-1, 0);
      } else if (action === 'right') {
        if (fitsTetris(tPiece.shape, tPiece.x + 1, tPiece.y)) tPiece.x++;
        nudgeJoystick(1, 0);
      } else if (action === 'down') {
        if (fitsTetris(tPiece.shape, tPiece.x, tPiece.y + 1)) {
          tPiece.y++;
          setScore(score + 2);
        } else {
          lockTetrisPiece();
        }
        nudgeJoystick(0, 1);
      } else if (action === 'drop') {
        let dropped = 0;
        while (fitsTetris(tPiece.shape, tPiece.x, tPiece.y + 1)) {
          tPiece.y++;
          dropped++;
        }
        if (dropped > 0) setScore(score + dropped * 2);
        lockTetrisPiece();
        nudgeJoystick(0, 1);
      } else if (action === 'action') {
        const rotated = rotateShape(tPiece.shape, 1);
        const kicks = [0, -1, 1, -2, 2];
        for (const offset of kicks) {
          if (fitsTetris(rotated, tPiece.x + offset, tPiece.y)) {
            tPiece.shape = rotated;
            tPiece.x += offset;
            if (audio) audio.playRotate();
            onActionPress();
            break;
          }
        }
      }
    } else {
      if (action === 'left') {
        shipX = Math.max(1, shipX - 1);
        nudgeJoystick(-1, 0);
      } else if (action === 'right') {
        shipX = Math.min(COLS - 2, shipX + 1);
        nudgeJoystick(1, 0);
      } else if (action === 'action' || action === 'drop') {
        if (!playerShot) {
          playerShot = { x: shipX, y: ROWS - 3 };
          if (audio) audio.playLaser();
          onActionPress();
        }
      }
    }
    drawMatrix();
  }

  // =========================================================
  // LUMINOUS RGB LED MATRIX RENDERER
  // =========================================================
  function getLedCenter(col, row) {
    const moduleIndex = Math.floor(row / 8);
    const x = PAD_X + col * CELL + CELL / 2;
    const y = PAD_Y + row * CELL + moduleIndex * SEAM_GAP + CELL / 2;
    return [x, y];
  }

  function stampGlyph(frame, char, ox, oy, color, alpha = 1) {
    const pattern = GLYPHS_3X5[char];
    if (!pattern) return;
    pattern.forEach((rowStr, r) => {
      for (let c = 0; c < rowStr.length; c++) {
        if (rowStr[c] === '1') {
          const y = oy + r;
          const x = ox + c;
          if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
            frame[y][x] = { color, alpha };
          }
        }
      }
    });
  }

  function drawMatrix() {
    ctx.fillStyle = '#07030D';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    for (let m = 0; m < 4; m++) {
      const yTop = PAD_Y + m * (8 * CELL + SEAM_GAP);
      ctx.fillStyle = '#0E0618';
      ctx.fillRect(2, yTop, LOGICAL_W - 4, 8 * CELL);
      if (m > 0) {
        ctx.fillStyle = '#040108';
        ctx.fillRect(0, yTop - SEAM_GAP, LOGICAL_W, SEAM_GAP);
        ctx.fillStyle = '#2F1946';
        ctx.fillRect(2, yTop - SEAM_GAP, LOGICAL_W - 4, 1);
        ctx.fillRect(2, yTop - 1, LOGICAL_W - 4, 1);
      }
    }

    const frame = createEmptyGrid(null);

    if (booting) {
      const litRows = Math.floor(bootProgress * (ROWS + 5));
      const sweepColors = ['#FF2E93', '#FFD23F', '#00F0FF', '#5CFF7A'];
      for (let r = 0; r < ROWS; r++) {
        if (r <= litRows && r >= litRows - 4) {
          const color = sweepColors[Math.floor(r / 8) % sweepColors.length];
          for (let c = 0; c < COLS; c++) frame[r][c] = { color, alpha: 1 };
        }
      }
    } else if (simState === 'banner' && banner) {
      const baseY = banner.lines.length === 1 ? 13 : 9;
      banner.lines.forEach(([ch1, ch2], lineIdx) => {
        const y = baseY + lineIdx * 8;
        if (ch1) stampGlyph(frame, ch1, 0, y, banner.color, 1);
        if (ch2) stampGlyph(frame, ch2, 5, y, '#FFF8D6', 1);
      });
    } else if (simState === 'countdown') {
      const digit = String(Math.max(0, countdownValue));
      const pulseColor = countdownValue % 2 === 0 ? '#FFD23F' : '#FF2E93';
      for (let c = 1; c <= 6; c++) {
        frame[10][c] = { color: '#FF2E93', alpha: 0.65 };
        frame[20][c] = { color: '#FF2E93', alpha: 0.65 };
      }
      stampGlyph(frame, digit, 2, 13, pulseColor, 1);
    } else if (currentGame === 'tetris') {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (tGrid[r][c]) frame[r][c] = { color: tGrid[r][c], alpha: 1 };
        }
      }
      if (tClearing) {
        const flashColor = tClearing.step % 2 === 0 ? '#FFF8D6' : '#FF2E93';
        tClearing.rows.forEach((rowIdx) => {
          for (let c = 0; c < COLS; c++) {
            if (c >= tClearing.step && c < COLS - tClearing.step) {
              frame[rowIdx][c] = { color: flashColor, alpha: 1 };
            } else {
              frame[rowIdx][c] = null;
            }
          }
        });
      } else if (tPiece) {
        let ghostY = tPiece.y;
        while (fitsTetris(tPiece.shape, tPiece.x, ghostY + 1)) ghostY++;
        if (ghostY > tPiece.y) {
          tPiece.shape.forEach(([sx, sy]) => {
            const gy = sy + ghostY;
            const gx = sx + tPiece.x;
            if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS && !frame[gy][gx]) {
              frame[gy][gx] = { color: tPiece.color, alpha: 0.25 };
            }
          });
        }
        tPiece.shape.forEach(([sx, sy]) => {
          const y = sy + tPiece.y;
          const x = sx + tPiece.x;
          if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
            frame[y][x] = { color: tPiece.color, alpha: 1 };
          }
        });
      }
    } else {
      invList.forEach((inv) => {
        if (inv.y >= 0 && inv.y < ROWS) {
          const baseColor = INVADER_ROW_COLORS[inv.row % INVADER_ROW_COLORS.length];
          const shimmer = invAnimFrame === 1 && (inv.x + inv.row) % 2 === 0 ? '#FFF8D6' : baseColor;
          frame[inv.y][inv.x] = { color: shimmer, alpha: 1 };
        }
      });

      shields.forEach((s) => {
        if (s.hp > 0) {
          frame[s.y][s.x] = { color: s.hp === 2 ? '#FFD23F' : '#FF7A2F', alpha: s.hp === 2 ? 0.95 : 0.65 };
        }
      });

      explosions.forEach((ex) => {
        const burstColor = ex.ttl % 2 === 0 ? '#FFD23F' : '#FF2E93';
        [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => {
          const x = ex.x + dx;
          const y = ex.y + dy;
          if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
            frame[y][x] = { color: burstColor, alpha: ex.ttl >= 2 ? 1 : 0.55 };
          }
        });
      });

      frame[ROWS - 2][shipX] = { color: '#FFF8D6', alpha: 1 };
      frame[ROWS - 1][shipX - 1] = { color: '#5CFF7A', alpha: 1 };
      frame[ROWS - 1][shipX] = { color: '#5CFF7A', alpha: 1 };
      frame[ROWS - 1][shipX + 1] = { color: '#5CFF7A', alpha: 1 };

      if (playerShot && playerShot.y >= 0 && playerShot.y < ROWS) {
        frame[playerShot.y][playerShot.x] = { color: '#FFF8D6', alpha: 1 };
        if (playerShot.y + 1 < ROWS - 2) {
          frame[playerShot.y + 1][playerShot.x] = { color: '#00F0FF', alpha: 0.6 };
        }
      }

      if (enemyShot && enemyShot.y >= 0 && enemyShot.y < ROWS) {
        frame[enemyShot.y][enemyShot.x] = { color: '#FF7A2F', alpha: 1 };
      }
    }

    if (p1FlashMs > 0) {
      for (let c = 0; c < COLS; c++) {
        if (!frame[0][c]) frame[0][c] = { color: '#FFD23F', alpha: 0.9 };
      }
    }

    if (newRecordMs > 0) {
      const shimmerCol = Math.floor(newRecordMs / 160) % 2 === 0 ? '#FFD23F' : '#FF2E93';
      for (let c = 0; c < COLS; c++) {
        if (!frame[0][c]) frame[0][c] = { color: shimmerCol, alpha: 0.95 };
        if (!frame[ROWS - 1][c]) frame[ROWS - 1][c] = { color: shimmerCol, alpha: 0.8 };
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = frame[r][c];
        const [cx, cy] = getLedCenter(c, r);

        if (cell) {
          const activeColor = turboRgb && simState !== 'banner'
            ? RGB_CYCLE[(r + c + rgbPhase) % RGB_CYCLE.length]
            : cell.color;

          trailGrid[r][c] = { color: activeColor, alpha: Math.max(trailGrid[r][c].alpha, cell.alpha * 0.45) };
          const [rgbR, rgbG, rgbB] = hexToRgb(activeColor);
          const alpha = cell.alpha;

          if (alpha >= 0.45) {
            const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, CELL * 0.54);
            grad.addColorStop(0, `rgba(${rgbR}, ${rgbG}, ${rgbB}, ${(0.58 * alpha).toFixed(2)})`);
            grad.addColorStop(1, `rgba(${rgbR}, ${rgbG}, ${rgbB}, 0)`);
            ctx.beginPath();
            ctx.arc(cx, cy, CELL * 0.54, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(cx, cy, CELL * (alpha >= 0.5 ? 0.32 : 0.25), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgbR}, ${rgbG}, ${rgbB}, ${alpha.toFixed(2)})`;
          ctx.fill();

          if (alpha >= 0.85) {
            ctx.beginPath();
            ctx.arc(cx, cy, CELL * 0.13, 0, Math.PI * 2);
            ctx.fillStyle = '#FFF8D6';
            ctx.fill();
          }
        } else {
          if (trailGrid[r][c].alpha > 0.06) {
            trailGrid[r][c].alpha = Math.max(0, trailGrid[r][c].alpha - 0.12);
            const [tr, tg, tb] = hexToRgb(trailGrid[r][c].color);
            ctx.beginPath();
            ctx.arc(cx, cy, CELL * 0.23, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${trailGrid[r][c].alpha.toFixed(2)})`;
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(cx, cy, CELL * 0.21, 0, Math.PI * 2);
            ctx.fillStyle = '#1D1029';
            ctx.fill();
          }
        }
      }
    }
  }

  let lastTime = performance.now();
  let logicAccum = 0;
  let rgbAccum = 0;
  let rafId = null;
  let heroVisible = true;
  let bootStart = performance.now();

  function tickLoop(now) {
    if (destroyed) return;
    const dt = Math.min(80, now - lastTime);
    lastTime = now;

    if (bootPending) {
      drawMatrix();
      rafId = window.requestAnimationFrame(tickLoop);
      return;
    }

    if (p1FlashMs > 0) p1FlashMs = Math.max(0, p1FlashMs - dt);
    if (newRecordMs > 0) {
      newRecordMs = Math.max(0, newRecordMs - dt);
      if (newRecordMs === 0) notifyHud();
    }
    if (turboRgb) {
      rgbAccum += dt;
      if (rgbAccum >= 130) {
        rgbAccum = 0;
        rgbPhase = (rgbPhase + 1) % RGB_CYCLE.length;
      }
    }

    const speedMul = turboRgb ? 0.72 : 1;

    if (booting) {
      bootProgress = Math.min(1, (now - bootStart) / 600);
      if (bootProgress >= 1) booting = false;
      drawMatrix();
    } else if (simState === 'banner' && banner) {
      banner.ttlMs -= dt;
      if (banner.ttlMs <= 0) {
        simState = banner.nextState;
        banner = null;
        notifyHud();
      }
      drawMatrix();
    } else if (simState === 'countdown') {
      countdownAccum += dt;
      if (countdownAccum >= 950) {
        countdownAccum = 0;
        countdownValue--;
        if (countdownValue < 0) {
          returnToAttract();
        } else {
          if (audio) audio.playCountdownTick();
          notifyHud();
          drawMatrix();
        }
      }
    } else if (currentGame === 'tetris') {
      if (tClearing) {
        tClearing.accum += dt;
        if (tClearing.accum >= 65) {
          tClearing.accum = 0;
          tClearing.step++;
          if (tClearing.step > 4) finishTetrisClear();
          drawMatrix();
        }
      } else {
        logicAccum += dt;
        const baseCadence = simState === 'playing'
          ? Math.max(150, 430 - (tLevel - 1) * 38)
          : (reducedMotion ? 999999 : 145);
        if (logicAccum >= baseCadence * speedMul) {
          logicAccum = 0;
          if (simState === 'playing') stepTetrisGravity();
          else stepTetrisAttractAI();
          drawMatrix();
        }
      }
    } else {
      logicAccum += dt;
      const baseCadence = simState === 'playing' ? 82 : (reducedMotion ? 999999 : 110);
      if (logicAccum >= baseCadence * speedMul) {
        logicAccum = 0;
        stepInvaders();
        drawMatrix();
      }
    }

    rafId = window.requestAnimationFrame(tickLoop);
  }

  function onKeyDown(e) {
    if (!heroVisible) return;
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

    if (e.code === 'Escape') {
      if (simState !== 'attract') {
        e.preventDefault();
        returnToAttract();
      }
      return;
    }

    const map = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowUp: 'action',
      KeyW: 'action',
      Space: 'action'
    };

    const action = map[e.code];
    if (!action) return;

    e.preventDefault();
    triggerControl(action);
  }

  window.addEventListener('keydown', onKeyDown);
  resetCurrentGame();
  notifyHud();
  drawMatrix();
  rafId = window.requestAnimationFrame(tickLoop);

  return {
    setGame,
    insertCoin,
    takeover,
    returnToAttract,
    toggleTurboRgb,
    triggerControl,
    triggerBootSweep: () => {
      if (destroyed || reducedMotion) return;
      bootPending = false;
      booting = true;
      bootProgress = 0;
      bootStart = performance.now();
      drawMatrix();
    },
    setHeroVisible: (visible) => {
      heroVisible = Boolean(visible);
      if (!heroVisible && simState !== 'attract') {
        returnToAttract();
      }
    },
    getState: () => ({
      game: currentGame,
      state: simState,
      score,
      hiScore: hiScores[currentGame],
      hiScores: { ...hiScores },
      turboRgb
    }),
    destroy: () => {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    }
  };
}
