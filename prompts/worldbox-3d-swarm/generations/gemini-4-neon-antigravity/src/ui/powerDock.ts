import { BRUSH_SIZES, POWER_CATEGORIES, POWER_MAP, POWERS } from '../config';
import { BrushShape, EngineController, PowerCategory, PowerDefinition, PowerId } from '../types';
import { blockCanvasPointer, escapeHtml } from './dom';
import { getPowerIcon, getUiIcon, UiIconId } from './icons';

const BRUSH_SIZE_LABELS = ['S', 'M', 'L', 'XL'] as const;

const BRUSH_SHAPES: { shape: BrushShape; label: string; icon: UiIconId }[] = [
  { shape: 'circle', label: 'Circle Brush', icon: 'brushCircle' },
  { shape: 'square', label: 'Square Brush', icon: 'brushSquare' },
  { shape: 'scatter', label: 'Scatter Brush', icon: 'brushScatter' },
];

const DOCK_SHORT_LABELS: Partial<Record<PowerId, string>> = {
  forest: 'Forest',
  lava: 'Lava',
  acid: 'Acid',
};

export class PowerDock {
  readonly el: HTMLElement;
  private controller: EngineController;
  private activeCategory: PowerCategory = 'world';

  private tabsRow!: HTMLElement;
  private powersRow!: HTMLElement;
  private brushSection!: HTMLElement;
  private tooltipEl!: HTMLElement;

  private tabButtons = new Map<PowerCategory, HTMLButtonElement>();
  private powerButtons = new Map<PowerId, HTMLButtonElement>();
  private sizeButtons = new Map<number, HTMLButtonElement>();
  private shapeButtons = new Map<BrushShape, HTMLButtonElement>();

  constructor(controller: EngineController) {
    this.controller = controller;
    const currentPower = POWER_MAP[controller.getActivePower()];
    if (currentPower) {
      this.activeCategory = currentPower.category;
    }

    this.el = document.createElement('section');
    this.el.className = 'wb-powerdock-wrap';
    blockCanvasPointer(this.el);

    this.buildDom();
    this.renderCategoryPowers(this.activeCategory);
    this.sync();
  }

  private buildDom(): void {
    // Floating tooltip anchored cleanly above the hovered power button
    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'wb-power-tooltip';
    this.tooltipEl.setAttribute('role', 'tooltip');

    const dock = document.createElement('div');
    dock.className = 'wb-powerdock wb-glass';

    // Category tabs strip
    this.tabsRow = document.createElement('div');
    this.tabsRow.className = 'wb-cat-tabs';

    for (const cat of POWER_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-cat-tab';
      btn.style.setProperty('--cat-color', cat.color);
      btn.innerHTML = `<span class="wb-cat-dot"></span><span>${escapeHtml(cat.label)}</span>`;
      btn.addEventListener('click', () => {
        if (this.activeCategory !== cat.id) {
          this.activeCategory = cat.id;
          this.renderCategoryPowers(cat.id);
          this.updateActiveCategoryTab();
          this.updateActivePowerHighlight();
        }
      });
      this.tabButtons.set(cat.id, btn);
      this.tabsRow.appendChild(btn);
    }

    // Main body: Powers row + Brush controls
    const body = document.createElement('div');
    body.className = 'wb-dock-body';

    this.powersRow = document.createElement('div');
    this.powersRow.className = 'wb-powers-row';

    const divider = document.createElement('div');
    divider.className = 'wb-dock-divider';

    this.brushSection = document.createElement('div');
    this.brushSection.className = 'wb-brush-section';

    // Brush size selector
    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'wb-brush-group';
    const sizeLabel = document.createElement('span');
    sizeLabel.className = 'wb-brush-label';
    sizeLabel.textContent = 'Brush';
    sizeLabel.title = 'Brush Size ([ / ])';

    const sizeBtnsWrap = document.createElement('div');
    sizeBtnsWrap.className = 'wb-brush-sizes';

    BRUSH_SIZES.forEach((size, idx) => {
      const label = BRUSH_SIZE_LABELS[idx] ?? String(size);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-brush-size-btn';
      btn.title = `Brush Size ${label} (${size}) — [ / ]`;
      const dotPx = 5 + idx * 3;
      btn.innerHTML = `<span class="wb-brush-dot" style="width:${dotPx}px;height:${dotPx}px"></span><span class="wb-brush-size-tag">${label}</span>`;
      btn.addEventListener('click', () => {
        this.controller.setBrushSize(size);
        this.syncBrushUI();
      });
      this.sizeButtons.set(size, btn);
      sizeBtnsWrap.appendChild(btn);
    });

    sizeGroup.append(sizeLabel, sizeBtnsWrap);

    // Brush shape selector
    const shapeGroup = document.createElement('div');
    shapeGroup.className = 'wb-brush-group';
    const shapeBtnsWrap = document.createElement('div');
    shapeBtnsWrap.className = 'wb-brush-shapes';

    for (const item of BRUSH_SHAPES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-brush-shape-btn';
      btn.title = item.label;
      btn.setAttribute('aria-label', item.label);
      btn.innerHTML = getUiIcon(item.icon);
      btn.addEventListener('click', () => {
        this.controller.setBrushShape(item.shape);
        this.syncBrushUI();
      });
      this.shapeButtons.set(item.shape, btn);
      shapeBtnsWrap.appendChild(btn);
    }

    shapeGroup.appendChild(shapeBtnsWrap);
    this.brushSection.append(sizeGroup, shapeGroup);

    body.append(this.powersRow, divider, this.brushSection);
    dock.append(this.tabsRow, body);
    this.el.append(this.tooltipEl, dock);

    this.updateActiveCategoryTab();
  }

