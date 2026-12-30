import { useSyncExternalStore } from 'react';

import type { TrackingPhase } from './schedule';

/** İzləmənin ekranlara lazım olan son mərhələsi; hələ bilinmirsə null */
let current: TrackingPhase | null = null;
/** İş saatı xaricində: növbəti başlama anı (server vaxtı); bilinmirsə null */
let nextShift: number | null = null;
const listeners = new Set<() => void>();

export const getTrackingPhase = () => current;

const getNextShift = () => nextShift;

export const setTrackingPhase = (phase: TrackingPhase | null, nextShiftMs: number | null = null) => {
  if (phase === current && nextShiftMs === nextShift) return;
  current = phase;
  nextShift = nextShiftMs;
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useTrackingPhase = () => useSyncExternalStore(subscribe, getTrackingPhase);
export const useNextShiftMs = () => useSyncExternalStore(subscribe, getNextShift);
