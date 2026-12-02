import { WORLD_PRESETS } from '../config';
import { EngineController, WorldPreset, WorldSizeOption } from '../types';
import { blockCanvasPointer, escapeHtml } from './dom';
import { getPresetPreviewSvg, getUiIcon } from './icons';

const SIZE_OPTIONS: { size: WorldSizeOption; label: string; sub: string }[] = [
  { size: 64, label: '64×64', sub: 'Small' },
  { size: 96, label: '96×96', sub: 'Medium' },
  { size: 128, label: '128×128', sub: 'Large' },
];

function randomSeed(): number {
  return Math.floor(100000 + Math.random() * 900000);
}

export interface WorldModalCallbacks {
  onGenerated: () => void;
}

export class WorldModal {
  readonly el: HTMLElement;
  private controller: EngineController;
  private callbacks: WorldModalCallbacks;

  private openState = false;
  private selectedPreset: WorldPreset = 'continents';
  private selectedSize: WorldSizeOption = 96;
  private seed: number = randomSeed();
  private autoPopulate = true;

  private presetButtons = new Map<WorldPreset, HTMLButtonElement>();
  private sizeButtons = new Map<WorldSizeOption, HTMLButtonElement>();
  private seedInput!: HTMLInputElement;
  private autoPopInput!: HTMLInputElement;

