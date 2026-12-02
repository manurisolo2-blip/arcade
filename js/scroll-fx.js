/**
 * Scroll-driven mutually exclusive Stage HUD + level flash banner,
 * dynamic body[data-active-stage] atmosphere cross-fade, stage wipes,
 * redesigned STAGE 02 schematic micro-LEDs, and HTML/CSS STAGE 03 scroll rail.
 */
export function initScrollFx({ onHeroVisibilityChange = () => {} } = {}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stages = [...document.querySelectorAll('[data-stage]')];
  const hudLinks = [...document.querySelectorAll('[data-stage-link]')];
  const hudMobileLabel = document.getElementById('hud-mobile-label');
  const hudRailLabel = document.getElementById('hud-rail-label');
  const hudLevelFlash = document.getElementById('hud-level-flash');
  const hudMobileAction = document.getElementById('hud-mobile-action');
  const heroEl = document.getElementById('hero');
  const contentCurtain = document.getElementById('content-curtain');

  let activeStageIdx = -1;
  let lastHeroVisible = true;
  let flashTimer = null;

  function triggerLevelFlash(label) {
    if (!hudLevelFlash || !label || reducedMotion) return;
    if (flashTimer) window.clearTimeout(flashTimer);
    hudLevelFlash.textContent = label;
    hudLevelFlash.classList.add('is-flashing');
    flashTimer = window.setTimeout(() => {
      hudLevelFlash.classList.remove('is-flashing');
    }, 1200);
  }

  function applyActiveStage(idx, isInitial = false) {
    if (idx < 0 || idx >= stages.length) return;
    activeStageIdx = idx;
    const el = stages[idx];
    const mobileLabel = el.dataset.stageLabel || 'ARCADE · 8×32';
    const railLabel = el.dataset.railLabel || 'ARCADE';
    const flashLabel = el.dataset.flashLabel || '';
    const accent = el.dataset.accent || '#FF2E93';
    const stageKey = el.dataset.stage === '00' ? 'hero' : el.dataset.stage;

    document.documentElement.style.setProperty('--stage-accent', accent);
    document.body.dataset.activeStage = stageKey;

    if (hudMobileLabel) hudMobileLabel.textContent = mobileLabel;
    if (hudRailLabel) hudRailLabel.textContent = railLabel;

    if (hudMobileAction) {
      const isLast = idx >= stages.length - 1;
      hudMobileAction.textContent = isLast ? 'SUBIR ↑' : 'SIGUIENTE ↓';
      hudMobileAction.setAttribute(
        'aria-label',
        isLast ? 'Volver al inicio de la página' : 'Ir a la siguiente etapa'
      );
    }

    hudLinks.forEach((link) => {
      const match = link.dataset.stageLink === el.id;
      link.classList.toggle('is-active', match);
      if (match) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

    if (!isInitial && flashLabel) {
      triggerLevelFlash(flashLabel);
    }
  }

  function updateStageOnScroll() {
    const marker = window.innerHeight * 0.36;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const lastStage = stages[stages.length - 1];
    const lastRect = lastStage ? lastStage.getBoundingClientRect() : null;
    const atBottom = maxScroll > 0 && (
      window.scrollY >= maxScroll - 80 ||
      (lastRect && lastRect.bottom <= window.innerHeight + 16 && lastRect.top <= window.innerHeight * 0.6)
    );

    let bestIdx = 0;
    if (atBottom) {
      bestIdx = stages.length - 1;
    } else {
      stages.forEach((stage, i) => {
        const rect = stage.getBoundingClientRect();
        if (rect.top <= marker) bestIdx = i;
      });
    }

    if (bestIdx !== activeStageIdx) {
      const isInitial = activeStageIdx === -1;
      applyActiveStage(bestIdx, isInitial);
    }
  }

  if (hudMobileAction) {
    hudMobileAction.addEventListener('click', () => {
      const nextIdx = activeStageIdx >= stages.length - 1 ? 0 : activeStageIdx + 1;
      if (nextIdx === 0) {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }
      const target = stages[nextIdx];
      if (target) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  document.querySelectorAll('a[href="#hero"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  });

  function updateHeroStickyOffset() {
    if (!heroEl) return;
    const stickyTop = Math.min(0, window.innerHeight - heroEl.offsetHeight);
    heroEl.style.setProperty('--hero-sticky-top', `${stickyTop}px`);
  }

  function updateHeroCurtain() {
    if (!heroEl || !contentCurtain) return;
    const curtainRect = contentCurtain.getBoundingClientRect();
    const cover = reducedMotion
      ? 0
      : 1 - Math.max(0, Math.min(1, curtainRect.top / Math.max(1, window.innerHeight)));
    heroEl.style.setProperty('--hero-cover', cover.toFixed(3));

    const covered = curtainRect.top <= 2;
    heroEl.classList.toggle('is-covered', covered);
    contentCurtain.classList.toggle('is-settled', covered);

    const visible = curtainRect.top > window.innerHeight * 0.25;
    if (visible !== lastHeroVisible) {
      lastHeroVisible = visible;
      onHeroVisibilityChange(visible);
    }
  }

  // Stage Wipe & Arcade Title Entrance Observer
  const sectionBands = [...document.querySelectorAll('#content-curtain .stage-band')];
  if (reducedMotion || !('IntersectionObserver' in window)) {
    sectionBands.forEach((sec) => sec.classList.add('is-entered'));
  } else {
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-entered');
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    sectionBands.forEach((sec) => revealObs.observe(sec));
  }

  // =========================================================
  // STAGE 02: Populate 4x(8x8) micro-diodes & Sync Schematic
  // =========================================================
  function populateSchematicLeds() {
    const group = document.getElementById('schematic-led-dots');
    if (!group || group.childElementCount > 0) return;
    const ns = 'http://www.w3.org/2000/svg';

    // Mini arcade patterns across the 4 stacked 8x8 matrices
    const litMap = new Map([
      // Matrix 0: falling pink T-tetromino
      ['0,3,2', '#FF2E93'], ['0,3,3', '#FF2E93'], ['0,3,4', '#FF2E93'], ['0,4,3', '#FFF8D6'],
      // Matrix 1: cyan L-piece
      ['1,2,4', '#00F0FF'], ['1,3,4', '#00F0FF'], ['1,4,4', '#00F0FF'], ['1,4,5', '#FFF8D6'],
      // Matrix 2: green space invader silhouette
      ['2,2,2', '#5CFF7A'], ['2,2,5', '#5CFF7A'], ['2,3,2', '#5CFF7A'], ['2,3,3', '#5CFF7A'],
      ['2,3,4', '#5CFF7A'], ['2,3,5', '#5CFF7A'], ['2,4,1', '#5CFF7A'], ['2,4,6', '#5CFF7A'],
      // Matrix 3: golden stacked base
      ['3,6,1', '#FFD23F'], ['3,6,2', '#FFD23F'], ['3,6,5', '#FFD23F'], ['3,6,6', '#FFD23F'],
      ['3,7,1', '#FFD23F'], ['3,7,2', '#FFD23F'], ['3,7,3', '#FFF8D6'], ['3,7,4', '#FFD23F'],
      ['3,7,5', '#FFD23F'], ['3,7,6', '#FFD23F']
    ]);

    const matrixTops = [34, 118, 202, 286];
    matrixTops.forEach((mTop, mIdx) => {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const dot = document.createElementNS(ns, 'circle');
          dot.setAttribute('cx', (40.5 + c * 9.3).toFixed(1));
          dot.setAttribute('cy', (mTop + 5.5 + r * 9.3).toFixed(1));
          const litColor = litMap.get(`${mIdx},${r},${c}`);
          dot.setAttribute('r', litColor ? '2.8' : '2.1');
          dot.setAttribute('fill', litColor || '#261338');
          group.appendChild(dot);
        }
      }
    });
  }

  const schematicSvg = document.getElementById('hardware-schematic');
  const componentItems = [...document.querySelectorAll('.component-item[data-module]')];
  const schematicTabs = [...document.querySelectorAll('[data-select-module]')];
  const schematicGroups = [...document.querySelectorAll('.schematic-module[data-target-module]')];

  let manualModuleLockUntil = 0;

  function setActiveModule(modKey) {
    if (!schematicSvg) return;
    schematicSvg.setAttribute('data-active-module', modKey);

    componentItems.forEach((item) => {
      item.classList.toggle('is-active', item.dataset.module === modKey);
    });

    schematicTabs.forEach((tab) => {
      const active = tab.dataset.selectModule === modKey;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', String(active));
    });
  }

  componentItems.forEach((item) => {
    item.addEventListener('click', () => {
      manualModuleLockUntil = Date.now() + 1200;
      setActiveModule(item.dataset.module);
    });
    item.addEventListener('focus', () => setActiveModule(item.dataset.module));
  });

  schematicTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      manualModuleLockUntil = Date.now() + 1200;
      setActiveModule(tab.dataset.selectModule);
    });
  });

  schematicGroups.forEach((grp) => {
    grp.addEventListener('click', () => {
      manualModuleLockUntil = Date.now() + 1200;
      setActiveModule(grp.dataset.targetModule);
    });
  });

  function updateSchematicOnScroll() {
    if (Date.now() < manualModuleLockUntil || !componentItems.length) return;
    const focusY = window.innerHeight * 0.44;
    let closest = componentItems[0];
    let minDist = Infinity;

    componentItems.forEach((item) => {
      const rect = item.getBoundingClientRect();
      const dist = Math.abs(rect.top + rect.height / 2 - focusY);
      if (dist < minDist) {
        minDist = dist;
        closest = item;
      }
    });

    if (closest) setActiveModule(closest.dataset.module);
  }

  // =========================================================
  // STAGE 03: Pure HTML/CSS Scroll Rail Progress
  // =========================================================
  const pcbTimeline = document.getElementById('pcb-timeline');
  const pcbSteps = [...document.querySelectorAll('[data-pcb-step]')];

  function updatePcbOnScroll() {
    if (!pcbTimeline) return;
    if (reducedMotion) {
      pcbTimeline.style.setProperty('--pcb-progress', '1');
      pcbSteps.forEach((s) => s.classList.add('is-energized'));
      return;
    }

    const rect = pcbTimeline.getBoundingClientRect();
    const startY = window.innerHeight * 0.78;
    const rawProgress = (startY - rect.top) / Math.max(1, rect.height + window.innerHeight * 0.14);
    const progress = Math.max(0.08, Math.min(1, rawProgress));
    pcbTimeline.style.setProperty('--pcb-progress', progress.toFixed(3));

    pcbSteps.forEach((step, idx) => {
      const threshold = idx === 0 ? 0.05 : idx === 1 ? 0.42 : 0.76;
      step.classList.toggle('is-energized', progress >= threshold);
    });
  }

  // =========================================================
  // Desktop Outer-Margin Micro-Parallax
  // =========================================================
  const parallaxSprites = [...document.querySelectorAll('[data-parallax-speed]')];

  function updateParallax() {
    if (reducedMotion || window.innerWidth < 1280) return;
    const y = window.scrollY;
    parallaxSprites.forEach((sprite) => {
      const speed = parseFloat(sprite.dataset.parallaxSpeed || '0');
      sprite.style.transform = `translate3d(0, ${(y * speed).toFixed(1)}px, 0)`;
    });
  }

  let ticking = false;
  function onScroll() {
    updateHeroCurtain();
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      updateStageOnScroll();
      updateHeroCurtain();
      updateSchematicOnScroll();
      updatePcbOnScroll();
      updateParallax();
      ticking = false;
    });
  }

  function onResize() {
    updateHeroStickyOffset();
    onScroll();
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('load', onResize, { once: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(onResize).catch(() => {});
  }
  if (heroEl && 'ResizeObserver' in window) {
    new ResizeObserver(updateHeroStickyOffset).observe(heroEl);
  }

  populateSchematicLeds();
  setActiveModule('esp32');
  updateHeroStickyOffset();
  updateStageOnScroll();
  updateHeroCurtain();
  updatePcbOnScroll();
}
