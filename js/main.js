import { ArcadeAudio } from './audio.js';
import { createArcadeSimulator } from './arcade-sim.js';
import { renderGameArt } from './game-art.js';
import { renderRealPhotos } from './real-photos.js';
import { initSignalDemo } from './telemetry.js';
import { initScrollFx } from './scroll-fx.js';
import { initArcadeCursor } from './arcade-cursor.js';

function padScore(value) {
  return String(Math.max(0, Math.min(99999, Math.floor(value)))).padStart(4, '0');
}

const KONAMI_SEQ = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
  'KeyB', 'KeyA'
];

document.addEventListener('DOMContentLoaded', () => {
  const audio = new ArcadeAudio();
  const signalDemo = initSignalDemo();

  const canvas = document.getElementById('arcade-canvas');
  const cabinetHud = document.getElementById('cabinet-hud');
  const hudScore = document.getElementById('hud-score');
  const hudHiScore = document.getElementById('hud-hiscore');
  const hudGameName = document.getElementById('hud-game-name');
  const hudModeStatus = document.getElementById('hud-mode-status');

  const recTetrisEl = document.getElementById('rec-tetris');
  const recInvadersEl = document.getElementById('rec-invaders');
  const schoolBadge = document.getElementById('school-badge');
  const turboBadge = document.getElementById('turbo-badge');

  const btnTetris = document.getElementById('btn-game-tetris');
  const btnInvaders = document.getElementById('btn-game-invaders');
  const btnSfxToggle = document.getElementById('btn-sfx-toggle');
  const sfxLabel = document.getElementById('sfx-label');

  const cabinetDeck = document.getElementById('cabinet-deck');
  const joystickMount = document.getElementById('joystick-mount');
  const deckBtnAction = document.getElementById('deck-btn-action');
  const deckBtnSecondary = document.getElementById('deck-btn-secondary');
  const deckLabelAction = document.getElementById('deck-label-action');
  const deckLabelSecondary = document.getElementById('deck-label-secondary');
  const coinSlotBtn = document.getElementById('coin-slot-btn');

  let actionGlowTimer = null;

  const simulator = createArcadeSimulator({
    canvas,
    audio,
    deferBoot: document.documentElement.classList.contains('is-booting'),
    onHudUpdate: ({ game, state, score, hiScore, hiScores, countdown, isNewRecord, turboRgb }) => {
      const isTetris = game === 'tetris';

      if (cabinetHud) cabinetHud.dataset.game = game;
      if (cabinetDeck) cabinetDeck.dataset.game = game;
      if (hudScore) hudScore.textContent = padScore(score);
      if (hudHiScore) hudHiScore.textContent = padScore(hiScore);
      if (hudGameName) hudGameName.textContent = isTetris ? 'TETRIS' : 'INVADERS';

      if (recTetrisEl && hiScores) recTetrisEl.textContent = padScore(hiScores.tetris);
      if (recInvadersEl && hiScores) recInvadersEl.textContent = padScore(hiScores.invaders);

      if (hudModeStatus) {
        hudModeStatus.classList.toggle('is-record', Boolean(isNewRecord));
        if (isNewRecord) hudModeStatus.textContent = 'NEW RECORD!';
        else if (state === 'playing' || state === 'banner') hudModeStatus.textContent = '1P';
        else if (state === 'countdown') hudModeStatus.textContent = `CONT? ${countdown}`;
        else hudModeStatus.textContent = 'DEMO';
      }

      if (btnTetris) btnTetris.setAttribute('aria-pressed', String(isTetris));
      if (btnInvaders) btnInvaders.setAttribute('aria-pressed', String(!isTetris));

      if (deckBtnAction && deckLabelAction) {
        deckLabelAction.textContent = isTetris ? 'ROTAR' : 'DISPARAR';
        deckBtnAction.setAttribute('aria-label', isTetris ? 'Rotar pieza' : 'Disparar láser');
      }
      if (deckBtnSecondary && deckLabelSecondary) {
        deckLabelSecondary.textContent = isTetris ? 'BAJAR' : 'JUEGO';
        deckBtnSecondary.setAttribute('aria-label', isTetris ? 'Bajar pieza rápido' : 'Cambiar a Tetris');
      }

      if (turboRgb) {
        document.documentElement.setAttribute('data-turbo-rgb', 'true');
        if (turboBadge) turboBadge.hidden = false;
      } else {
        document.documentElement.removeAttribute('data-turbo-rgb');
        if (turboBadge) turboBadge.hidden = true;
      }
    },
    onJoystickMove: (dx, dy) => {
      if (joystickMount) {
        joystickMount.style.setProperty('--jx', String(dx));
        joystickMount.style.setProperty('--jy', String(dy));
        if (dx < 0) joystickMount.dataset.dir = 'left';
        else if (dx > 0) joystickMount.dataset.dir = 'right';
        else if (dy > 0) joystickMount.dataset.dir = 'down';
        else if (dy < 0) joystickMount.dataset.dir = 'up';
        else delete joystickMount.dataset.dir;
      }
      if (dx !== 0 || dy !== 0) {
        signalDemo.trigger(dx, dy, false);
      }
    },
    onActionPress: () => {
      if (!deckBtnAction) return;
      deckBtnAction.classList.add('is-active');
      if (actionGlowTimer) window.clearTimeout(actionGlowTimer);
      actionGlowTimer = window.setTimeout(() => deckBtnAction.classList.remove('is-active'), 110);
    }
  });

  // Tactile Hardware Switches
  if (btnTetris) {
    btnTetris.addEventListener('click', () => {
      audio.playSwitch();
      simulator.setGame('tetris');
    });
  }

  if (btnInvaders) {
    btnInvaders.addEventListener('click', () => {
      audio.playSwitch();
      simulator.setGame('invaders');
    });
  }

  if (btnSfxToggle) {
    btnSfxToggle.addEventListener('click', () => {
      const enabled = audio.toggle();
      btnSfxToggle.setAttribute('aria-pressed', String(enabled));
      if (sfxLabel) sfxLabel.textContent = enabled ? 'SFX: ON' : 'SFX: OFF';
      if (enabled) audio.playSwitch();
    });
  }

  // Interactive Pulsing Coin Slot
  if (coinSlotBtn) {
    coinSlotBtn.addEventListener('click', () => {
      coinSlotBtn.classList.remove('is-inserting');
      void coinSlotBtn.offsetWidth;
      coinSlotBtn.classList.add('is-inserting');
      window.setTimeout(() => coinSlotBtn.classList.remove('is-inserting'), 420);
      simulator.insertCoin();
    });
  }

  // Integrated Cabinet Round Push-Buttons
  if (deckBtnAction) {
    deckBtnAction.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      deckBtnAction.classList.add('is-active');
      simulator.triggerControl('action');
    });
    const clearAction = () => deckBtnAction.classList.remove('is-active');
    deckBtnAction.addEventListener('pointerup', clearAction);
    deckBtnAction.addEventListener('pointercancel', clearAction);
    deckBtnAction.addEventListener('pointerleave', clearAction);
    deckBtnAction.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        simulator.triggerControl('action');
      }
    });
  }

  if (deckBtnSecondary) {
    const handleSecondary = () => {
      const { game } = simulator.getState();
      if (game === 'tetris') {
        simulator.triggerControl('drop');
      } else {
        audio.playSwitch();
        simulator.setGame('tetris');
      }
    };
    deckBtnSecondary.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      deckBtnSecondary.classList.add('is-active');
      handleSecondary();
    });
    const clearSec = () => deckBtnSecondary.classList.remove('is-active');
    deckBtnSecondary.addEventListener('pointerup', clearSec);
    deckBtnSecondary.addEventListener('pointercancel', clearSec);
    deckBtnSecondary.addEventListener('pointerleave', clearSec);
    deckBtnSecondary.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSecondary();
      }
    });
  }

  // Interactive Draggable & Clickable Physical Joystick
  if (joystickMount) {
    let dragging = false;
    let activeDir = null;
    let repeatTimer = null;

    const stopRepeat = () => {
      if (repeatTimer) {
        window.clearInterval(repeatTimer);
        repeatTimer = null;
      }
    };

    const resolveDir = (clientX, clientY) => {
      const rect = joystickMount.getBoundingClientRect();
      const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const clampX = Math.max(-1, Math.min(1, dx));
      const clampY = Math.max(-1, Math.min(1, dy));
      joystickMount.style.setProperty('--jx', clampX.toFixed(2));
      joystickMount.style.setProperty('--jy', clampY.toFixed(2));

      if (Math.hypot(dx, dy) < 0.22) return null;
      if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
      return dy > 0 ? 'down' : 'action';
    };

    const applyDirection = (dir) => {
      if (dir === activeDir) return;
      activeDir = dir;
      stopRepeat();
      if (!dir) {
        delete joystickMount.dataset.dir;
        return;
      }
      joystickMount.dataset.dir = dir === 'action' ? 'up' : dir;
      simulator.triggerControl(dir);
      if (dir === 'left' || dir === 'right' || dir === 'down') {
        repeatTimer = window.setInterval(() => simulator.triggerControl(dir), 135);
      }
    };

    joystickMount.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      try { joystickMount.setPointerCapture(e.pointerId); } catch {}
      applyDirection(resolveDir(e.clientX, e.clientY));
    });

    joystickMount.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      applyDirection(resolveDir(e.clientX, e.clientY));
    });

    const releaseStick = (e) => {
      if (!dragging) return;
      dragging = false;
      try { joystickMount.releasePointerCapture(e.pointerId); } catch {}
      stopRepeat();
      activeDir = null;
      joystickMount.style.setProperty('--jx', '0');
      joystickMount.style.setProperty('--jy', '0');
      delete joystickMount.dataset.dir;
    };

    joystickMount.addEventListener('pointerup', releaseStick);
    joystickMount.addEventListener('pointercancel', releaseStick);
  }

  // Stage 04 quick-launch buttons
  document.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.launchGame;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      simulator.insertCoin(target);
    });
  });

  // Easter Egg: Konami Code OR 5 taps on school badge within 3s -> Secret TURBO RGB
  let keyRing = [];
  window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    keyRing.push(e.code);
    if (keyRing.length > KONAMI_SEQ.length) keyRing.shift();
    if (keyRing.length === KONAMI_SEQ.length && KONAMI_SEQ.every((k, idx) => keyRing[idx] === k)) {
      keyRing = [];
      simulator.toggleTurboRgb();
    }
  });

  if (schoolBadge) {
    let badgeClicks = 0;
    let badgeTimer = null;
    schoolBadge.addEventListener('click', () => {
      badgeClicks++;
      if (badgeTimer) window.clearTimeout(badgeTimer);
      badgeTimer = window.setTimeout(() => { badgeClicks = 0; }, 3000);
      if (badgeClicks >= 5) {
        badgeClicks = 0;
        window.clearTimeout(badgeTimer);
        simulator.toggleTurboRgb();
      }
    });
  }

  renderRealPhotos();
  renderGameArt();
  initScrollFx({
    onHeroVisibilityChange: (visible) => simulator.setHeroVisible(visible)
  });
  initArcadeCursor({
    getContext: () => simulator.getState()
  });
  initBootPreloader(simulator);
});

function initBootPreloader(simulator) {
  const root = document.documentElement;
  const bootScreen = document.getElementById('boot-screen');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion || root.classList.contains('boot-skip') || !bootScreen) {
    root.classList.remove('is-booting');
    if (bootScreen) bootScreen.remove();
    return;
  }

  const statusEl = document.getElementById('boot-status');
  const segments = Array.from(bootScreen.querySelectorAll('.boot-bar__seg'));
  const totalSegs = segments.length;

  segments.forEach((seg, idx) => {
    window.setTimeout(() => {
      if (idx < totalSegs) seg.classList.add('is-on');
    }, Math.round((idx + 1) * (1500 / totalSegs)));
  });

  window.setTimeout(() => {
    if (statusEl) statusEl.textContent = 'LOADING 8\u00D732 LED...';
  }, 620);

  window.setTimeout(() => {
    if (statusEl) statusEl.textContent = 'READY!';
  }, 1300);

  window.setTimeout(() => {
    bootScreen.classList.add('is-exiting');
    root.classList.remove('is-booting');
    simulator.triggerBootSweep();
  }, 1750);

  window.setTimeout(() => {
    if (bootScreen.parentNode) bootScreen.remove();
  }, 2120);
}
