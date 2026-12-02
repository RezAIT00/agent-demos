import { BRUSH_SIZES, POWERS } from '../config';
import { eventBus } from '../events';
import { EngineController, EngineStats, HistoryEvent, PowerId } from '../types';
import { CivCustomizer } from './civCustomizer';
import { blockCanvasPointer, isTextInputFocused } from './dom';
import { HistoryFeed } from './historyFeed';
import { getUiIcon } from './icons';
import { Inspector } from './inspector';
import { KingdomPanel } from './kingdomPanel';
import { PowerDock } from './powerDock';
import { TopBar } from './topBar';
import { WorldModal } from './worldModal';

const HOTKEY_TO_POWER = new Map<string, PowerId>();
for (const p of POWERS) {
  if (p.hotkey) {
    HOTKEY_TO_POWER.set(p.hotkey.toUpperCase(), p.id);
  }
}

export class HudManager {
  private root: HTMLElement;
  private controller: EngineController;

  private topBar: TopBar;
  private powerDock: PowerDock;
  private inspector: Inspector;
  private kingdomPanel: KingdomPanel;
  private civCustomizer: CivCustomizer;
  private historyFeed: HistoryFeed;
  private worldModal: WorldModal;
  private controlsPill: HTMLElement;
  private hudRestoreBtn: HTMLButtonElement;
  private hudHidden = false;

  private unsubscribers: (() => void)[] = [];
  private keydownHandler: (e: KeyboardEvent) => void;

  constructor(root: HTMLElement, controller: EngineController) {
    this.root = root;
    this.controller = controller;

    this.root.classList.add('wb-hud-root');

    this.topBar = new TopBar(controller, {
      onOpenWorldModal: () => this.openWorldModal(),
      onToggleKingdoms: () => {
        const isOpen = this.kingdomPanel.toggle();
        this.syncKingdomDrawerState(isOpen);
      },
      onToggleCustomizer: () => this.toggleCivCustomizer(),
      onBattleCam: () => this.triggerBattleCam(),
      onStreetView: () => this.triggerStreetView(),
      onEpicWar: () => this.triggerEpicWar(),
      onToggleHud: () => this.toggleHudHidden(),
    });

    this.kingdomPanel = new KingdomPanel(controller, {
      onClose: () => this.syncKingdomDrawerState(false),
      onSelectChanged: () => this.syncSelectionUI(),
      onCustomizeKingdom: (kingdomId) => this.openCivCustomizer(kingdomId),
    });

    this.inspector = new Inspector(controller, {
      onSelectionChanged: () => this.kingdomPanel.refresh(true),
      onCustomizeKingdom: (kingdomId) => this.openCivCustomizer(kingdomId),
    });

    this.civCustomizer = new CivCustomizer(controller, {
      onClose: () => this.syncCustomizerState(false),
      onChanged: () => {
        this.inspector.sync(true);
        this.kingdomPanel.refresh(true);
      },
    });

    this.historyFeed = new HistoryFeed(controller);
    this.powerDock = new PowerDock(controller);

    this.worldModal = new WorldModal(controller, {
      onGenerated: () => {
        this.closeCivCustomizer();
        this.historyFeed.syncFromSim();
        this.syncSelectionUI();
        this.kingdomPanel.refresh(true);
        this.topBar.syncControls();
      },
    });

    this.controlsPill = this.createControlsPill();
    this.hudRestoreBtn = this.createHudRestoreBtn();

    this.root.append(
      this.topBar.el,
      this.kingdomPanel.el,
      this.inspector.el,
      this.civCustomizer.el,
      this.historyFeed.el,
      this.controlsPill,
      this.powerDock.el,
      this.worldModal.el,
      this.hudRestoreBtn,
    );

    // Subscribe to eventBus so HUD reacts immediately to sim/engine events
    this.unsubscribers.push(
      eventBus.on('history', (ev) => this.pushHistory(ev)),
      eventBus.on('selectionChanged', () => this.syncSelectionUI()),
      eventBus.on('powerChanged', () => this.syncPowerUI()),
      eventBus.on('worldRegenerated', () => {
        this.closeCivCustomizer();
        this.topBar.setStreetViewActive(false);
        this.historyFeed.syncFromSim();
        this.syncSelectionUI();
        this.kingdomPanel.refresh(true);
      }),
    );

    this.keydownHandler = (e: KeyboardEvent) => this.handleKeydown(e);
    window.addEventListener('keydown', this.keydownHandler);

    this.syncPowerUI();
    this.syncSelectionUI();
  }

