import { EDITABLE_UNIT_TRAITS, KINGDOM_TRAIT_MAP, RACES } from '../config';
import {
  DiplomacyRelation,
  EngineController,
  Kingdom,
  SelectionTarget,
  Unit,
  Village,
} from '../types';
import {
  blockCanvasPointer,
  escapeHtml,
  formatNumber,
  formatRole,
  getCreatureBadgeColor,
  getCreatureLabel,
  TRAIT_META,
} from './dom';
import { getRaceIcon, getUiIcon } from './icons';

export interface InspectorCallbacks {
  onSelectionChanged: () => void;
  onCustomizeKingdom: (kingdomId: number) => void;
}

export class Inspector {
  readonly el: HTMLElement;
  private controller: EngineController;
  private callbacks: InspectorCallbacks;

  private activeKey = '';
  private activeSubSig = '';
  private lastRefreshMs = 0;
  private unitTraitEditorOpen = false;

  // Cached live-update DOM nodes to avoid rebuilding DOM and dropping clicks
  private liveNodes: Record<string, HTMLElement | null> = {};

  constructor(controller: EngineController, callbacks: InspectorCallbacks) {
    this.controller = controller;
    this.callbacks = callbacks;

    this.el = document.createElement('aside');
    this.el.className = 'wb-inspector wb-glass';
    blockCanvasPointer(this.el);
  }

  sync(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastRefreshMs < 200) return;
    this.lastRefreshMs = now;

    const sel = this.controller.getSelection();
    if (!sel) {
      this.hide();
      return;
    }

