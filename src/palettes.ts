// One palette per time of day, from the concept sheet. Every two-tone pattern (awnings, bunting, the beacon's bands)
// pairs a light colour with a dark one, so it reads by brightness as well as hue.

export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

export interface Palette {
  label: string;
  /** The horizon, game px. */
  hz: number;
  sky: string[];
  /** 0 for no stars, 1 for a full sky of them. */
  stars: number;
  sun: { x: number; y: number; r: number; col: string; glow: string };
  /** Strength of the sun rays across the town; 0 for none. */
  rays: number;
  sea: [string, string];
  seaHi: string;
  far: string;
  haze: string;
  cloud: string;
  cloudSh: string;
  cloudLt: string;
  rim: string;
  houses: string[];
  /** Wall colours of the numbered houses you land on, in pad order. */
  pads: string[];
  roof: string;
  stone: string;
  stoneDk: string;
  shutter: string[];
  glass: string;
  glassLt: string;
  /** The share of windows lit, 0 to 1. */
  lit: number;
  shade: string;
  wood: string;
  woodDk: string;
  plank: string;
  plankLt: string;
  awA: string;
  awB: string;
  ground: string;
  groundDk: string;
  groundLt: string;
  string: string;
  flagA: string;
  flagB: string;
  /** 1 if the bunting and pads carry lamps. */
  bulbs: number;
  hud: string;
  ink: string;
  dim: string;
  plate: string;
  plateInk: string;
  clock: string;
  accent: string;
  glow: string;
  vig: string;
}

export const PALETTES: Record<TimeOfDay, Palette> = {
  morning: { label: "Morning", hz: 150, sky: ["#7c8dd0", "#b3a7dc", "#eeb6c6", "#ffd9b6"], stars: 0,
    sun: { x: 66, y: 116, r: 11, col: "#fff4d8", glow: "#ffd6ae" }, rays: 0.05,
    sea: ["#b3b1dc", "#7f8bc8"], seaHi: "#fff2e4", far: "#9d97c9", haze: "#efd1dc",
    cloud: "#ffeef0", cloudSh: "#c4abd5", cloudLt: "#ffffff", rim: "#ffd8c0",
    houses: ["#f7dccd", "#d7e3f2", "#f9ecc6", "#e5d3ee", "#d3eadb", "#f5c9b9"], pads: ["#f2b49c", "#a9c4ec", "#f4d27e", "#c9a4de"], roof: "#c9735e", stone: "#ece0dc", stoneDk: "#a996ad",
    shutter: ["#5f7fb8", "#5a9a80", "#b85a5a", "#8a6fb0"], glass: "#6b78ad", glassLt: "#d2dbf6", lit: 0, shade: "#463a7a",
    wood: "#9a6a55", woodDk: "#5e3f48", plank: "#d1a57c", plankLt: "#f4d7b0", awA: "#fff7ec", awB: "#c95a62",
    ground: "#b7a8c2", groundDk: "#8a7aa0", groundLt: "#ddd0dc", string: "#6c5a80", flagA: "#fff7ec", flagB: "#4f4a8c", bulbs: 0,
    hud: "rgba(30,24,60,0.82)", ink: "#fff7ec", dim: "#d6cde8", plate: "#fff7ec", plateInk: "#2a2448", clock: "#ffd9a0", accent: "#ffb547", glow: "#ffb547", vig: "rgba(70,40,100,0.30)" },
  afternoon: { label: "Afternoon", hz: 154, sky: ["#3d82d2", "#68aee9", "#a5d5f5", "#e2f4ff"], stars: 0,
    sun: { x: 346, y: 50, r: 9, col: "#fffbea", glow: "#fff6d0" }, rays: 0,
    sea: ["#4fa2da", "#2c74b8"], seaHi: "#ffffff", far: "#7aa6cf", haze: "#d3eaf7",
    cloud: "#ffffff", cloudSh: "#b6cde6", cloudLt: "#ffffff", rim: "#ffffff",
    houses: ["#fff3df", "#ffd8a3", "#a9dbeb", "#f6b3a4", "#cfe6a8", "#f2e08f"], pads: ["#ffc483", "#f59c8c", "#ffe27e", "#8fd3e4"], roof: "#d65a3c", stone: "#f3ecdc", stoneDk: "#b7a990",
    shutter: ["#2f6fb0", "#2f8f6a", "#b8453f", "#d89a2a"], glass: "#3f6f9f", glassLt: "#c4e6ff", lit: 0, shade: "#2c4f80",
    wood: "#a26a44", woodDk: "#62402e", plank: "#dcaa72", plankLt: "#ffe1b0", awA: "#ffffff", awB: "#2f6fb0",
    ground: "#f1d9a6", groundDk: "#d2b07a", groundLt: "#fff2cc", string: "#4a5a78", flagA: "#ffffff", flagB: "#b8453f", bulbs: 0,
    hud: "rgba(14,32,62,0.82)", ink: "#fffaf0", dim: "#cadcf0", plate: "#fffaf0", plateInk: "#1c2a48", clock: "#ffe39a", accent: "#ffb547", glow: "#ffb547", vig: "rgba(20,50,90,0.20)" },
  evening: { label: "Evening", hz: 152, sky: ["#1c1a46", "#46296a", "#a9437a", "#ec8454", "#ffc070"], stars: 1,
    sun: { x: 300, y: 149, r: 16, col: "#ffd27a", glow: "#ff9a58" }, rays: 0.06,
    sea: ["#7a4466", "#211d44"], seaHi: "#ffc684", far: "#3c2a58", haze: "#b85f78",
    cloud: "#e797a0", cloudSh: "#5a386c", cloudLt: "#ffd0a2", rim: "#ffb070",
    houses: ["#8e5e74", "#6e5c8a", "#9c6c6c", "#7a6a90", "#907c6c", "#6a5a7c"], pads: ["#c77a6e", "#8a72b8", "#c4925e", "#6a92b0"], roof: "#7a3a4a", stone: "#a6808e", stoneDk: "#4a3450",
    shutter: ["#3a4a7a", "#3a6a5a", "#7a3a3a", "#5a3a7a"], glass: "#2a2448", glassLt: "#ffd68a", lit: 0.65, shade: "#1e1640",
    wood: "#5e3c46", woodDk: "#2e1e2c", plank: "#a87a5c", plankLt: "#e8b47c", awA: "#f6e2c8", awB: "#7a2a3c",
    ground: "#2a2348", groundDk: "#1a1532", groundLt: "#4a3a66", string: "#2e2440", flagA: "#ffe2b8", flagB: "#3a2a5a", bulbs: 1,
    hud: "rgba(14,10,32,0.84)", ink: "#fff1dc", dim: "#d8c4da", plate: "#fff1dc", plateInk: "#2a1430", clock: "#ffcf9a", accent: "#ffb547", glow: "#ffb547", vig: "rgba(10,5,30,0.45)" },
};