  private syncKingdomDrawerState(open: boolean): void {
    this.topBar.setKingdomDrawerOpen(open);
    this.root.classList.toggle('is-kingdoms-open', open);
  }

  private syncCustomizerState(open: boolean): void {
    this.topBar.setCustomizerOpen(open);
    this.root.classList.toggle('is-customizer-open', open);
  }

  private resolveTargetKingdomId(explicitId?: number): number | null {
    const sim = this.controller.getSim();
    if (explicitId !== undefined) {
      const k = sim.kingdoms.get(explicitId);
      if (k && k.alive) return k.id;
    }

    const sel = this.controller.getSelection();
    if (sel) {
      if (sel.kind === 'kingdom') {
        const k = sim.kingdoms.get(sel.id);
        if (k && k.alive) return k.id;
      } else if (sel.kind === 'village') {
        const v = sim.villages.get(sel.id);
        if (v && v.alive && v.kingdomId > 0) {
          const k = sim.kingdoms.get(v.kingdomId);
          if (k && k.alive) return k.id;
        }
      } else if (sel.kind === 'unit') {
        const u = sim.units.get(sel.id);
        if (u && u.kingdomId > 0) {
          const k = sim.kingdoms.get(u.kingdomId);
          if (k && k.alive) return k.id;
        }
      }
    }

    // Fallback to most populous alive kingdom
    let bestId: number | null = null;
    let bestPop = -1;
    for (const k of sim.kingdoms.values()) {
      if (k.alive && k.population > bestPop) {
        bestPop = k.population;
        bestId = k.id;
      }
    }
    return bestId;
  }

  openCivCustomizer(kingdomId?: number): void {
    const targetId = this.resolveTargetKingdomId(kingdomId);
    if (targetId === null) {
      const isOpen = this.kingdomPanel.toggle();
      this.syncKingdomDrawerState(isOpen);
      return;
    }
    if (this.civCustomizer.open(targetId)) {
      this.syncCustomizerState(true);
    }
  }

  closeCivCustomizer(): void {
    if (this.civCustomizer.isOpen()) {
      this.civCustomizer.close();
    } else {
      this.syncCustomizerState(false);
    }
  }

  private toggleCivCustomizer(): void {
    if (this.civCustomizer.isOpen()) {
      this.closeCivCustomizer();
    } else {
      this.openCivCustomizer();
    }
  }

  private triggerBattleCam(): void {
    this.controller.focusBattle();
    this.topBar.setStreetViewActive(true);
  }

  private triggerStreetView(): void {
    this.controller.enterStreetView();
    this.topBar.setStreetViewActive(true);
  }

  private triggerEpicWar(): void {
    this.controller.sparkEpicWar();
    this.topBar.setStreetViewActive(true);
    this.syncSelectionUI();
  }

  toggleHudHidden(force?: boolean): void {
    this.hudHidden = force !== undefined ? force : !this.hudHidden;
    this.root.classList.toggle('is-hud-hidden', this.hudHidden);
  }

  private createHudRestoreBtn(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wb-hud-restore wb-glass';
    btn.title = 'Restore HUD (H)';
    btn.setAttribute('aria-label', 'Show HUD');
    btn.innerHTML = `${getUiIcon('hudShow')}<span>Show HUD</span><kbd>H</kbd>`;
    blockCanvasPointer(btn);
    btn.addEventListener('click', () => this.toggleHudHidden(false));
    return btn;
  }

  private createControlsPill(): HTMLElement {
    const pill = document.createElement('div');
    pill.className = 'wb-controls-pill wb-glass';
    blockCanvasPointer(pill);

    const text = document.createElement('span');
    text.className = 'wb-controls-text';
    text.innerHTML =
      '<b>Scroll</b>: Zoom to Street Level <span class="wb-dot-sep">·</span> <b>RMB</b>: Orbit <span class="wb-dot-sep">·</span> <b>B</b>: Battle Cam <span class="wb-dot-sep">·</span> <b>H</b>: Hide HUD';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wb-controls-close';
    closeBtn.title = 'Dismiss Controls Hint';
    closeBtn.setAttribute('aria-label', 'Dismiss Controls Hint');
    closeBtn.innerHTML = getUiIcon('close');
    closeBtn.addEventListener('click', () => {
      pill.classList.add('is-dismissed');
    });

    pill.append(text, closeBtn);
    return pill;
  }

