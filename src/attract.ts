// Attract mode: `?attract` in the URL runs a silent, self-playing demo for Arcadia's cabinet screens. No title, no
// sound, no input, nothing saved. `?attract&seed=<n>` repeats a demo exactly.
const params = new URLSearchParams(location.search);

export const ATTRACT = params.has('attract');

/** The seed for the first demo: `?seed=<n>` if given, otherwise random. */
export function attractSeed(): number {
  const n = Number(params.get('seed'));
  return params.has('seed') && Number.isFinite(n) ? Math.floor(Math.abs(n)) : Math.floor(Math.random() * 2 ** 31);
}

/** A demo ends after this long on the wall clock, if it hasn't ended itself, s. */
export const DEMO_SECS = 40;

/** Seconds of each demo played unseen before it shows, so it opens mid-flight; and the pause after a demo's end. */
export const DEMO = { preroll: 2.5, end: 1.2 };

/** A small seeded generator (mulberry32), so a seed repeats a demo. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
