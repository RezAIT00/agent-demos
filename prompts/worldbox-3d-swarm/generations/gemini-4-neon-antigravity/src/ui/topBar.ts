import { SPEED_OPTIONS } from '../config';
import { EngineController, EngineStats, TimeOfDayMode, WorldAge } from '../types';
import { blockCanvasPointer, formatNumber } from './dom';
import { getUiIcon, UiIconId } from './icons';

const TIME_MODES: TimeOfDayMode[] = ['cycle', 'day', 'sunset', 'night'];

const TIME_MODE_LABELS: Record<TimeOfDayMode, string> = {
  cycle: 'Day/Night Cycle',
  day: 'Eternal Day',
  sunset: 'Golden Sunset',
  night: 'Starry Night',
};

const TIME_MODE_ICONS: Record<TimeOfDayMode, UiIconId> = {
  cycle: 'cycle',
  day: 'sun',
  sunset: 'sunset',
  night: 'moon',
};

function getAgeClass(age: WorldAge): string {
  switch (age) {
    case 'Age of Hope':
      return 'age-hope';
    case 'Age of Sun':
      return 'age-sun';
    case 'Age of Wonders':
      return 'age-wonders';
    case 'Age of Tears':
      return 'age-tears';
    case 'Age of Chaos':
      return 'age-chaos';
    case 'Age of Ice':
      return 'age-ice';
  }
}

export interface TopBarCallbacks {
  onOpenWorldModal: () => void;
  onToggleKingdoms: () => void;
  onToggleCustomizer: () => void;
  onBattleCam: () => void;
  onStreetView: () => void;
  onEpicWar: () => void;
  onToggleHud: () => void;
}

export class TopBar {
  readonly el: HTMLElement;
  private controller: EngineController;
  private callbacks: TopBarCallbacks;

  private worldNameEl!: HTMLElement;
  private yearAgeBadgeEl!: HTMLElement;
  private yearTextEl!: HTMLElement;
  private ageTextEl!: HTMLElement;
  private popValueEl!: HTMLElement;
  private kingdomsValueEl!: HTMLElement;
  private warsPillEl!: HTMLButtonElement;
  private warsValueEl!: HTMLElement;
  private fpsValueEl!: HTMLElement;

  private pauseBtn!: HTMLButtonElement;
  private speedButtons = new Map<number, HTMLButtonElement>();

  private epicWarBtn!: HTMLButtonElement;
  private battleCamBtn!: HTMLButtonElement;
  private streetViewBtn!: HTMLButtonElement;
  private kingdomsBtn!: HTMLButtonElement;
  private customizerBtn!: HTMLButtonElement;
  private bordersBtn!: HTMLButtonElement;
  private labelsBtn!: HTMLButtonElement;
  private timeBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;

  private lastWorldName = '';
  private lastYear = -1;
  private lastAge: WorldAge | '' = '';
  private lastPop = -1;
  private lastKingdoms = -1;
  private lastWars = -1;
  private lastFps = -1;
  private lastPaused: boolean | null = null;
  private lastSpeed = -1;
  private lastTimeMode: TimeOfDayMode | '' = '';
  private lastBorders: boolean | null = null;
  private lastLabels: boolean | null = null;
  private lastMuted: boolean | null = null;
  private kingdomDrawerOpen = false;
  private customizerOpen = false;
  private streetViewActive = false;

  constructor(controller: EngineController, callbacks: TopBarCallbacks) {
    this.controller = controller;
    this.callbacks = callbacks;

    this.el = document.createElement('header');
    this.el.className = 'wb-topbar wb-glass';
    blockCanvasPointer(this.el);

    this.buildDom();
    this.syncControls();
  }

