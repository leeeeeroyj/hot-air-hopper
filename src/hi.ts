// The high score: one whole number in localStorage, which Arcadia shows as "Your best". Never written in attract mode.
import { ATTRACT } from './attract';

const KEY = 'hot-air-hopper-hi';

export function loadHi(): number {
  try {
    const n = parseInt(localStorage.getItem(KEY) ?? '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Saves `score` if it beats the stored one. Returns whether it did. */
export function saveHi(score: number): boolean {
  if (ATTRACT || score <= loadHi()) return false;
  try {
    localStorage.setItem(KEY, String(Math.floor(score)));
    return true;
  } catch {
    return false;
  }
}
