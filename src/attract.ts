// Attract mode: `?attract` in the URL runs a silent, self-playing demo for Arcadia's cabinet screens: no title, no
// sound, no input, nothing saved. The demo itself arrives in milestone 7.
export const ATTRACT = new URLSearchParams(location.search).has('attract');
