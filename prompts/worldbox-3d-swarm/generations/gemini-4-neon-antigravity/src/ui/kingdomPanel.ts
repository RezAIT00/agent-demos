import { RACES } from '../config';
import { EngineController, Kingdom } from '../types';
import { blockCanvasPointer, escapeHtml, formatNumber } from './dom';
import { getRaceIcon, getUiIcon } from './icons';

export interface KingdomPanelCallbacks {
  onClose: () => void;
  onSelectChanged: () => void;
  onCustomizeKingdom: (kingdomId: number) => void;
}

export class KingdomPanel {
  readonly el: HTMLElement;
  private controller: EngineController;
  private callbacks: KingdomPanelCallbacks;

  private open = false;
  private countEl!: HTMLElement;
  private actionsRow!: HTMLElement;
  private epicWarBtn!: HTMLButtonElement;
  private peaceAllBtn!: HTMLButtonElement;
  private sparkWarBtn!: HTMLButtonElement;
  private listEl!: HTMLElement;

  private lastSignature = '';
  private lastRefreshMs = 0;

  constructor(controller: EngineController, callbacks: KingdomPanelCallbacks) {
    this.controller = controller;
    this.callbacks = callbacks;

    this.el = document.createElement('aside');
    this.el.className = 'wb-kingdom-drawer wb-glass';
    blockCanvasPointer(this.el);

    this.buildDom();
  }