  private buildDom(): void {
    // Left section: Emblem, World Name, Year/Age badge, Live Counters
    const left = document.createElement('div');
    left.className = 'wb-topbar-left';

    const brand = document.createElement('div');
    brand.className = 'wb-brand';
    brand.innerHTML = `<span class="wb-emblem">${getUiIcon('emblem')}</span>`;

    const titleWrap = document.createElement('div');
    titleWrap.className = 'wb-world-meta';

    this.worldNameEl = document.createElement('span');
    this.worldNameEl.className = 'wb-world-name';
    this.worldNameEl.textContent = 'WorldBox 3D';

    this.yearAgeBadgeEl = document.createElement('span');
    this.yearAgeBadgeEl.className = 'wb-age-badge age-hope';
    this.yearTextEl = document.createElement('span');
    this.yearTextEl.className = 'wb-year-num';
    this.yearTextEl.textContent = 'Year 1';
    const dot = document.createElement('span');
    dot.className = 'wb-dot-sep';
    dot.textContent = '·';
    this.ageTextEl = document.createElement('span');
    this.ageTextEl.className = 'wb-age-name';
    this.ageTextEl.textContent = 'Age of Hope';
    this.yearAgeBadgeEl.append(this.yearTextEl, dot, this.ageTextEl);

    titleWrap.append(this.worldNameEl, this.yearAgeBadgeEl);
    brand.appendChild(titleWrap);

    const counters = document.createElement('div');
    counters.className = 'wb-counters';

    const popPill = document.createElement('div');
    popPill.className = 'wb-stat-pill';
    popPill.title = 'Total Population';
    popPill.innerHTML = `<span class="wb-stat-icon wb-icon-blue">${getUiIcon('users')}</span>`;
    this.popValueEl = document.createElement('span');
    this.popValueEl.className = 'wb-stat-val';
    this.popValueEl.textContent = '0';
    popPill.appendChild(this.popValueEl);

    const kingdomsPill = document.createElement('button');
    kingdomsPill.type = 'button';
    kingdomsPill.className = 'wb-stat-pill wb-stat-pill-btn';
    kingdomsPill.title = 'Alive Kingdoms (Click to open panel)';
    kingdomsPill.innerHTML = `<span class="wb-stat-icon wb-icon-gold">${getUiIcon('crown')}</span>`;
    this.kingdomsValueEl = document.createElement('span');
    this.kingdomsValueEl.className = 'wb-stat-val';
    this.kingdomsValueEl.textContent = '0';
    kingdomsPill.appendChild(this.kingdomsValueEl);
    kingdomsPill.addEventListener('click', () => this.callbacks.onToggleKingdoms());

    this.warsPillEl = document.createElement('button');
    this.warsPillEl.type = 'button';
    this.warsPillEl.className = 'wb-stat-pill wb-stat-pill-btn wb-stat-war is-hidden';
    this.warsPillEl.title = 'Active Wars';
    this.warsPillEl.innerHTML = `<span class="wb-stat-icon wb-icon-red">${getUiIcon('swords')}</span>`;
    this.warsValueEl = document.createElement('span');
    this.warsValueEl.className = 'wb-stat-val';
    this.warsValueEl.textContent = '0';
    this.warsPillEl.appendChild(this.warsValueEl);
    this.warsPillEl.addEventListener('click', () => this.callbacks.onToggleKingdoms());

    const fpsPill = document.createElement('div');
    fpsPill.className = 'wb-fps-pill';
    fpsPill.title = 'Frames Per Second';
    this.fpsValueEl = document.createElement('span');
    this.fpsValueEl.textContent = '60 FPS';
    fpsPill.appendChild(this.fpsValueEl);

    counters.append(popPill, kingdomsPill, this.warsPillEl, fpsPill);
    left.append(brand, counters);

    // Center section: Time controls
    const center = document.createElement('div');
    center.className = 'wb-topbar-center';

    const timeCluster = document.createElement('div');
    timeCluster.className = 'wb-time-cluster';

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'wb-pause-btn';
    this.pauseBtn.title = 'Pause / Resume (Space)';
    this.pauseBtn.setAttribute('aria-label', 'Pause or Resume');
    this.pauseBtn.innerHTML = getUiIcon('pause');
    this.pauseBtn.addEventListener('click', () => {
      this.controller.togglePause();
      this.syncControls();
    });

    const speedGroup = document.createElement('div');
    speedGroup.className = 'wb-speed-group';

    for (const spd of SPEED_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-speed-btn';
      btn.textContent = `${spd}x`;
      btn.title = `Simulation Speed ${spd}x`;
      btn.addEventListener('click', () => {
        this.controller.setSpeed(spd);
        if (this.controller.isPaused()) {
          this.controller.setPaused(false);
        }
        this.syncControls();
      });
      this.speedButtons.set(spd, btn);
      speedGroup.appendChild(btn);
    }

    timeCluster.append(this.pauseBtn, speedGroup);
    center.appendChild(timeCluster);

    // Right section: Cinematic Battle Controls + Action icon buttons
    const right = document.createElement('div');
    right.className = 'wb-topbar-right';

    this.epicWarBtn = document.createElement('button');
    this.epicWarBtn.type = 'button';
    this.epicWarBtn.className = 'wb-epic-war-btn';
    this.epicWarBtn.dataset.tooltip = 'Epic War — Launch two armies into a 3D clash!';
    this.epicWarBtn.setAttribute('aria-label', 'Spark Epic War');
    this.epicWarBtn.innerHTML = `<span class="wb-btn-svg">${getUiIcon('epicWar')}</span><span class="wb-btn-label">Epic War</span>`;
    this.epicWarBtn.addEventListener('click', () => this.callbacks.onEpicWar());

    this.battleCamBtn = this.makeActionButton(
      'battleCam',
      'Battle Cam (B) — Swoop to eye-level combat',
      'wb-action-battle',
    );
    this.battleCamBtn.innerHTML = `${getUiIcon('battleCam')}<span class="wb-btn-kbd">B</span>`;
    this.battleCamBtn.addEventListener('click', () => this.callbacks.onBattleCam());

    this.streetViewBtn = this.makeActionButton(
      'streetView',
      'Street View (V) — Drop to ground level',
      'wb-action-street',
    );
    this.streetViewBtn.innerHTML = `${getUiIcon('streetView')}<span class="wb-btn-kbd">V</span>`;
    this.streetViewBtn.addEventListener('click', () => this.callbacks.onStreetView());

    const sepCamera = document.createElement('span');
    sepCamera.className = 'wb-topbar-sep';

    const newWorldBtn = this.makeActionButton('globe', 'New World Generator', 'wb-action-accent');
    newWorldBtn.addEventListener('click', () => this.callbacks.onOpenWorldModal());

    this.kingdomsBtn = this.makeActionButton('crown', 'Kingdoms & Diplomacy');
    this.kingdomsBtn.addEventListener('click', () => this.callbacks.onToggleKingdoms());

    this.customizerBtn = this.makeActionButton(
      'sparkle',
      'Customize Society (C) — Traits, Stats & God-Like Presets',
      'wb-action-customizer',
    );
    this.customizerBtn.innerHTML = `${getUiIcon('sparkle')}<span class="wb-btn-kbd">C</span>`;
    this.customizerBtn.addEventListener('click', () => this.callbacks.onToggleCustomizer());

    this.bordersBtn = this.makeActionButton('borders', 'Toggle Territory Borders');
    this.bordersBtn.addEventListener('click', () => {
      const s = this.controller.getRenderSettings();
      this.controller.updateRenderSettings({ showBorders: !s.showBorders });
      this.syncControls();
    });

    this.labelsBtn = this.makeActionButton('labels', 'Toggle Kingdom Labels');
    this.labelsBtn.addEventListener('click', () => {
      const s = this.controller.getRenderSettings();
      this.controller.updateRenderSettings({ showLabels: !s.showLabels });
      this.syncControls();
    });

    this.timeBtn = this.makeActionButton('cycle', 'Lighting: Day/Night Cycle');
    this.timeBtn.addEventListener('click', () => {
      const s = this.controller.getRenderSettings();
      const idx = TIME_MODES.indexOf(s.timeMode);
      const nextMode = TIME_MODES[(idx + 1) % TIME_MODES.length];
      this.controller.updateRenderSettings({ timeMode: nextMode });
      this.syncControls();
    });

    this.muteBtn = this.makeActionButton('volume', 'Mute / Unmute Audio');
    this.muteBtn.addEventListener('click', () => {
      this.controller.toggleMute();
      this.syncControls();
    });

    const resetCamBtn = this.makeActionButton('cameraReset', 'Reset Camera View');
    resetCamBtn.addEventListener('click', () => {
      this.setStreetViewActive(false);
      this.controller.resetCamera();
    });

    const hideHudBtn = this.makeActionButton('hudHide', 'Cinematic Hide HUD (H)');
    hideHudBtn.addEventListener('click', () => this.callbacks.onToggleHud());

    const sep = document.createElement('span');
    sep.className = 'wb-topbar-sep';

    right.append(
      this.epicWarBtn,
      this.battleCamBtn,
      this.streetViewBtn,
      sepCamera,
      newWorldBtn,
      this.kingdomsBtn,
      this.customizerBtn,
      sep,
      this.bordersBtn,
      this.labelsBtn,
      this.timeBtn,
      this.muteBtn,
      resetCamBtn,
      hideHudBtn,
    );

    this.el.append(left, center, right);
  }