  constructor(controller: EngineController, callbacks: WorldModalCallbacks) {
    this.controller = controller;
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'wb-modal-backdrop';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'New World Generator');
    blockCanvasPointer(this.el);

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        this.close();
      }
    });

    this.buildDom();
  }

  private buildDom(): void {
    const dialog = document.createElement('div');
    dialog.className = 'wb-modal wb-glass';

    // Header
    const header = document.createElement('div');
    header.className = 'wb-modal-header';
    header.innerHTML = `
      <div class="wb-modal-title-wrap">
        <span class="wb-modal-icon">${getUiIcon('globe')}</span>
        <div>
          <h2 class="wb-modal-title">New World Generator</h2>
          <p class="wb-modal-sub">Sculpt a brand-new 3D diorama world to rule</p>
        </div>
      </div>
    `;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wb-close-btn';
    closeBtn.title = 'Close (Esc)';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = getUiIcon('close');
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);

    // Body
    const body = document.createElement('div');
    body.className = 'wb-modal-body';

    // Presets
    const presetLabel = document.createElement('div');
    presetLabel.className = 'wb-field-label';
    presetLabel.textContent = 'World Layout';

    const presetGrid = document.createElement('div');
    presetGrid.className = 'wb-preset-grid';

    for (const p of WORLD_PRESETS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'wb-preset-card';
      card.innerHTML = `
        <div class="wb-preset-preview">${getPresetPreviewSvg(p.id)}</div>
        <div class="wb-preset-name">${escapeHtml(p.name)}</div>
        <div class="wb-preset-desc">${escapeHtml(p.description)}</div>
      `;
      card.addEventListener('click', () => {
        this.selectedPreset = p.id;
        this.syncSelections();
      });
      this.presetButtons.set(p.id, card);
      presetGrid.appendChild(card);
    }

    // Bottom configuration row: World Size + Seed + Auto-populate
    const configGrid = document.createElement('div');
    configGrid.className = 'wb-modal-config-grid';

    // Size selector
    const sizeCol = document.createElement('div');
    sizeCol.className = 'wb-modal-col';
    const sizeLabel = document.createElement('div');
    sizeLabel.className = 'wb-field-label';
    sizeLabel.textContent = 'World Size';

    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'wb-size-group';
    for (const opt of SIZE_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-size-btn';
      btn.innerHTML = `<strong>${opt.label}</strong><span>${opt.sub}</span>`;
      btn.addEventListener('click', () => {
        this.selectedSize = opt.size;
        this.syncSelections();
      });
      this.sizeButtons.set(opt.size, btn);
      sizeGroup.appendChild(btn);
    }
    sizeCol.append(sizeLabel, sizeGroup);

    // Seed input + dice
    const seedCol = document.createElement('div');
    seedCol.className = 'wb-modal-col';
    const seedLabel = document.createElement('label');
    seedLabel.className = 'wb-field-label';
    seedLabel.htmlFor = 'wb-world-seed-input';
    seedLabel.textContent = 'World Seed';

    const seedRow = document.createElement('div');
    seedRow.className = 'wb-seed-row';

    this.seedInput = document.createElement('input');
    this.seedInput.id = 'wb-world-seed-input';
    this.seedInput.type = 'number';
    this.seedInput.className = 'wb-seed-input';
    this.seedInput.value = String(this.seed);
    this.seedInput.addEventListener('input', () => {
      const parsed = parseInt(this.seedInput.value, 10);
      if (Number.isFinite(parsed)) {
        this.seed = Math.abs(parsed);
      }
    });
    this.seedInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submit();
      }
    });

    const diceBtn = document.createElement('button');
    diceBtn.type = 'button';
    diceBtn.className = 'wb-dice-btn';
    diceBtn.title = 'Randomize Seed';
    diceBtn.innerHTML = `${getUiIcon('dice')}<span>Random</span>`;
    diceBtn.addEventListener('click', () => {
      this.seed = randomSeed();
      this.seedInput.value = String(this.seed);
      diceBtn.classList.remove('is-rolling');
      void diceBtn.offsetWidth;
      diceBtn.classList.add('is-rolling');
    });

    seedRow.append(this.seedInput, diceBtn);
    seedCol.append(seedLabel, seedRow);

    configGrid.append(sizeCol, seedCol);

    // Auto-populate toggle
    const toggleRow = document.createElement('label');
    toggleRow.className = 'wb-toggle-row';

    this.autoPopInput = document.createElement('input');
    this.autoPopInput.type = 'checkbox';
    this.autoPopInput.className = 'wb-toggle-input';
    this.autoPopInput.checked = this.autoPopulate;
    this.autoPopInput.addEventListener('change', () => {
      this.autoPopulate = this.autoPopInput.checked;
    });

    const toggleTrack = document.createElement('span');
    toggleTrack.className = 'wb-toggle-track';

    const toggleCopy = document.createElement('div');
    toggleCopy.className = 'wb-toggle-copy';
    toggleCopy.innerHTML = `
      <strong>Auto-Populate 4 Civilizations</strong>
      <span>Seed starting Human, Elf, Orc &amp; Dwarf settlements plus wildlife</span>
    `;

    toggleRow.append(this.autoPopInput, toggleTrack, toggleCopy);

    body.append(presetLabel, presetGrid, configGrid, toggleRow);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'wb-modal-footer';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'wb-btn-secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => this.close());

    const generateBtn = document.createElement('button');
    generateBtn.type = 'button';
    generateBtn.className = 'wb-btn-primary';
    generateBtn.innerHTML = `${getUiIcon('sparkle')}<span>Generate World</span>`;
    generateBtn.addEventListener('click', () => this.submit());

    footer.append(cancelBtn, generateBtn);

    dialog.append(header, body, footer);
    this.el.appendChild(dialog);
    this.syncSelections();
  }

  private syncSelections(): void {
    for (const [id, btn] of this.presetButtons) {
      btn.classList.toggle('is-active', id === this.selectedPreset);
    }
    for (const [size, btn] of this.sizeButtons) {
      btn.classList.toggle('is-active', size === this.selectedSize);
    }
  }

  private submit(): void {
    const parsed = parseInt(this.seedInput.value, 10);
    const finalSeed = Number.isFinite(parsed) ? Math.abs(parsed) : randomSeed();
    this.seed = finalSeed;

    this.controller.generateWorld({
      preset: this.selectedPreset,
      size: this.selectedSize,
      seed: finalSeed,
      autoPopulate: this.autoPopulate,
    });
    this.close();
    this.callbacks.onGenerated();
  }

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    this.seed = randomSeed();
    this.seedInput.value = String(this.seed);
    this.openState = true;
    this.el.classList.add('is-open');
  }

  close(): void {
    this.openState = false;
    this.el.classList.remove('is-open');
  }

  dispose(): void {
    this.el.remove();
  }
}
