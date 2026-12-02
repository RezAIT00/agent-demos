import { CREATURE_STATS, RACES } from '../config';
import { CreatureKind, RaceId, UnitRole, UnitTrait } from '../types';

/**
 * Stops pointer, wheel, touch, and context-menu events from reaching the 3D canvas underneath.
 */
export function blockCanvasPointer(el: HTMLElement): void {
  const stop = (e: Event) => {
    e.stopPropagation();
  };
  el.addEventListener('pointerdown', stop);
  el.addEventListener('mousedown', stop);
  el.addEventListener('click', stop);
  el.addEventListener('dblclick', stop);
  el.addEventListener('contextmenu', stop);
  el.addEventListener('wheel', stop, { passive: true });
  el.addEventListener('touchstart', stop, { passive: true });
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n);
  if (Math.abs(rounded) >= 10000) {
    return `${(rounded / 1000).toFixed(1)}k`;
  }
  return rounded.toLocaleString('en-US');
}

export function formatRole(role: UnitRole): string {
  switch (role) {
    case 'king':
      return 'King';
    case 'leader':
      return 'Leader';
    case 'soldier':
      return 'Soldier';
    case 'archer':
      return 'Archer';
    case 'builder':
      return 'Builder';
    case 'farmer':
      return 'Farmer';
    case 'miner':
      return 'Miner';
    case 'woodcutter':
      return 'Woodcutter';
    case 'villager':
      return 'Villager';
    case 'wildlife':
      return 'Wildlife';
    case 'monster':
      return 'Monster';
  }
}

export function isRaceId(kind: CreatureKind): kind is RaceId {
  return kind === 'human' || kind === 'elf' || kind === 'orc' || kind === 'dwarf';
}

export function getCreatureLabel(kind: CreatureKind): string {
  if (isRaceId(kind)) {
    return RACES[kind].label;
  }
  return CREATURE_STATS[kind].label;
}

export function getCreatureBadgeColor(kind: CreatureKind): string {
  switch (kind) {
    case 'human':
      return '#3b82f6';
    case 'elf':
      return '#10b981';
    case 'orc':
      return '#ef4444';
    case 'dwarf':
      return '#f59e0b';
    case 'sheep':
      return '#94a3b8';
    case 'wolf':
      return '#64748b';
    case 'dragon':
      return '#dc2626';
    case 'zombie':
      return '#65a30d';
    case 'skeleton':
      return '#cbd5e1';
    case 'demon':
      return '#b91c1c';
  }
}

export interface TraitMeta {
  label: string;
  color: string;
  bg: string;
}

export const TRAIT_META: Record<UnitTrait, TraitMeta> = {
  blessed: { label: 'Blessed', color: '#fde047', bg: 'rgba(250, 204, 21, 0.18)' },
  giant: { label: 'Giant', color: '#c084fc', bg: 'rgba(168, 85, 247, 0.2)' },
  fast: { label: 'Ultra Fast', color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.18)' },
  strong: { label: 'Strong', color: '#fb923c', bg: 'rgba(249, 115, 22, 0.18)' },
  tough: { label: 'Tough', color: '#cbd5e1', bg: 'rgba(148, 163, 184, 0.18)' },
  pyromaniac: { label: 'Pyromaniac', color: '#f87171', bg: 'rgba(239, 68, 68, 0.22)' },
  madness: { label: 'Madness', color: '#e879f9', bg: 'rgba(217, 70, 239, 0.22)' },
  infected: { label: 'Infected', color: '#a3e635', bg: 'rgba(132, 204, 22, 0.2)' },
  veteran: { label: 'Veteran', color: '#34d399', bg: 'rgba(16, 185, 129, 0.2)' },
  wise: { label: 'Ultra Smart', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.2)' },
  immortal: { label: 'Immortal', color: '#fde047', bg: 'rgba(250, 204, 21, 0.2)' },
  burning: { label: 'Burning', color: '#ff6b35', bg: 'rgba(239, 68, 68, 0.25)' },
};

export function isTextInputFocused(): boolean {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ((active as HTMLElement).isContentEditable) return true;
  return false;
}
