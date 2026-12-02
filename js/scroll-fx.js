/**
 * Scroll-driven HUD (ARCADE + STAGE 01..05), Sticky Hardware Schematic sync,
 * PCB Signal Pulse, Hero visibility callback, and desktop margin micro-parallax.
 */
export function initScrollFx({ onHeroVisibilityChange = () => {} } = {}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stages = [...document.querySelectorAll('[data-stage]')];
  const hudLinks = [...document.querySelectorAll('[data-stage-link]')];
  const hudMobileLabel = document.getElementById('hud-mobile-label');
  const hudRailLabel = document.getElementById('hud-rail-label');
  const hudPrevBtn = document.getElementById('hud-prev');
  const hudNextBtn = document.getElementById('hud-next');
  const heroEl = document.getElementById('hero');

  let activeStageIdx = 0;

  function applyActiveStage(idx) {
    if (idx < 0 || idx >= stages.length) return;
    activeStageIdx = idx;
    const el = stages[idx];
    const mobileLabel = el.dataset.stageLabel || 'ARCADE · 8×32';
    const railLabel = el.dataset.railLabel || 'ARCADE';
    const accent = el.dataset.accent || '#FF2E93';

    document.documentElement.style.setProperty('--stage-accent', accent);
    if (hudMobileLabel) hudMobileLabel.textContent = mobileLabel;
    if (hudRailLabel) hudRailLabel.textContent = railLabel;

    hudLinks.forEach((link) => {
      const match = link.dataset.stageLink === el.id;
      link.classList.toggle('is-active', match);
      if (match) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

    if (hudPrevBtn) hudPrevBtn.disabled = idx === 0;
    if (hudNextBtn) hudNextBtn.disabled = idx === stages.length - 1;
  }

  function updateStageOnScroll() {
    const marker = window.innerHeight * 0.36;
    let bestIdx = 0;
    stages.forEach((stage, i) => {
      const rect = stage.getBoundingClientRect();
      if (rect.top <= marker) bestIdx = i;
    });
    if (bestIdx !== activeStageIdx || !hudRailLabel?.dataset.init) {
      if (hudRailLabel) hudRailLabel.dataset.init = '1';
      applyActiveStage(bestIdx);
    }
  }

  if (hudPrevBtn) {
    hudPrevBtn.addEventListener('click', () => {
      const target = stages[Math.max(0, activeStageIdx - 1)];
      if (target) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  if (hudNextBtn) {
    hudNextBtn.addEventListener('click', () => {
      const target = stages[Math.min(stages.length - 1, activeStageIdx + 1)];
      if (target) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  // Hero visibility observer: scrolling past Hero automatically restores Attract Mode
  if (heroEl && 'IntersectionObserver' in window) {
    const heroObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        onHeroVisibilityChange(entry.isIntersecting);
      });
    }, { threshold: 0.12 });
    heroObs.observe(heroEl);
  }

  // =========================================================
  // STAGE 02: Sticky Hardware Schematic Sync
  // =========================================================
  const schematicSvg = document.getElementById('hardware-schematic');
  const schematicActiveName = document.getElementById('schematic-active-name');
  const componentItems = [...document.querySelectorAll('.component-item[data-module]')];
  const schematicTabs = [...document.querySelectorAll('[data-select-module]')];
  const schematicGroups = [...document.querySelectorAll('.schematic-module[data-target-module]')];

  const MODULE_META = {
    esp32: { label: 'ESP32', color: '#00F0FF' },
    joystick: { label: 'JOYSTICK', color: '#5CFF7A' },
    led: { label: 'LED 8×32', color: '#FFD23F' }
  };

  let manualModuleLockUntil = 0;

  function setActiveModule(modKey) {
    if (!MODULE_META[modKey] || !schematicSvg) return;
    schematicSvg.setAttribute('data-active-module', modKey);

    if (schematicActiveName) {
      schematicActiveName.textContent = MODULE_META[modKey].label;
      schematicActiveName.style.setProperty('--stage-tag-color', MODULE_META[modKey].color);
    }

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
    item.addEventListener('focus', () => {
      setActiveModule(item.dataset.module);
    });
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
    if (Date.now() < manualModuleLockUntil) return;
    if (!componentItems.length) return;
    const focusY = window.innerHeight * 0.44;
    let closest = componentItems[0];
    let minDist = Infinity;

    componentItems.forEach((item) => {
      const rect = item.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      const dist = Math.abs(center - focusY);
      if (dist < minDist) {
        minDist = dist;
        closest = item;
      }
    });

    if (closest) {
      setActiveModule(closest.dataset.module);
    }
  }

  // =========================================================
  // STAGE 03: PCB Scroll Signal Pulse
  // =========================================================
  const pcbFlow = document.getElementById('pcb-flow');
  const pcbActivePath = document.getElementById('pcb-active-path');
  const pcbPulseDot = document.getElementById('pcb-pulse-dot');
  const pcbSteps = [...document.querySelectorAll('[data-pcb-step]')];

  let pcbLength = 0;
  if (pcbActivePath && typeof pcbActivePath.getTotalLength === 'function') {
    pcbLength = pcbActivePath.getTotalLength();
    pcbActivePath.style.strokeDasharray = `${pcbLength}`;
  }

  function updatePcbOnScroll() {
    if (!pcbFlow || !pcbActivePath || !pcbLength) return;

    if (reducedMotion) {
      pcbActivePath.style.strokeDashoffset = '0';
      pcbSteps.forEach((s) => s.classList.add('is-energized'));
      return;
    }

    const rect = pcbFlow.getBoundingClientRect();
    const startY = window.innerHeight * 0.78;
    const endY = window.innerHeight * 0.25;
    const rawProgress = (startY - rect.top) / Math.max(1, rect.height + (startY - endY) * 0.35);
    const progress = Math.max(0.06, Math.min(1, rawProgress));

    pcbActivePath.style.strokeDashoffset = `${pcbLength * (1 - progress)}`;

    if (pcbPulseDot && typeof pcbActivePath.getPointAtLength === 'function') {
      const pt = pcbActivePath.getPointAtLength(pcbLength * progress);
      pcbPulseDot.setAttribute('cx', pt.x.toFixed(1));
      pcbPulseDot.setAttribute('cy', pt.y.toFixed(1));
    }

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
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      updateStageOnScroll();
      updateSchematicOnScroll();
      updatePcbOnScroll();
      updateParallax();
      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  applyActiveStage(0);
  setActiveModule('esp32');
  updateStageOnScroll();
  updatePcbOnScroll();
}
