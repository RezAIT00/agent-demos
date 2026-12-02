import {
  KINGDOM_COLOR_SWATCHES,
  KINGDOM_PRESETS,
  KINGDOM_TRAITS,
  RACES,
} from '../config';
import {
  EngineController,
  Kingdom,
  KingdomModifiers,
  KingdomPresetDef,
  KingdomTraitId,
} from '../types';
import { blockCanvasPointer, escapeHtml, formatNumber } from './dom';
import { getRaceIcon, getUiIcon } from './icons';

interface SliderDef {
  key: keyof KingdomModifiers;
  label: string;
  min: number;
  max: number;
  step: number;
  color: string;
  decimals: number;
}

const MODIFIER_SLIDERS: SliderDef[] = [
  { key: 'intelligence', label: 'Intelligence', min: 0.25, max: 10.0, step: 0.25, color: '#38bdf8', decimals: 2 },
  { key: 'speed', label: 'Speed', min: 0.25, max: 5.0, step: 0.1, color: '#22d3ee', decimals: 1 },
  { key: 'strength', label: 'Strength', min: 0.25, max: 10.0, step: 0.25, color: '#f97316', decimals: 2 },
  { key: 'vitality', label: 'Vitality / HP', min: 0.25, max: 10.0, step: 0.25, color: '#4ade80', decimals: 2 },
  { key: 'size', label: '3D Stature / Size', min: 0.6, max: 2.5, step: 0.05, color: '#a855f7', decimals: 2 },
  { key: 'growth', label: 'Growth & Economy', min: 0.25, max: 8.0, step: 0.25, color: '#eab308', decimals: 2 },
  { key: 'aggression', label: 'Aggression', min: 0.0, max: 3.0, step: 0.1, color: '#ef4444', decimals: 1 },
];

const PRESET_ICONS: Record<string, string> = {
  god_society: '✨',
  titans: '🗿',
  speedsters: '⚡',
  scholars: '🧠',
  inferno_warlords: '🔥',
  reset: '↺',
};

function formatMult(val: number, maxDecimals: number): string {
  const fixed = val.toFixed(maxDecimals);
  // Trim trailing zero when 2 decimals ends in 0 (e.g. 5.00 -> 5.0, 2.25 -> 2.25)
  const clean = maxDecimals === 2 && fixed.endsWith('0') ? fixed.slice(0, -1) : fixed;
  return `${clean}×`;
}

export interface CivCustomizerCallbacks {
  onClose: () => void;
  onChanged: () => void;
}

export class CivCustomizer {
  readonly el: HTMLElement;
  private controller: EngineController;
  private callbacks: CivCustomizerCallbacks;

  private openState = false;
  private kingdomId: number | null = null;
  private lastRefreshMs = 0;
  private lastSwitcherSig = '';

  // Cached DOM references (never torn down during edits so typing & slider drags stay silky smooth)
  private raceIconEl!: HTMLElement;
  private nameInput!: HTMLInputElement;
  private metaLineEl!: HTMLElement;
  private switcherRow!: HTMLElement;
  private swatchButtons = new Map<string, HTMLButtonElement>();
  private presetButtons = new Map<string, HTMLButtonElement>();
  private traitButtons = new Map<KingdomTraitId, HTMLButtonElement>();
  private traitDescEl!: HTMLElement;
  private sliderInputs = new Map<keyof KingdomModifiers, HTMLInputElement>();
  private sliderValueEls = new Map<keyof KingdomModifiers, HTMLElement>();

  constructor(controller: EngineController, callbacks: CivCustomizerCallbacks) {
    this.controller = controller;
    this.callbacks = callbacks;

    this.el = document.createElement('aside');
    this.el.className = 'wb-customizer wb-glass';
    this.el.setAttribute('aria-label', 'Civilization Customizer');
    blockCanvasPointer(this.el);

    this.buildDom();
  }

