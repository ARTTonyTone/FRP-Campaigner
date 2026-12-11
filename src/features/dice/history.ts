import { isDieSides, type RollResult } from './roll';

/** Kept in localStorage (not IndexedDB) so ZIP backups never include it. */
export const HISTORY_KEY = 'frp-campaigner.dice-history';

function isRoll(value: unknown): value is RollResult {
  if (!value || typeof value !== 'object') return false;
  const roll = value as RollResult;
  return typeof roll.id === 'string' && typeof roll.at === 'number' && typeof roll.modifier === 'number' && typeof roll.total === 'number'
    && Array.isArray(roll.dice) && roll.dice.every(d => d && isDieSides(d.sides) && typeof d.value === 'number');
}

export function parseHistory(raw: string | null): RollResult[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isRoll) : [];
  } catch {
    return [];
  }
}

export function loadHistory(): RollResult[] {
  try { return parseHistory(localStorage.getItem(HISTORY_KEY)); } catch { return []; }
}

/** Returns false when the browser refuses the write (quota, privacy mode). */
export function saveHistory(history: RollResult[]) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); return true; } catch { return false; }
}

export function clearHistory() {
  try { localStorage.removeItem(HISTORY_KEY); } catch { /* storage unavailable */ }
}
