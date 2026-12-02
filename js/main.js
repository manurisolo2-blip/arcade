import { ArcadeAudio } from './audio.js';
import { createArcadeSimulator } from './arcade-sim.js';
import { renderGameArt } from './game-art.js';
import { initScrollFx } from './scroll-fx.js';

function padScore(value) {
  return String(Math.max(0, Math.min(99999, Math.floor(value)))).padStart(4, '0');
}

document.addEventListener('DOMContentLoaded', () => {
  const audio = new ArcadeAudio();

  const canvas = document.getElementById('arcade-canvas');
  const cabinetHud = document.getElementById('cabinet-hud');
  const hudScore = document.getElementById('hud-score');
  const hudHiScore = document.getElementById('hud-hiscore');
  const hudGameName = document.getElementById('hud-game-name');
  const hudModeStatus = document.getElementById('hud-mode-status');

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
    onHudUpdate: ({ game, state, score, hiScore, countdown }) => {
      const isTetris = game === 'tetris';

      if (cabinetHud) cabinetHud.dataset.game = game;
      if (cabinetDeck) cabinetDeck.dataset.game = game;
      if (hudScore) hudScore.textContent = padScore(score);
      if (hudHiScore) hudHiScore.textContent = padScore(hiScore);
      if (hudGameName) hudGameName.textContent = isTetris ? 'TETRIS' : 'INVADERS';

      if (hudModeStatus) {
        if (state === 'playing' || state === 'banner') hudModeStatus.textContent = '1P';
        else if (state === 'countdown') hudModeStatus.textContent = `CONT? ${countdown}`;
        else hudModeStatus.textContent = 'DEMO';
      }

      if (btnTetris) btnTetris.setAttribute('aria-pressed', String(isTetris));
      if (btnInvaders) btnInvaders.setAttribute('aria-pressed', String(!isTetris));

      if (deckLabelAction) deckLabelAction.textContent = isTetris ? 'ROTAR' : 'FUEGO';
      if (deckLabelSecondary) {
        if (isTetris && (state === 'playing' || state === 'banner')) {
          deckLabelSecondary.textContent = 'CAER';
        } else {
          deckLabelSecondary.textContent = 'JUEGO';
        }
      }
    },
    onJoystickMove: (dx, dy) => {
      if (!joystickMount) return;
      joystickMount.style.setProperty('--jx', String(dx));
      joystickMount.style.setProperty('--jy', String(dy));
      if (dx < 0) joystickMount.dataset.dir = 'left';
      else if (dx > 0) joystickMount.dataset.dir = 'right';
      else if (dy > 0) joystickMount.dataset.dir = 'down';
      else if (dy < 0) joystickMount.dataset.dir = 'up';
      else delete joystickMount.dataset.dir;
    },
    onActionPress: () => {
      if (!deckBtnAction) return;
      deckBtnAction.classList.add('is-active');
      if (actionGlowTimer) window.clearTimeout(actionGlowTimer);
      actionGlowTimer = window.setTimeout(() => deckBtnAction.classList.remove('is-active'), 110);
    }
  });

  // Tactile Hardware Switches (Game & Sound)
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

  // Interactive Pulsing 25¢ Coin Slot
  if (coinSlotBtn) {
    coinSlotBtn.addEventListener('click', () => {
      coinSlotBtn.classList.remove('is-inserting');
      void coinSlotBtn.offsetWidth;
      coinSlotBtn.classList.add('is-inserting');
      window.setTimeout(() => coinSlotBtn.classList.remove('is-inserting'), 420);
      simulator.insertCoin();
    });
  }

  // Integrated Physical Round Cabinet Buttons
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
      const { game, state } = simulator.getState();
      if (game === 'tetris' && state === 'playing') {
        simulator.triggerControl('drop');
      } else {
        audio.playSwitch();
        simulator.setGame(game === 'tetris' ? 'invaders' : 'tetris');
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

  // Stage 04 quick-launch buttons scroll to Hero & drop coin on selected game
  document.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.launchGame;
      const hero = document.getElementById('hero');
      if (hero) hero.scrollIntoView({ behavior: 'smooth' });
      simulator.insertCoin(target);
    });
  });

  renderGameArt();
  initScrollFx({
    onHeroVisibilityChange: (visible) => simulator.setHeroVisible(visible)
  });
});
