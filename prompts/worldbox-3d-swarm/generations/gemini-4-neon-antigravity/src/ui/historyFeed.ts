import { EngineController, HistoryEvent } from '../types';
import { blockCanvasPointer, escapeHtml } from './dom';
import { getUiIcon } from './icons';

const MAX_VISIBLE_EVENTS = 6;

const CATEGORY_COLORS: Record<HistoryEvent['category'], string> = {
  kingdom: '#38bdf8',
  war: '#ef4444',
  peace: '#34d399',
  disaster: '#f97316',
  hero: '#facc15',
  world: '#a78bfa',
};

export class HistoryFeed {
  readonly el: HTMLElement;
  private controller: EngineController;
  private listEl!: HTMLElement;
  private toggleBtn!: HTMLButtonElement;
  private collapsed = false;
  private events: HistoryEvent[] = [];
  private seenIds = new Set<number>();

  constructor(controller: EngineController) {
    this.controller = controller;
    this.el = document.createElement('section');
    this.el.className = 'wb-history-feed';
    blockCanvasPointer(this.el);

    this.buildDom();
    this.syncFromSim();
  }

  private buildDom(): void {
    const header = document.createElement('div');
    header.className = 'wb-history-head';

    const title = document.createElement('span');
    title.className = 'wb-history-title';
    title.innerHTML = `<span class="wb-history-icon">${getUiIcon('scroll')}</span><span>World Chronicle</span>`;

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.className = 'wb-history-toggle';
    this.toggleBtn.textContent = 'Hide';
    this.toggleBtn.title = 'Toggle World Chronicle';
    this.toggleBtn.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.el.classList.toggle('is-collapsed', this.collapsed);
      this.toggleBtn.textContent = this.collapsed ? 'Show' : 'Hide';
    });

    header.append(title, this.toggleBtn);

    this.listEl = document.createElement('div');
    this.listEl.className = 'wb-history-list';

    this.el.append(header, this.listEl);
  }

  syncFromSim(): void {
    this.events = [];
    this.seenIds.clear();
    const simHistory = this.controller.getSim().history;
    const tail = simHistory.slice(-MAX_VISIBLE_EVENTS);
    for (const ev of tail) {
      this.seenIds.add(ev.id);
      this.events.push(ev);
    }
    this.render();
  }

  push(ev: HistoryEvent): void {
    if (this.seenIds.has(ev.id)) return;
    this.seenIds.add(ev.id);
    this.events.push(ev);
    if (this.events.length > MAX_VISIBLE_EVENTS) {
      this.events.splice(0, this.events.length - MAX_VISIBLE_EVENTS);
    }
    this.render(ev.id);
  }

  private render(newestId?: number): void {
    if (this.events.length === 0) {
      this.el.classList.add('is-empty');
      this.listEl.innerHTML = '';
      return;
    }

    this.el.classList.remove('is-empty');
    const frag = document.createDocumentFragment();

    // Render newest at top so fresh events immediately grab the eye
    const ordered = [...this.events].reverse();
    ordered.forEach((ev, idx) => {
      const hasCoords = ev.gx !== undefined && ev.gz !== undefined;
      const item = document.createElement(hasCoords ? 'button' : 'div');
      if (item instanceof HTMLButtonElement) {
        item.type = 'button';
      }
      item.className = `wb-history-item cat-${ev.category}`;
      if (hasCoords) {
        item.classList.add('is-clickable');
        item.title = 'Click to pan camera to event';
        item.addEventListener('click', () => {
          if (ev.gx !== undefined && ev.gz !== undefined) {
            this.controller.focusOn(ev.gx, ev.gz, 36);
          }
        });
      }
      if (ev.id === newestId) {
        item.classList.add('is-fresh');
      }

      const accent = ev.color || CATEGORY_COLORS[ev.category] || '#94a3b8';
      item.style.setProperty('--ev-color', accent);
      item.style.opacity = String(Math.max(0.55, 1 - idx * 0.08));

      item.innerHTML = `
        <span class="wb-ev-year">Year ${Math.max(1, Math.floor(ev.year))}</span>
        <span class="wb-dot-sep">·</span>
        <span class="wb-ev-text">${escapeHtml(ev.text)}</span>
      `;
      frag.appendChild(item);
    });

    this.listEl.innerHTML = '';
    this.listEl.appendChild(frag);
  }

  dispose(): void {
    this.el.remove();
  }
}