  private buildDom(): void {
    // 1. Header: Race Icon + Live Editable Kingdom Name + Focus + Close
    const header = document.createElement('div');
    header.className = 'wb-cust-header';

    const titleRow = document.createElement('div');
    titleRow.className = 'wb-cust-title-row';

    this.raceIconEl = document.createElement('span');
    this.raceIconEl.className = 'wb-cust-race-icon';

    const nameCol = document.createElement('div');
    nameCol.className = 'wb-cust-name-col';

    this.nameInput = document.createElement('input');
    this.nameInput.type = 'text';
    this.nameInput.className = 'wb-cust-name-input';
    this.nameInput.maxLength = 34;
    this.nameInput.placeholder = 'Kingdom Name';
    this.nameInput.title = 'Click to rename civilization';
    this.nameInput.addEventListener('input', () => {
      if (this.kingdomId === null) return;
      const trimmed = this.nameInput.value.trim();
      if (trimmed.length > 0) {
        this.controller.customizeKingdomIdentity(this.kingdomId, trimmed, undefined);
        this.callbacks.onChanged();
      }
    });
    this.nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.nameInput.blur();
      }
    });

    this.metaLineEl = document.createElement('div');
    this.metaLineEl.className = 'wb-cust-meta-line';

    nameCol.append(this.nameInput, this.metaLineEl);

    const headBtns = document.createElement('div');
    headBtns.className = 'wb-insp-head-btns';

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'wb-close-btn';
    focusBtn.title = 'Focus Camera on Capital (Watch Live Changes!)';
    focusBtn.setAttribute('aria-label', 'Focus Civilization');
    focusBtn.innerHTML = getUiIcon('focus');
    focusBtn.addEventListener('click', () => this.focusCurrentKingdom());

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wb-close-btn';
    closeBtn.title = 'Close Customizer (Esc)';
    closeBtn.setAttribute('aria-label', 'Close Customizer');
    closeBtn.innerHTML = getUiIcon('close');
    closeBtn.addEventListener('click', () => this.close());

    headBtns.append(focusBtn, closeBtn);
    titleRow.append(this.raceIconEl, nameCol, headBtns);

    // Quick Kingdom Switcher Strip
    this.switcherRow = document.createElement('div');
    this.switcherRow.className = 'wb-cust-switcher';

    // 10 Color Swatches
    const swatchRow = document.createElement('div');
    swatchRow.className = 'wb-cust-swatches';
    for (const color of KINGDOM_COLOR_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-cust-swatch';
      btn.style.setProperty('--swatch-color', color);
      btn.title = `Banner Color ${color}`;
      btn.setAttribute('aria-label', `Set banner color ${color}`);
      btn.addEventListener('click', () => {
        if (this.kingdomId === null) return;
        this.controller.customizeKingdomIdentity(this.kingdomId, undefined, color);
        this.sync(true);
        this.callbacks.onChanged();
      });
      this.swatchButtons.set(color.toLowerCase(), btn);
      swatchRow.appendChild(btn);
    }

    header.append(titleRow, this.switcherRow, swatchRow);

    // Scrollable Body
    const body = document.createElement('div');
    body.className = 'wb-cust-body';

    // 2. One-Click Society Presets Grid
    const presetsSec = document.createElement('div');
    presetsSec.className = 'wb-cust-section';
    presetsSec.innerHTML = `<div class="wb-section-title">One-Click Society Presets</div>`;

    const presetGrid = document.createElement('div');
    presetGrid.className = 'wb-cust-presets';

    for (const preset of KINGDOM_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wb-preset-pill ${preset.id === 'god_society' ? 'is-divine' : ''} ${preset.id === 'reset' ? 'is-reset' : ''}`.trim();
      btn.style.setProperty('--preset-color', preset.color);
      btn.title = preset.description;
      const icon = PRESET_ICONS[preset.id] ?? '✦';
      btn.innerHTML = `<span class="wb-preset-pill-icon">${icon}</span><span class="wb-preset-pill-name">${escapeHtml(preset.name)}</span>`;
      btn.addEventListener('click', () => this.applyPreset(preset));
      this.presetButtons.set(preset.id, btn);
      presetGrid.appendChild(btn);
    }

    presetsSec.appendChild(presetGrid);

    // 3. 12 Civilization Trait Toggle Chips
    const traitsSec = document.createElement('div');
    traitsSec.className = 'wb-cust-section';
    const traitsHead = document.createElement('div');
    traitsHead.className = 'wb-cust-sec-head';
    traitsHead.innerHTML = `<div class="wb-section-title">Civilization Traits</div><span class="wb-cust-hint">Hover for effects</span>`;

    const traitGrid = document.createElement('div');
    traitGrid.className = 'wb-cust-traits';

    for (const trait of KINGDOM_TRAITS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-civ-trait-chip';
      btn.style.setProperty('--trait-color', trait.color);
      btn.title = `${trait.name}: ${trait.description}`;
      btn.innerHTML = `<span class="wb-civ-trait-ico">${trait.icon}</span><span class="wb-civ-trait-lbl">${escapeHtml(trait.shortName)}</span>`;
      btn.addEventListener('click', () => {
        if (this.kingdomId === null) return;
        this.controller.toggleKingdomTrait(this.kingdomId, trait.id);
        this.sync(true);
        this.callbacks.onChanged();
      });
      btn.addEventListener('pointerenter', () => {
        this.traitDescEl.innerHTML = `<strong style="color:${trait.color}">${trait.icon} ${escapeHtml(trait.name)}:</strong> ${escapeHtml(trait.description)}`;
        this.traitDescEl.classList.add('has-info');
      });
      btn.addEventListener('pointerleave', () => {
        this.traitDescEl.textContent = 'Toggle traits to grant god-like powers across every citizen.';
        this.traitDescEl.classList.remove('has-info');
      });
      this.traitButtons.set(trait.id, btn);
      traitGrid.appendChild(btn);
    }

    this.traitDescEl = document.createElement('div');
    this.traitDescEl.className = 'wb-cust-trait-desc';
    this.traitDescEl.textContent = 'Toggle traits to grant god-like powers across every citizen.';

    traitsSec.append(traitsHead, traitGrid, this.traitDescEl);

    // 4. 7 Real-Time Stat Sliders
    const slidersSec = document.createElement('div');
    slidersSec.className = 'wb-cust-section';
    slidersSec.innerHTML = `<div class="wb-section-title">Live Civilization Multipliers</div>`;

    const slidersList = document.createElement('div');
    slidersList.className = 'wb-cust-sliders';

    for (const s of MODIFIER_SLIDERS) {
      const row = document.createElement('div');
      row.className = 'wb-slider-row';
      row.style.setProperty('--slider-color', s.color);

      const labelRow = document.createElement('div');
      labelRow.className = 'wb-slider-head';

      const lbl = document.createElement('span');
      lbl.className = 'wb-slider-label';
      lbl.textContent = s.label;

      const valPill = document.createElement('span');
      valPill.className = 'wb-slider-val';
      valPill.textContent = '1.0×';

      labelRow.append(lbl, valPill);

      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'wb-slider-input';
      input.min = String(s.min);
      input.max = String(s.max);
      input.step = String(s.step);
      input.value = '1';

      input.addEventListener('input', () => {
        if (this.kingdomId === null) return;
        const num = parseFloat(input.value);
        if (!Number.isFinite(num)) return;
        this.updateSliderVisual(s, input, valPill, num);
        this.controller.updateKingdomModifiers(this.kingdomId, { [s.key]: num });
        this.callbacks.onChanged();
      });

      this.sliderInputs.set(s.key, input);
      this.sliderValueEls.set(s.key, valPill);

      row.append(labelRow, input);
      slidersList.appendChild(row);
    }

    slidersSec.appendChild(slidersList);

    // 5. Instant Divine Boosts Row
    const boostsSec = document.createElement('div');
    boostsSec.className = 'wb-cust-section';
    boostsSec.innerHTML = `<div class="wb-section-title">Instant Divine Boosts</div>`;

    const boostsGrid = document.createElement('div');
    boostsGrid.className = 'wb-cust-boosts';

    const boostDefs: {
      action: 'citizens' | 'tech' | 'heal' | 'champion';
      label: string;
      icon: string;
      cls: string;
      tip: string;
    }[] = [
      { action: 'citizens', label: '+10 Citizens', icon: '👥', cls: 'boost-citizens', tip: 'Spawn 10 empowered citizens at the capital' },
      { action: 'tech', label: 'Tech +5', icon: '🧠', cls: 'boost-tech', tip: 'Advance civilization Tech Level by +5 (up to Lv 50)' },
      { action: 'heal', label: 'Heal All', icon: '💚', cls: 'boost-heal', tip: 'Restore 100% HP & cure all citizens and buildings' },
      { action: 'champion', label: 'Spawn Champion', icon: '👑', cls: 'boost-champ', tip: 'Summon a towering Demigod Champion standard bearer!' },
    ];

    for (const b of boostDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wb-boost-btn ${b.cls}`;
      btn.title = b.tip;
      btn.innerHTML = `<span class="wb-boost-ico">${b.icon}</span><span>${b.label}</span>`;
      btn.addEventListener('click', () => {
        if (this.kingdomId === null) return;
        this.controller.boostKingdom(this.kingdomId, b.action);
        this.sync(true);
        this.callbacks.onChanged();
      });
      boostsGrid.appendChild(btn);
    }

    boostsSec.appendChild(boostsGrid);

    body.append(presetsSec, traitsSec, slidersSec, boostsSec);
    this.el.append(header, body);
  }

  private updateSliderVisual(
    def: SliderDef,
    input: HTMLInputElement,
    valEl: HTMLElement,
    value: number,
  ): void {
    const pct = Math.max(0, Math.min(100, ((value - def.min) / (def.max - def.min)) * 100));
    input.style.setProperty('--slider-pct', `${pct.toFixed(1)}%`);
    valEl.textContent = formatMult(value, def.decimals);
    valEl.classList.toggle('is-boosted', value > 1.05);
  }

  private applyPreset(preset: KingdomPresetDef): void {
    if (this.kingdomId === null) return;
    this.controller.applyKingdomPreset(this.kingdomId, preset.id);
    this.sync(true);
    this.callbacks.onChanged();
  }

  private focusCurrentKingdom(): void {
    if (this.kingdomId === null) return;
    const sim = this.controller.getSim();
    const kingdom = sim.kingdoms.get(this.kingdomId);
    if (!kingdom || !kingdom.alive) return;

    if (kingdom.capitalVillageId != null && kingdom.capitalVillageId > 0) {
      const cap = sim.villages.get(kingdom.capitalVillageId);
      if (cap && cap.alive) {
        this.controller.focusOn(cap.centerX, cap.centerZ, 16);
        return;
      }
    }
    for (const vId of kingdom.villageIds) {
      const v = sim.villages.get(vId);
      if (v && v.alive) {
        this.controller.focusOn(v.centerX, v.centerZ, 16);
        return;
      }
    }
    for (const u of sim.units.values()) {
      if (u.alive && u.kingdomId === kingdom.id) {
        this.controller.focusOn(u.x, u.z, 14);
        return;
      }
    }
  }

  isOpen(): boolean {
    return this.openState;
  }

  getKingdomId(): number | null {
    return this.kingdomId;
  }

  open(kingdomId: number): boolean {
    const k = this.controller.getSim().kingdoms.get(kingdomId);
    if (!k || !k.alive) return false;
    this.kingdomId = kingdomId;
    this.openState = true;
    this.el.classList.add('is-open');
    this.sync(true);
    return true;
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.kingdomId = null;
    this.el.classList.remove('is-open');
    this.callbacks.onClose();
  }

  private syncSwitcher(alive: Kingdom[], currentId: number): void {
    const sig = `${currentId}|` + alive.map((k) => `${k.id}:${k.name}:${k.color}`).join(';');
    if (sig === this.lastSwitcherSig) return;
    this.lastSwitcherSig = sig;

    if (alive.length <= 1) {
      this.switcherRow.classList.add('is-hidden');
      this.switcherRow.innerHTML = '';
      return;
    }

    this.switcherRow.classList.remove('is-hidden');
    const frag = document.createDocumentFragment();
    for (const k of alive) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `wb-cust-switch-pill ${k.id === currentId ? 'is-active' : ''}`;
      pill.title = `Customize ${k.name}`;
      pill.innerHTML = `<span class="wb-k-swatch" style="background:${escapeHtml(k.color)}"></span><span>${escapeHtml(k.name)}</span>`;
      pill.addEventListener('click', () => {
        this.kingdomId = k.id;
        this.controller.setSelection({ kind: 'kingdom', id: k.id });
        this.sync(true);
        this.callbacks.onChanged();
      });
      frag.appendChild(pill);
    }
    this.switcherRow.innerHTML = '';
    this.switcherRow.appendChild(frag);
  }

  sync(force = false): void {
    if (!this.openState || this.kingdomId === null) return;

    const now = performance.now();
    if (!force && now - this.lastRefreshMs < 180) return;
    this.lastRefreshMs = now;

    const sim = this.controller.getSim();
    const alive: Kingdom[] = [];
    for (const k of sim.kingdoms.values()) {
      if (k.alive) alive.push(k);
    }
    alive.sort((a, b) => b.population - a.population || a.id - b.id);

    let kingdom = sim.kingdoms.get(this.kingdomId);
    if (!kingdom || !kingdom.alive) {
      if (alive.length > 0) {
        kingdom = alive[0];
        this.kingdomId = kingdom.id;
      } else {
        this.close();
        return;
      }
    }

    this.syncSwitcher(alive, kingdom.id);

    // Header identity
    this.raceIconEl.innerHTML = getRaceIcon(kingdom.race);
    if (document.activeElement !== this.nameInput && this.nameInput.value !== kingdom.name) {
      this.nameInput.value = kingdom.name;
    }

    const raceLabel = RACES[kingdom.race]?.label ?? kingdom.race;
    const traitCount = kingdom.traits ? kingdom.traits.size : 0;
    this.metaLineEl.textContent = `${raceLabel} · Pop ${formatNumber(kingdom.population)} · Army ${formatNumber(kingdom.armySize)} · Tech Lv ${kingdom.techLevel}${traitCount > 0 ? ` · ${traitCount} Traits` : ''}`;

    // Swatches
    const curColor = kingdom.color.toLowerCase();
    for (const [col, btn] of this.swatchButtons) {
      btn.classList.toggle('is-active', col === curColor);
    }

    // Traits
    const traits = kingdom.traits ?? new Set<KingdomTraitId>();
    for (const [traitId, btn] of this.traitButtons) {
      btn.classList.toggle('is-active', traits.has(traitId));
    }

    // Presets active match check
    for (const preset of KINGDOM_PRESETS) {
      const btn = this.presetButtons.get(preset.id);
      if (!btn) continue;
      const matchesTraits =
        preset.id !== 'reset' &&
        preset.traits.length > 0 &&
        preset.traits.length === traits.size &&
        preset.traits.every((t) => traits.has(t));
      btn.classList.toggle('is-active', matchesTraits);
    }

    // Sliders
    const mods = kingdom.modifiers;
    if (mods) {
      for (const s of MODIFIER_SLIDERS) {
        const input = this.sliderInputs.get(s.key);
        const valEl = this.sliderValueEls.get(s.key);
        if (!input || !valEl) continue;
        const val = mods[s.key];
        if (document.activeElement !== input) {
          input.value = String(val);
        }
        this.updateSliderVisual(s, input, valEl, val);
      }
    }
  }

  dispose(): void {
    this.el.remove();
  }
}
