import { HistoryEvent, SoundEvent, VfxEvent } from './types';

export interface EventMap {
  vfx: VfxEvent;
  sound: SoundEvent;
  history: HistoryEvent;
  worldRegenerated: { width: number; height: number; name: string };
  selectionChanged: { kind: 'unit' | 'village' | 'kingdom' | null; id: number | null };
  powerChanged: { powerId: string };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof EventMap, Set<Listener<unknown>>>();

  on<K extends keyof EventMap>(event: K, fn: Listener<EventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<unknown>);
    return () => {
      set?.delete(fn as Listener<unknown>);
    };
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<EventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