  private makeActionButton(icon: UiIconId, tooltip: string, extraClass = ''): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `wb-icon-btn ${extraClass}`.trim();
    btn.dataset.tooltip = tooltip;
    btn.setAttribute('aria-label', tooltip);
    btn.innerHTML = getUiIcon(icon);
    return btn;
  }

  setKingdomDrawerOpen(open: boolean): void {
    this.kingdomDrawerOpen = open;
    this.kingdomsBtn.classList.toggle('is-active', open);
  }

  setCustomizerOpen(open: boolean): void {
    this.customizerOpen = open;
    this.customizerBtn.classList.toggle('is-active', open);
  }

  setStreetViewActive(active: boolean): void {
    this.streetViewActive = active;
    this.streetViewBtn.classList.toggle('is-active', active);
  }

  syncControls(): void {
    const paused = this.controller.isPaused();
    if (paused !== this.lastPaused) {
      this.lastPaused = paused;
      this.pauseBtn.innerHTML = getUiIcon(paused ? 'play' : 'pause');
      this.pauseBtn.classList.toggle('is-paused', paused);
      this.pauseBtn.title = paused ? 'Resume Simulation (Space)' : 'Pause Simulation (Space)';
    }

    const speed = this.controller.getSpeed();
    if (speed !== this.lastSpeed) {
      this.lastSpeed = speed;
      for (const [spd, btn] of this.speedButtons) {
        btn.classList.toggle('is-active', spd === speed);
      }
    }

    const settings = this.controller.getRenderSettings();
    if (settings.showBorders !== this.lastBorders) {
      this.lastBorders = settings.showBorders;
      this.bordersBtn.classList.toggle('is-active', settings.showBorders);
      this.bordersBtn.dataset.tooltip = settings.showBorders
        ? 'Territory Borders: On'
        : 'Territory Borders: Off';
    }

    if (settings.showLabels !== this.lastLabels) {
      this.lastLabels = settings.showLabels;
      this.labelsBtn.classList.toggle('is-active', settings.showLabels);
      this.labelsBtn.dataset.tooltip = settings.showLabels
        ? 'Kingdom Labels: On'
        : 'Kingdom Labels: Off';
    }

    if (settings.timeMode !== this.lastTimeMode) {
      this.lastTimeMode = settings.timeMode;
      this.timeBtn.innerHTML = getUiIcon(TIME_MODE_ICONS[settings.timeMode]);
      this.timeBtn.dataset.tooltip = `Lighting: ${TIME_MODE_LABELS[settings.timeMode]}`;
      this.timeBtn.classList.toggle('is-active', settings.timeMode !== 'cycle');
    }

    const muted = this.controller.isMuted();
    if (muted !== this.lastMuted) {
      this.lastMuted = muted;
      this.muteBtn.innerHTML = getUiIcon(muted ? 'mute' : 'volume');
      this.muteBtn.classList.toggle('is-muted', muted);
      this.muteBtn.dataset.tooltip = muted ? 'Audio Muted (Click to Unmute)' : 'Audio On (Click to Mute)';
    }

    this.kingdomsBtn.classList.toggle('is-active', this.kingdomDrawerOpen);
    this.customizerBtn.classList.toggle('is-active', this.customizerOpen);
    this.streetViewBtn.classList.toggle('is-active', this.streetViewActive);
  }

  update(stats: EngineStats): void {
    if (stats.worldName !== this.lastWorldName) {
      this.lastWorldName = stats.worldName;
      this.worldNameEl.textContent = stats.worldName || 'WorldBox 3D';
      this.worldNameEl.title = stats.worldName || 'WorldBox 3D';
    }

    const year = Math.max(1, Math.floor(stats.year));
    if (year !== this.lastYear) {
      this.lastYear = year;
      this.yearTextEl.textContent = `Year ${year}`;
    }

    if (stats.age !== this.lastAge) {
      this.lastAge = stats.age;
      this.ageTextEl.textContent = stats.age;
      this.yearAgeBadgeEl.className = `wb-age-badge ${getAgeClass(stats.age)}`;
    }

    if (stats.totalPopulation !== this.lastPop) {
      this.lastPop = stats.totalPopulation;
      this.popValueEl.textContent = formatNumber(stats.totalPopulation);
    }

    if (stats.totalKingdoms !== this.lastKingdoms) {
      this.lastKingdoms = stats.totalKingdoms;
      this.kingdomsValueEl.textContent = String(stats.totalKingdoms);
      this.epicWarBtn.disabled = stats.totalKingdoms < 2;
    }

    if (stats.activeWars !== this.lastWars) {
      this.lastWars = stats.activeWars;
      this.warsValueEl.textContent = String(stats.activeWars);
      this.warsPillEl.classList.toggle('is-hidden', stats.activeWars <= 0);
      this.battleCamBtn.classList.toggle('has-active-war', stats.activeWars > 0);
    }

    const fps = Math.round(stats.fps);
    if (fps !== this.lastFps) {
      this.lastFps = fps;
      this.fpsValueEl.textContent = `${fps} FPS`;
    }

    // Keep pause/speed/settings indicators synced even if mutated externally
    this.syncControls();
  }

  dispose(): void {
    this.el.remove();
  }
}