  private buildDom(): void {
    const header = document.createElement('div');
    header.className = 'wb-panel-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'wb-panel-title';
    titleWrap.innerHTML = `<span class="wb-panel-icon wb-icon-gold">${getUiIcon('crown')}</span><span>Kingdoms</span>`;

    this.countEl = document.createElement('span');
    this.countEl.className = 'wb-pill-count';
    this.countEl.textContent = '0';
    titleWrap.appendChild(this.countEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wb-close-btn';
    closeBtn.title = 'Close Kingdoms Panel';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = getUiIcon('close');
    closeBtn.addEventListener('click', () => {
      this.setOpen(false);
      this.callbacks.onClose();
    });

    header.append(titleWrap, closeBtn);

    // Quick global diplomacy bar
    this.actionsRow = document.createElement('div');
    this.actionsRow.className = 'wb-kingdom-global-actions is-hidden';

    this.epicWarBtn = document.createElement('button');
    this.epicWarBtn.type = 'button';
    this.epicWarBtn.className = 'wb-mini-btn wb-mini-epic';
    this.epicWarBtn.title = 'Muster two rival banner-bearing armies & swoop into battle!';
    this.epicWarBtn.innerHTML = `<span class="wb-mini-icon">${getUiIcon('epicWar')}</span><span>Epic War</span>`;
    this.epicWarBtn.addEventListener('click', () => {
      this.controller.sparkEpicWar();
      this.refresh(true);
      this.callbacks.onSelectChanged();
    });

    this.peaceAllBtn = document.createElement('button');
    this.peaceAllBtn.type = 'button';
    this.peaceAllBtn.className = 'wb-mini-btn wb-mini-peace';
    this.peaceAllBtn.innerHTML = `<span class="wb-mini-icon">${getUiIcon('dove')}</span><span>World Peace</span>`;
    this.peaceAllBtn.addEventListener('click', () => this.triggerWorldPeace());

    this.sparkWarBtn = document.createElement('button');
    this.sparkWarBtn.type = 'button';
    this.sparkWarBtn.className = 'wb-mini-btn wb-mini-war';
    this.sparkWarBtn.innerHTML = `<span class="wb-mini-icon">${getUiIcon('swords')}</span><span>Spark War</span>`;
    this.sparkWarBtn.addEventListener('click', () => this.triggerRandomWar());

    this.actionsRow.append(this.epicWarBtn, this.peaceAllBtn, this.sparkWarBtn);

    this.listEl = document.createElement('div');
    this.listEl.className = 'wb-kingdom-list';

    this.el.append(header, this.actionsRow, this.listEl);
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.el.classList.toggle('is-open', open);
    if (open) {
      this.refresh(true);
    }
  }

  toggle(): boolean {
    this.setOpen(!this.open);
    return this.open;
  }

  private getAliveKingdoms(): Kingdom[] {
    const sim = this.controller.getSim();
    const list: Kingdom[] = [];
    for (const k of sim.kingdoms.values()) {
      if (k.alive) list.push(k);
    }
    list.sort((a, b) => {
      if (b.population !== a.population) return b.population - a.population;
      if (b.territoryTiles !== a.territoryTiles) return b.territoryTiles - a.territoryTiles;
      return a.id - b.id;
    });
    return list;
  }

  private countWarsForKingdom(kingdom: Kingdom, aliveIds: Set<number>): number {
    let wars = 0;
    for (const otherId of aliveIds) {
      if (otherId === kingdom.id) continue;
      if (kingdom.relations[otherId] === 'war') {
        wars++;
      }
    }
    return wars;
  }

  private triggerWorldPeace(): void {
    const alive = this.getAliveKingdoms();
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        if (a.relations[b.id] === 'war' || b.relations[a.id] === 'war') {
          this.controller.triggerPeace(a.id, b.id);
        }
      }
    }
    this.refresh(true);
    this.callbacks.onSelectChanged();
  }

  private triggerRandomWar(): void {
    const alive = this.getAliveKingdoms();
    if (alive.length < 2) return;

    const peacefulPairs: [Kingdom, Kingdom][] = [];
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        if (a.relations[b.id] !== 'war' && b.relations[a.id] !== 'war') {
          peacefulPairs.push([a, b]);
        }
      }
    }
    if (peacefulPairs.length === 0) return;

    const pick = peacefulPairs[Math.floor(Math.random() * peacefulPairs.length)];
    this.controller.triggerWar(pick[0].id, pick[1].id);
    this.refresh(true);
    this.callbacks.onSelectChanged();
  }

  private focusKingdom(kingdom: Kingdom): void {
    const sim = this.controller.getSim();
    const world = this.controller.getWorld();

    if (kingdom.capitalVillageId != null && kingdom.capitalVillageId > 0) {
      const cap = sim.villages.get(kingdom.capitalVillageId);
      if (cap && cap.alive) {
        this.controller.focusOn(cap.centerX, cap.centerZ, 38);
        return;
      }
    }
    for (const vId of kingdom.villageIds) {
      const v = sim.villages.get(vId);
      if (v && v.alive) {
        this.controller.focusOn(v.centerX, v.centerZ, 38);
        return;
      }
    }
    for (const u of sim.units.values()) {
      if (u.alive && u.kingdomId === kingdom.id) {
        this.controller.focusOn(u.x, u.z, 34);
        return;
      }
    }
    this.controller.focusOn(world.width * 0.5, world.height * 0.5, 50);
  }

  refresh(force = false): void {
    if (!this.open) return;

    const now = performance.now();
    if (!force && now - this.lastRefreshMs < 320) return;
    this.lastRefreshMs = now;

    const alive = this.getAliveKingdoms();
    const aliveIds = new Set(alive.map((k) => k.id));
    const sel = this.controller.getSelection();
    const selectedKingdomId = sel?.kind === 'kingdom' ? sel.id : -1;

    let anyWar = false;
    let anyPeacePair = false;
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const rel = alive[i].relations[alive[j].id];
        if (rel === 'war') anyWar = true;
        else anyPeacePair = true;
      }
    }

    const sig =
      `${selectedKingdomId}|${anyWar ? 1 : 0}|${anyPeacePair ? 1 : 0}|` +
      alive
        .map(
          (k) =>
            `${k.id}:${k.name}:${k.color}:${k.traits?.size ?? 0}:${k.population}:${k.armySize}:${k.territoryTiles}:${k.techLevel}:${this.countWarsForKingdom(k, aliveIds)}`,
        )
        .join(';');

    if (!force && sig === this.lastSignature) return;
    this.lastSignature = sig;

    this.countEl.textContent = String(alive.length);
    this.actionsRow.classList.toggle('is-hidden', alive.length < 2);
    this.epicWarBtn.disabled = alive.length < 2;
    this.peaceAllBtn.disabled = !anyWar;
    this.sparkWarBtn.disabled = !anyPeacePair;

    if (alive.length === 0) {
      this.listEl.innerHTML = `
        <div class="wb-empty-state">
          <p>No active kingdoms yet.</p>
          <span>Spawn Humans, Elves, Orcs, or Dwarves to watch realms rise!</span>
        </div>
      `;
      return;
    }

    const frag = document.createDocumentFragment();
    alive.forEach((k, idx) => {
      const wars = this.countWarsForKingdom(k, aliveIds);
      const raceLabel = RACES[k.race]?.label ?? k.race;
      const isDivine = k.traits?.has('god_ascended');
      const hasTraits = (k.traits?.size ?? 0) > 0;

      const item = document.createElement('div');
      item.className = 'wb-kingdom-item';
      if (k.id === selectedKingdomId) {
        item.classList.add('is-selected');
      }
      if (wars > 0) {
        item.classList.add('is-at-war');
      }

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'wb-kingdom-row';

      const rankClass = idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : '';

      row.innerHTML = `
        <span class="wb-k-rank ${rankClass}">#${idx + 1}</span>
        <span class="wb-k-swatch" style="background:${escapeHtml(k.color)}"></span>
        <span class="wb-k-race-icon" title="${escapeHtml(raceLabel)}">${getRaceIcon(k.race)}</span>
        <div class="wb-k-info">
          <div class="wb-k-name-line">
            <span class="wb-k-name">${isDivine ? '✨ ' : ''}${escapeHtml(k.name)}</span>
            ${
              wars > 0
                ? `<span class="wb-k-war-badge" title="At war with ${wars} realm${wars > 1 ? 's' : ''}">${getUiIcon('swords')}<span>${wars}</span></span>`
                : ''
            }
          </div>
          <div class="wb-k-metrics">
            <span title="Population">${getUiIcon('users')} ${formatNumber(k.population)}</span>
            <span title="Army Size">${getUiIcon('shield')} ${formatNumber(k.armySize)}</span>
            <span title="Territory Tiles">${getUiIcon('borders')} ${formatNumber(k.territoryTiles)}</span>
          </div>
        </div>
      `;

      row.addEventListener('click', () => {
        this.controller.setSelection({ kind: 'kingdom', id: k.id });
        this.focusKingdom(k);
        this.callbacks.onSelectChanged();
        this.refresh(true);
      });

      const customBtn = document.createElement('button');
      customBtn.type = 'button';
      customBtn.className = `wb-k-custom-btn ${hasTraits ? 'has-traits' : ''}`;
      customBtn.title = `Customize ${k.name} (Traits & Stats)`;
      customBtn.setAttribute('aria-label', `Customize ${k.name}`);
      customBtn.textContent = '✨';
      customBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controller.setSelection({ kind: 'kingdom', id: k.id });
        this.callbacks.onCustomizeKingdom(k.id);
      });

      item.append(row, customBtn);
      frag.appendChild(item);
    });

    this.listEl.innerHTML = '';
    this.listEl.appendChild(frag);
  }

  dispose(): void {
    this.el.remove();
  }
}