  private renderCategoryPowers(category: PowerCategory): void {
    this.powersRow.innerHTML = '';
    this.powerButtons.clear();
    this.hideTooltip();

    const list = POWERS.filter((p) => p.category === category);
    for (const power of list) {
      const btn = this.createPowerButton(power);
      this.powerButtons.set(power.id, btn);
      this.powersRow.appendChild(btn);
    }
  }

  private createPowerButton(power: PowerDefinition): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wb-power-btn';
    btn.style.setProperty('--power-accent', power.accentColor);
    btn.dataset.powerId = power.id;

    const hotkeyHtml = power.hotkey
      ? `<span class="wb-power-hotkey">${escapeHtml(power.hotkey)}</span>`
      : '';

    const tileLabel = DOCK_SHORT_LABELS[power.id] ?? power.name;

    btn.innerHTML = `
      ${hotkeyHtml}
      <span class="wb-power-icon">${getPowerIcon(power.id)}</span>
      <span class="wb-power-name">${escapeHtml(tileLabel)}</span>
    `;

    btn.addEventListener('click', () => {
      this.controller.setActivePower(power.id);
      this.sync();
    });

    btn.addEventListener('pointerenter', () => this.showTooltip(power, btn));
    btn.addEventListener('pointerleave', () => this.hideTooltip());
    btn.addEventListener('focus', () => this.showTooltip(power, btn));
    btn.addEventListener('blur', () => this.hideTooltip());

    return btn;
  }

  private showTooltip(power: PowerDefinition, anchor: HTMLElement): void {
    const keyPill = power.hotkey
      ? `<span class="wb-tip-key">${escapeHtml(power.hotkey)}</span>`
      : '';
    this.tooltipEl.style.setProperty('--tip-accent', power.accentColor);
    this.tooltipEl.innerHTML = `
      <div class="wb-tip-head">
        <span class="wb-tip-title">${escapeHtml(power.name)}</span>
        ${keyPill}
      </div>
      <div class="wb-tip-desc">${escapeHtml(power.description)}</div>
    `;

    const wrapRect = this.el.getBoundingClientRect();
    const btnRect = anchor.getBoundingClientRect();
    const rawCenterX = btnRect.left - wrapRect.left + btnRect.width / 2;
    const pad = Math.min(120, wrapRect.width * 0.45);
    const clampedX = Math.max(pad, Math.min(wrapRect.width - pad, rawCenterX));
    this.tooltipEl.style.left = `${clampedX}px`;
    this.tooltipEl.classList.add('is-visible');
  }

  private hideTooltip(): void {
    this.tooltipEl.classList.remove('is-visible');
  }

  private updateActiveCategoryTab(): void {
    for (const [catId, btn] of this.tabButtons) {
      btn.classList.toggle('is-active', catId === this.activeCategory);
    }
  }

  private updateActivePowerHighlight(): void {
    const activeId = this.controller.getActivePower();
    for (const [id, btn] of this.powerButtons) {
      btn.classList.toggle('is-active', id === activeId);
    }
  }

  syncBrushUI(): void {
    const activePower = POWER_MAP[this.controller.getActivePower()];
    const usesBrush = activePower ? activePower.usesBrush : false;
    this.brushSection.classList.toggle('is-disabled', !usesBrush);

    const brush = this.controller.getBrush();
    for (const [size, btn] of this.sizeButtons) {
      btn.classList.toggle('is-active', brush.size === size);
    }
    for (const [shape, btn] of this.shapeButtons) {
      btn.classList.toggle('is-active', brush.shape === shape);
    }
  }

  sync(): void {
    const activeId = this.controller.getActivePower();
    const def = POWER_MAP[activeId];
    if (def && def.category !== this.activeCategory) {
      this.activeCategory = def.category;
      this.renderCategoryPowers(this.activeCategory);
      this.updateActiveCategoryTab();
    }
    this.updateActivePowerHighlight();
    this.syncBrushUI();
  }

  dispose(): void {
    this.el.remove();
  }
}