  private handleKeydown(e: KeyboardEvent): void {
    // Escape always works cleanly across modal -> cinematic HUD -> selection -> inspect -> drawer
    if (e.key === 'Escape') {
      if (this.worldModal.isOpen()) {
        this.worldModal.close();
        return;
      }
      if (this.hudHidden) {
        this.toggleHudHidden(false);
        return;
      }
      if (this.civCustomizer.isOpen()) {
        this.closeCivCustomizer();
        return;
      }
      if (this.controller.getSelection() !== null) {
        if (this.controller.getFollowedUnitId() !== null) {
          this.controller.followUnit(null);
        }
        this.controller.setSelection(null);
        this.syncSelectionUI();
        return;
      }
      if (this.controller.getActivePower() !== 'inspect') {
        this.controller.setActivePower('inspect');
        this.syncPowerUI();
        return;
      }
      if (this.kingdomPanel.isOpen()) {
        this.kingdomPanel.setOpen(false);
        this.syncKingdomDrawerState(false);
      }
      return;
    }

    if (this.worldModal.isOpen() || isTextInputFocused()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const upperKey = e.key.toUpperCase();

    // H: Toggle Cinematic Hide HUD
    if (upperKey === 'H') {
      e.preventDefault();
      this.toggleHudHidden();
      return;
    }

    // B: Battle Cam (swoop to eye-level combat)
    if (upperKey === 'B') {
      e.preventDefault();
      this.triggerBattleCam();
      return;
    }

    // V: Street View (drop to ground level)
    if (upperKey === 'V') {
      e.preventDefault();
      this.triggerStreetView();
      return;
    }

    // C: Toggle Civilization Customizer
    if (upperKey === 'C') {
      e.preventDefault();
      this.toggleCivCustomizer();
      return;
    }

    // Space: Pause / Resume
    if (e.code === 'Space') {
      e.preventDefault();
      this.controller.togglePause();
      this.topBar.syncControls();
      return;
    }

    // [ / ]: Brush Size Down / Up
    if (e.key === '[' || e.key === ']') {
      const currentSize = this.controller.getBrush().size;
      const idx = BRUSH_SIZES.indexOf(currentSize as (typeof BRUSH_SIZES)[number]);
      const baseIdx = idx >= 0 ? idx : 1;
      const nextIdx =
        e.key === '['
          ? Math.max(0, baseIdx - 1)
          : Math.min(BRUSH_SIZES.length - 1, baseIdx + 1);
      this.controller.setBrushSize(BRUSH_SIZES[nextIdx]);
      this.powerDock.syncBrushUI();
      return;
    }

    // Power hotkeys (1-9, 0, I, M)
    const matchedPower = HOTKEY_TO_POWER.get(upperKey);
    if (matchedPower) {
      e.preventDefault();
      this.controller.setActivePower(matchedPower);
      this.syncPowerUI();
    }
  }

  update(stats: EngineStats): void {
    this.topBar.update(stats);
    this.inspector.sync(false);
    this.kingdomPanel.refresh(false);
    this.civCustomizer.sync(false);
  }

  pushHistory(ev: HistoryEvent): void {
    this.historyFeed.push(ev);
  }

  syncPowerUI(): void {
    this.powerDock.sync();
  }

  syncSelectionUI(): void {
    this.inspector.sync(true);
    this.kingdomPanel.refresh(true);
    this.civCustomizer.sync(true);
  }

  openWorldModal(): void {
    this.worldModal.open();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.keydownHandler);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];

    this.topBar.dispose();
    this.powerDock.dispose();
    this.inspector.dispose();
    this.kingdomPanel.dispose();
    this.civCustomizer.dispose();
    this.historyFeed.dispose();
    this.worldModal.dispose();
    this.controlsPill.remove();
    this.hudRestoreBtn.remove();
    this.root.classList.remove('is-kingdoms-open', 'is-customizer-open', 'is-hud-hidden');
  }
}