    const sim = this.controller.getSim();
    if (sel.kind === 'unit') {
      const unit = sim.units.get(sel.id);
      if (!unit) {
        this.clearDeadSelection(sel);
        return;
      }
      this.el.classList.add('is-open');
      this.renderOrPatchUnit(unit, force);
    } else if (sel.kind === 'village') {
      const village = sim.villages.get(sel.id);
      if (!village || !village.alive) {
        this.clearDeadSelection(sel);
        return;
      }
      this.el.classList.add('is-open');
      this.renderOrPatchVillage(village, force);
    } else if (sel.kind === 'kingdom') {
      const kingdom = sim.kingdoms.get(sel.id);
      if (!kingdom || !kingdom.alive) {
        this.clearDeadSelection(sel);
        return;
      }
      this.el.classList.add('is-open');
      this.renderOrPatchKingdom(kingdom, force);
    }
  }

  private clearDeadSelection(sel: NonNullable<SelectionTarget>): void {
    if (sel.kind === 'unit' && this.controller.getFollowedUnitId() === sel.id) {
      this.controller.followUnit(null);
    }
    this.controller.setSelection(null);
    this.hide();
  }

  private hide(): void {
    if (this.activeKey !== '') {
      this.activeKey = '';
      this.activeSubSig = '';
      this.liveNodes = {};
      this.el.classList.remove('is-open');
      this.el.innerHTML = '';
    }
  }

  private close(): void {
    if (this.controller.getFollowedUnitId() !== null) {
      this.controller.followUnit(null);
    }
    this.controller.setSelection(null);
    this.hide();
    this.callbacks.onSelectionChanged();
  }

  private selectTarget(target: SelectionTarget): void {
    if (this.controller.getFollowedUnitId() !== null && target?.kind !== 'unit') {
      this.controller.followUnit(null);
    }
    this.controller.setSelection(target);
    this.sync(true);
    this.callbacks.onSelectionChanged();
  }

  // ==================== UNIT VIEW ====================
  private renderOrPatchUnit(unit: Unit, force: boolean): void {
    const sim = this.controller.getSim();
    const key = `unit:${unit.id}`;
    const traitsSig = Array.from(unit.traits).sort().join(',');
    const isFollowing = this.controller.getFollowedUnitId() === unit.id;
    const subSig = `${unit.alive ? 1 : 0}|${unit.role}|${unit.isStandardBearer ? 1 : 0}|${unit.kingdomId}|${unit.villageId}|${traitsSig}|${isFollowing ? 1 : 0}|${this.unitTraitEditorOpen ? 1 : 0}`;

    if (force || this.activeKey !== key || this.activeSubSig !== subSig) {
      this.activeKey = key;
      this.activeSubSig = subSig;
      this.buildUnitDom(unit, isFollowing);
    }
    this.patchUnitValues(unit);

    // Ensure followed unit stops if unit died
    if (!unit.alive && isFollowing) {
      this.controller.followUnit(null);
    }
    void sim;
  }

  private buildUnitDom(unit: Unit, isFollowing: boolean): void {
    const sim = this.controller.getSim();
    const badgeColor = getCreatureBadgeColor(unit.kind);
    const creatureLabel = getCreatureLabel(unit.kind);
    const kingdom = unit.kingdomId > 0 ? sim.kingdoms.get(unit.kingdomId) : undefined;
    const village = unit.villageId > 0 ? sim.villages.get(unit.villageId) : undefined;

    this.el.innerHTML = '';
    this.liveNodes = {};

    // Header
    const header = document.createElement('div');
    header.className = 'wb-insp-header';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'wb-insp-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'wb-insp-name-row';
    nameRow.innerHTML = `
      <span class="wb-insp-name">${escapeHtml(unit.name)}</span>
      ${!unit.alive ? '<span class="wb-badge wb-badge-dead">Fallen</span>' : ''}
    `;

    const metaRow = document.createElement('div');
    metaRow.className = 'wb-insp-badges';
    metaRow.innerHTML = `
      <span class="wb-badge" style="--badge-color:${badgeColor}">${escapeHtml(creatureLabel)}</span>
      <span class="wb-badge wb-badge-role">${escapeHtml(formatRole(unit.role))}</span>
      ${unit.isStandardBearer ? `<span class="wb-badge wb-badge-capital">${getUiIcon('flag')} Bannerman</span>` : ''}
      <span class="wb-badge wb-badge-state" data-live="state"></span>
    `;

    titleBlock.append(nameRow, metaRow);

    const closeBtn = this.makeCloseBtn();
    header.append(titleBlock, closeBtn);

    // HP & Level/XP bars
    const barsWrap = document.createElement('div');
    barsWrap.className = 'wb-insp-bars';
    barsWrap.innerHTML = `
      <div class="wb-bar-row">
        <div class="wb-bar-labels">
          <span class="wb-bar-label">${getUiIcon('heart')} HP</span>
          <span class="wb-bar-val" data-live="hpText"></span>
        </div>
        <div class="wb-bar-track">
          <div class="wb-bar-fill wb-hp-fill" data-live="hpFill"></div>
        </div>
      </div>
      <div class="wb-bar-row wb-bar-row-sm">
        <div class="wb-bar-labels">
          <span class="wb-bar-label" data-live="lvlText"></span>
          <span class="wb-bar-val" data-live="xpText"></span>
        </div>
        <div class="wb-bar-track wb-bar-track-sm">
          <div class="wb-bar-fill wb-xp-fill" data-live="xpFill"></div>
        </div>
      </div>
    `;

    // Core Stats grid
    const statsGrid = document.createElement('div');
    statsGrid.className = 'wb-stats-grid wb-stats-4';
    statsGrid.innerHTML = `
      <div class="wb-stat-box"><span class="wb-stat-k">ATK</span><strong data-live="atk"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">DEF</span><strong data-live="def"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Kills</span><strong data-live="kills"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Age</span><strong data-live="age"></strong></div>
    `;

    // Traits chips + expandable interactive trait editor
    const traitsSection = document.createElement('div');
    traitsSection.className = 'wb-insp-section';

    const traitsHead = document.createElement('div');
    traitsHead.className = 'wb-insp-sec-head';
    traitsHead.innerHTML = `<span class="wb-section-title">Traits</span>`;

    if (unit.alive) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = `wb-trait-edit-toggle ${this.unitTraitEditorOpen ? 'is-active' : ''}`;
      editBtn.textContent = this.unitTraitEditorOpen ? 'Done' : '✨ Edit Traits';
      editBtn.title = 'Grant or remove traits on this individual unit';
      editBtn.addEventListener('click', () => {
        this.unitTraitEditorOpen = !this.unitTraitEditorOpen;
        this.sync(true);
      });
      traitsHead.appendChild(editBtn);
    }

    traitsSection.appendChild(traitsHead);

    if (this.unitTraitEditorOpen && unit.alive) {
      const editorGrid = document.createElement('div');
      editorGrid.className = 'wb-unit-trait-editor';
      for (const t of EDITABLE_UNIT_TRAITS) {
        const has = unit.traits.has(t.id);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `wb-unit-trait-btn ${has ? 'is-active' : ''}`;
        chip.style.setProperty('--ut-color', t.color);
        chip.textContent = t.label;
        chip.title = has ? `Remove ${t.label}` : `Grant ${t.label}`;
        chip.addEventListener('click', () => {
          this.controller.toggleUnitTrait(unit.id, t.id);
          this.sync(true);
          this.callbacks.onSelectionChanged();
        });
        editorGrid.appendChild(chip);
      }
      traitsSection.appendChild(editorGrid);
    } else {
      const traitsWrap = document.createElement('div');
      traitsWrap.className = 'wb-traits-wrap';
      traitsWrap.innerHTML =
        unit.traits.size > 0
          ? Array.from(unit.traits)
              .map((t) => {
                const meta = TRAIT_META[t];
                return `<span class="wb-trait-chip" style="color:${meta.color};background:${meta.bg};border-color:${meta.color}44">${escapeHtml(meta.label)}</span>`;
              })
              .join('')
          : `<span class="wb-muted-note">No traits — click Edit Traits to empower</span>`;
      traitsSection.appendChild(traitsWrap);
    }

    // Links (Kingdom & Village)
    const linksWrap = document.createElement('div');
    linksWrap.className = 'wb-insp-links';
    if (kingdom && kingdom.alive) {
      const kBtn = document.createElement('button');
      kBtn.type = 'button';
      kBtn.className = 'wb-link-btn';
      kBtn.innerHTML = `
        <span class="wb-k-swatch" style="background:${escapeHtml(kingdom.color)}"></span>
        <span class="wb-link-label">Kingdom: <strong>${escapeHtml(kingdom.name)}</strong></span>
      `;
      kBtn.addEventListener('click', () => {
        this.selectTarget({ kind: 'kingdom', id: kingdom.id });
      });
      linksWrap.appendChild(kBtn);
    }
    if (village && village.alive) {
      const vBtn = document.createElement('button');
      vBtn.type = 'button';
      vBtn.className = 'wb-link-btn wb-link-subtle';
      vBtn.innerHTML = `
        <span class="wb-link-icon">${getUiIcon('castle')}</span>
        <span class="wb-link-label">Village: <strong>${escapeHtml(village.name)}</strong></span>
      `;
      vBtn.addEventListener('click', () => {
        this.selectTarget({ kind: 'village', id: village.id });
      });
      linksWrap.appendChild(vBtn);
    }

    // God Actions
    const actions = document.createElement('div');
    actions.className = 'wb-god-actions';

    const followBtn = document.createElement('button');
    followBtn.type = 'button';
    followBtn.className = `wb-god-btn ${isFollowing ? 'is-active' : ''}`;
    followBtn.disabled = !unit.alive;
    followBtn.title = isFollowing ? 'Stop Following Camera' : 'Follow Unit with Camera';
    followBtn.innerHTML = `${getUiIcon('follow')}<span>${isFollowing ? 'Following' : 'Follow'}</span>`;
    followBtn.addEventListener('click', () => {
      const next = this.controller.getFollowedUnitId() === unit.id ? null : unit.id;
      this.controller.followUnit(next);
      this.sync(true);
    });

    const blessBtn = document.createElement('button');
    blessBtn.type = 'button';
    blessBtn.className = 'wb-god-btn wb-god-bless';
    blessBtn.disabled = !unit.alive;
    blessBtn.title = 'Bless & Heal Unit';
    blessBtn.innerHTML = `${getUiIcon('sparkle')}<span>Bless</span>`;
    blessBtn.addEventListener('click', () => {
      this.controller.blessUnit(unit.id);
      this.sync(true);
    });

    const smiteBtn = document.createElement('button');
    smiteBtn.type = 'button';
    smiteBtn.className = 'wb-god-btn wb-god-smite';
    smiteBtn.disabled = !unit.alive;
    smiteBtn.title = 'Smite Unit with Lightning';
    smiteBtn.innerHTML = `${getUiIcon('bolt')}<span>Smite</span>`;
    smiteBtn.addEventListener('click', () => {
      this.controller.smiteUnit(unit.id);
      this.sync(true);
    });

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'wb-god-btn';
    focusBtn.title = 'Center Camera on Unit';
    focusBtn.innerHTML = `${getUiIcon('focus')}<span>Focus</span>`;
    focusBtn.addEventListener('click', () => {
      this.controller.focusOn(unit.x, unit.z, 10);
    });

    actions.append(followBtn, blessBtn, smiteBtn, focusBtn);

    this.el.append(header, barsWrap, statsGrid, traitsSection);
    if (linksWrap.childElementCount > 0) {
      this.el.appendChild(linksWrap);
    }
    this.el.appendChild(actions);

    this.cacheLiveNodes();
  }

  private patchUnitValues(unit: Unit): void {
    const hpPct = unit.maxHp > 0 ? Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100)) : 0;
    const hpText = this.liveNodes.hpText;
    if (hpText) hpText.textContent = `${Math.max(0, Math.ceil(unit.hp))} / ${Math.ceil(unit.maxHp)}`;

    const hpFill = this.liveNodes.hpFill;
    if (hpFill) {
      hpFill.style.width = `${hpPct}%`;
      hpFill.classList.toggle('is-mid', hpPct <= 55 && hpPct > 25);
      hpFill.classList.toggle('is-low', hpPct <= 25);
    }

    const xpNeeded = Math.max(10, unit.level * 25);
    const xpPct = Math.max(0, Math.min(100, (unit.xp / xpNeeded) * 100));
    if (this.liveNodes.lvlText) this.liveNodes.lvlText.textContent = `Level ${unit.level}`;
    if (this.liveNodes.xpText) this.liveNodes.xpText.textContent = `${Math.floor(unit.xp)} XP`;
    if (this.liveNodes.xpFill) this.liveNodes.xpFill.style.width = `${xpPct}%`;

    if (this.liveNodes.atk) this.liveNodes.atk.textContent = String(Math.round(unit.attack));
    if (this.liveNodes.def) this.liveNodes.def.textContent = String(Math.round(unit.defense));
    if (this.liveNodes.kills) this.liveNodes.kills.textContent = String(unit.kills);
    if (this.liveNodes.age) this.liveNodes.age.textContent = `${Math.floor(unit.age)}y`;

    if (this.liveNodes.state) {
      const s = unit.state.charAt(0).toUpperCase() + unit.state.slice(1);
      this.liveNodes.state.textContent = s;
    }
  }

  // ==================== VILLAGE VIEW ====================
  private renderOrPatchVillage(village: Village, force: boolean): void {
    const key = `village:${village.id}`;
    const subSig = `${village.isCapital ? 1 : 0}|${village.kingdomId}|${village.leaderId ?? -1}`;

    if (force || this.activeKey !== key || this.activeSubSig !== subSig) {
      this.activeKey = key;
      this.activeSubSig = subSig;
      this.buildVillageDom(village);
    }
    this.patchVillageValues(village);
  }

  private buildVillageDom(village: Village): void {
    const sim = this.controller.getSim();
    const raceCfg = RACES[village.race];
    const badgeColor = getCreatureBadgeColor(village.race);
    const kingdom = village.kingdomId > 0 ? sim.kingdoms.get(village.kingdomId) : undefined;
    const leader =
      village.leaderId != null && village.leaderId > 0
        ? sim.units.get(village.leaderId)
        : undefined;

    this.el.innerHTML = '';
    this.liveNodes = {};

    const header = document.createElement('div');
    header.className = 'wb-insp-header';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'wb-insp-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'wb-insp-name-row';
    nameRow.innerHTML = `
      <span class="wb-insp-race-sm">${getRaceIcon(village.race)}</span>
      <span class="wb-insp-name">${escapeHtml(village.name)}</span>
    `;

    const badges = document.createElement('div');
    badges.className = 'wb-insp-badges';
    badges.innerHTML = `
      ${village.isCapital ? `<span class="wb-badge wb-badge-capital">${getUiIcon('crown')} Capital</span>` : '<span class="wb-badge wb-badge-role">Village</span>'}
      <span class="wb-badge" style="--badge-color:${badgeColor}">${escapeHtml(raceCfg?.label ?? village.race)}</span>
      <span class="wb-badge wb-badge-state">Est. Yr ${village.foundedYear}</span>
    `;

    titleBlock.append(nameRow, badges);
    header.append(titleBlock, this.makeCloseBtn());

    // Stats grid
    const statsGrid = document.createElement('div');
    statsGrid.className = 'wb-stats-grid wb-stats-4';
    statsGrid.innerHTML = `
      <div class="wb-stat-box"><span class="wb-stat-k">Pop</span><strong data-live="vPop"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Army</span><strong data-live="vSoldiers"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Builds</span><strong data-live="vBuildings"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Tiles</span><strong data-live="vTiles"></strong></div>
    `;

    // Resources bar
    const resSection = document.createElement('div');
    resSection.className = 'wb-insp-section';
    resSection.innerHTML = `
      <div class="wb-section-title">Stockpile</div>
      <div class="wb-resource-grid">
        <div class="wb-res-pill" title="Wood">${getUiIcon('wood')}<span data-live="vWood">0</span></div>
        <div class="wb-res-pill" title="Stone">${getUiIcon('stone')}<span data-live="vStone">0</span></div>
        <div class="wb-res-pill" title="Food">${getUiIcon('food')}<span data-live="vFood">0</span></div>
        <div class="wb-res-pill" title="Gold">${getUiIcon('gold')}<span data-live="vGold">0</span></div>
      </div>
    `;

    // Links
    const linksWrap = document.createElement('div');
    linksWrap.className = 'wb-insp-links';
    if (kingdom && kingdom.alive) {
      const kBtn = document.createElement('button');
      kBtn.type = 'button';
      kBtn.className = 'wb-link-btn';
      kBtn.innerHTML = `
        <span class="wb-k-swatch" style="background:${escapeHtml(kingdom.color)}"></span>
        <span class="wb-link-label">Kingdom: <strong>${escapeHtml(kingdom.name)}</strong></span>
      `;
      kBtn.addEventListener('click', () => {
        this.selectTarget({ kind: 'kingdom', id: kingdom.id });
      });
      linksWrap.appendChild(kBtn);
    }

    if (leader && leader.alive) {
      const lBtn = document.createElement('button');
      lBtn.type = 'button';
      lBtn.className = 'wb-link-btn wb-link-subtle';
      lBtn.innerHTML = `
        <span class="wb-link-icon wb-icon-gold">${getUiIcon('crown')}</span>
        <span class="wb-link-label">Leader: <strong>${escapeHtml(leader.name)}</strong></span>
      `;
      lBtn.addEventListener('click', () => {
        this.selectTarget({ kind: 'unit', id: leader.id });
      });
      linksWrap.appendChild(lBtn);
    }

    const actions = document.createElement('div');
    actions.className = 'wb-god-actions wb-god-actions-1';
    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'wb-god-btn';
    focusBtn.innerHTML = `${getUiIcon('focus')}<span>Focus Village</span>`;
    focusBtn.addEventListener('click', () => {
      this.controller.focusOn(village.centerX, village.centerZ, 30);
    });
    actions.appendChild(focusBtn);

    this.el.append(header, statsGrid, resSection);
    if (linksWrap.childElementCount > 0) {
      this.el.appendChild(linksWrap);
    }
    this.el.appendChild(actions);

    this.cacheLiveNodes();
  }

  private patchVillageValues(village: Village): void {
    if (this.liveNodes.vPop) this.liveNodes.vPop.textContent = formatNumber(village.population);
    if (this.liveNodes.vSoldiers) this.liveNodes.vSoldiers.textContent = formatNumber(village.soldiers);
    if (this.liveNodes.vBuildings)
      this.liveNodes.vBuildings.textContent = String(village.buildingIds.length);
    if (this.liveNodes.vTiles) this.liveNodes.vTiles.textContent = formatNumber(village.tileCount);
    if (this.liveNodes.vWood) this.liveNodes.vWood.textContent = formatNumber(village.wood);
    if (this.liveNodes.vStone) this.liveNodes.vStone.textContent = formatNumber(village.stone);
    if (this.liveNodes.vFood) this.liveNodes.vFood.textContent = formatNumber(village.food);
    if (this.liveNodes.vGold) this.liveNodes.vGold.textContent = formatNumber(village.gold);
  }

  // ==================== KINGDOM VIEW ====================
  private renderOrPatchKingdom(kingdom: Kingdom, force: boolean): void {
    const sim = this.controller.getSim();
    const key = `kingdom:${kingdom.id}`;

    const others: Kingdom[] = [];
    for (const other of sim.kingdoms.values()) {
      if (other.alive && other.id !== kingdom.id) {
        others.push(other);
      }
    }
    others.sort((a, b) => b.population - a.population || a.id - b.id);

    const king =
      kingdom.kingId != null && kingdom.kingId > 0 ? sim.units.get(kingdom.kingId) : undefined;
    const kingAliveId = king && king.alive ? king.id : -1;

    const diploSig = others
      .map((o) => `${o.id}:${o.name}:${o.color}:${kingdom.relations[o.id] ?? 'peace'}`)
      .join(';');
    const kTraitsSig = kingdom.traits ? Array.from(kingdom.traits).sort().join(',') : '';
    const subSig = `${kingAliveId}|${kingdom.name}|${kingdom.color}|${kTraitsSig}|${diploSig}`;

    if (force || this.activeKey !== key || this.activeSubSig !== subSig) {
      this.activeKey = key;
      this.activeSubSig = subSig;
      this.buildKingdomDom(kingdom, king && king.alive ? king : null, others);
    }
    this.patchKingdomValues(kingdom);
  }

  private buildKingdomDom(kingdom: Kingdom, king: Unit | null, others: Kingdom[]): void {
    const raceCfg = RACES[kingdom.race];
    const badgeColor = getCreatureBadgeColor(kingdom.race);

    this.el.innerHTML = '';
    this.liveNodes = {};

    // Header
    const header = document.createElement('div');
    header.className = 'wb-insp-header';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'wb-insp-title-block';

    const nameRow = document.createElement('div');
    nameRow.className = 'wb-insp-name-row';
    nameRow.innerHTML = `
      <span class="wb-kingdom-banner" style="background:${escapeHtml(kingdom.color)};border-color:${escapeHtml(kingdom.secondaryColor)}"></span>
      <span class="wb-insp-name">${escapeHtml(kingdom.name)}</span>
    `;

    const mottoEl = document.createElement('div');
    mottoEl.className = 'wb-kingdom-motto';
    mottoEl.textContent = kingdom.motto ? `"${kingdom.motto}"` : '';

    const badges = document.createElement('div');
    badges.className = 'wb-insp-badges';
    badges.innerHTML = `
      <span class="wb-badge" style="--badge-color:${badgeColor}">${escapeHtml(raceCfg?.label ?? kingdom.race)}</span>
      <span class="wb-badge wb-badge-state">Founded Yr ${kingdom.foundedYear}</span>
    `;

    titleBlock.append(nameRow);
    if (kingdom.motto) titleBlock.appendChild(mottoEl);
    titleBlock.appendChild(badges);

    const headerActions = document.createElement('div');
    headerActions.className = 'wb-insp-head-btns';

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'wb-close-btn';
    focusBtn.title = 'Focus Capital';
    focusBtn.innerHTML = getUiIcon('focus');
    focusBtn.addEventListener('click', () => this.focusKingdom(kingdom));

    headerActions.append(focusBtn, this.makeCloseBtn());
    header.append(titleBlock, headerActions);

    // King clickable card
    const kingWrap = document.createElement('div');
    kingWrap.className = 'wb-insp-links';
    if (king) {
      const kingBtn = document.createElement('button');
      kingBtn.type = 'button';
      kingBtn.className = 'wb-link-btn wb-king-link';
      kingBtn.innerHTML = `
        <span class="wb-link-icon wb-icon-gold">${getUiIcon('crown')}</span>
        <span class="wb-link-label">King <strong>${escapeHtml(king.name)}</strong></span>
        <span class="wb-king-lvl" data-live="kKingLvl">Lv ${king.level}</span>
      `;
      kingBtn.addEventListener('click', () => {
        this.selectTarget({ kind: 'unit', id: king.id });
      });
      kingWrap.appendChild(kingBtn);
    } else {
      const noKing = document.createElement('div');
      noKing.className = 'wb-muted-box';
      noKing.textContent = 'Throne currently vacant';
      kingWrap.appendChild(noKing);
    }

    // 6-cell stats grid
    const statsGrid = document.createElement('div');
    statsGrid.className = 'wb-stats-grid wb-stats-3';
    statsGrid.innerHTML = `
      <div class="wb-stat-box"><span class="wb-stat-k">Pop</span><strong data-live="kPop"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Army</span><strong data-live="kArmy"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Villages</span><strong data-live="kVillages"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Territory</span><strong data-live="kTerritory"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Tech</span><strong data-live="kTech"></strong></div>
      <div class="wb-stat-box"><span class="wb-stat-k">Kills</span><strong data-live="kKills"></strong></div>
    `;

    // Active Civilization Traits & Prominent Customize Society CTA
    const civTraitsSection = document.createElement('div');
    civTraitsSection.className = 'wb-insp-section';

    const activeCivTraits = kingdom.traits ? Array.from(kingdom.traits) : [];
    if (activeCivTraits.length > 0) {
      const kTraitsWrap = document.createElement('div');
      kTraitsWrap.className = 'wb-traits-wrap';
      kTraitsWrap.innerHTML = activeCivTraits
        .map((tid) => {
          const def = KINGDOM_TRAIT_MAP[tid];
          if (!def) return '';
          return `<span class="wb-trait-chip" title="${escapeHtml(def.description)}" style="color:${def.color};background:${def.color}22;border-color:${def.color}55">${def.icon} ${escapeHtml(def.shortName)}</span>`;
        })
        .join('');
      civTraitsSection.appendChild(kTraitsWrap);
    }

    const customizeBtn = document.createElement('button');
    customizeBtn.type = 'button';
    customizeBtn.className = 'wb-customize-cta';
    customizeBtn.title = 'Edit Civilization Traits, Stats, Presets, Name & Color';
    customizeBtn.innerHTML = `<span class="wb-customize-ico">✨</span><span>Customize Society</span>`;
    customizeBtn.addEventListener('click', () => {
      this.callbacks.onCustomizeKingdom(kingdom.id);
    });
    civTraitsSection.appendChild(customizeBtn);

    // Live Diplomacy section
    const diploSection = document.createElement('div');
    diploSection.className = 'wb-insp-section wb-diplo-section';

    const diploTitle = document.createElement('div');
    diploTitle.className = 'wb-section-title';
    diploTitle.textContent = 'Diplomacy';
    diploSection.appendChild(diploTitle);

    const diploList = document.createElement('div');
    diploList.className = 'wb-diplo-list';

    if (others.length === 0) {
      diploList.innerHTML = `<span class="wb-muted-note">Sole realm in this world</span>`;
    } else {
      for (const other of others) {
        const rel: DiplomacyRelation = kingdom.relations[other.id] ?? 'peace';
        const row = document.createElement('div');
        row.className = 'wb-diplo-row';

        const nameBtn = document.createElement('button');
        nameBtn.type = 'button';
        nameBtn.className = 'wb-diplo-target';
        nameBtn.title = `Inspect ${other.name}`;
        nameBtn.innerHTML = `
          <span class="wb-k-swatch" style="background:${escapeHtml(other.color)}"></span>
          <span class="wb-diplo-name">${escapeHtml(other.name)}</span>
        `;
        nameBtn.addEventListener('click', () => {
          this.selectTarget({ kind: 'kingdom', id: other.id });
        });

        const statusPill = document.createElement('span');
        statusPill.className = `wb-rel-pill rel-${rel}`;
        statusPill.textContent = rel === 'war' ? 'War' : rel === 'alliance' ? 'Alliance' : 'Peace';

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        if (rel === 'war') {
          actionBtn.className = 'wb-diplo-btn wb-diplo-peace';
          actionBtn.title = `Broker Peace with ${other.name}`;
          actionBtn.innerHTML = `${getUiIcon('dove')}<span>Peace</span>`;
          actionBtn.addEventListener('click', () => {
            this.controller.triggerPeace(kingdom.id, other.id);
            this.sync(true);
            this.callbacks.onSelectionChanged();
          });
        } else {
          actionBtn.className = 'wb-diplo-btn wb-diplo-war';
          actionBtn.title = `Declare War on ${other.name}`;
          actionBtn.innerHTML = `${getUiIcon('swords')}<span>War</span>`;
          actionBtn.addEventListener('click', () => {
            this.controller.triggerWar(kingdom.id, other.id);
            this.sync(true);
            this.callbacks.onSelectionChanged();
          });
        }

        row.append(nameBtn, statusPill, actionBtn);
        diploList.appendChild(row);
      }
    }

    diploSection.appendChild(diploList);
    this.el.append(header, kingWrap, statsGrid, civTraitsSection, diploSection);

    this.cacheLiveNodes();
  }

  private patchKingdomValues(kingdom: Kingdom): void {
    const sim = this.controller.getSim();
    if (this.liveNodes.kPop) this.liveNodes.kPop.textContent = formatNumber(kingdom.population);
    if (this.liveNodes.kArmy) this.liveNodes.kArmy.textContent = formatNumber(kingdom.armySize);
    if (this.liveNodes.kVillages)
      this.liveNodes.kVillages.textContent = String(kingdom.villageIds.length);
    if (this.liveNodes.kTerritory)
      this.liveNodes.kTerritory.textContent = formatNumber(kingdom.territoryTiles);
    if (this.liveNodes.kTech) this.liveNodes.kTech.textContent = `Lv ${kingdom.techLevel}`;
    if (this.liveNodes.kKills) this.liveNodes.kKills.textContent = formatNumber(kingdom.totalKills);

    if (this.liveNodes.kKingLvl && kingdom.kingId != null && kingdom.kingId > 0) {
      const king = sim.units.get(kingdom.kingId);
      if (king && king.alive) {
        this.liveNodes.kKingLvl.textContent = `Lv ${king.level}`;
      }
    }
  }

  private focusKingdom(kingdom: Kingdom): void {
    const sim = this.controller.getSim();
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
  }

  private makeCloseBtn(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wb-close-btn';
    btn.title = 'Close Inspector (Esc)';
    btn.setAttribute('aria-label', 'Close Inspector');
    btn.innerHTML = getUiIcon('close');
    btn.addEventListener('click', () => this.close());
    return btn;
  }

  private cacheLiveNodes(): void {
    this.liveNodes = {};
    const nodes = this.el.querySelectorAll<HTMLElement>('[data-live]');
    for (const node of nodes) {
      const k = node.dataset.live;
      if (k) this.liveNodes[k] = node;
    }
  }

  dispose(): void {
    this.el.remove();
  }
}
