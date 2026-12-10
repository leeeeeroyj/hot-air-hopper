// Particles and rising text, from the concept sheet: whole-pixel sparks, flame, fan puffs and dust drawn over the
// sprites, words that float up from where something happened, and a shake in game pixels. Reduced motion thins the
// sparks and drops the shake.
import Phaser from 'phaser';
import { BAR, WIDTH } from './config';
import { DEPTH } from './backdrop';
import { label } from './text';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: number;
  size: number;
  grav: number;
}

export const colour = (hex: string) => parseInt(hex.slice(1), 16);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  private parts: Particle[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private floats: { text: Phaser.GameObjects.Text; t: number }[] = [];
  private shakeAmp = 0;
  /** This frame's shake, whole game px. */
  shake = { x: 0, y: 0 };

  constructor(private readonly scene: Phaser.Scene, private readonly still: boolean) {
    this.gfx = scene.add.graphics().setDepth(DEPTH.sprites + 5);
  }

  part(x: number, y: number, vx: number, vy: number, life: number, color: number, size = 1, grav = 0) {
    if (this.parts.length < 400) this.parts.push({ x, y, vx, vy, life, max: life, color, size, grav });
  }

  /** `n` sparks from (x, y): scattered and falling, or an even ring flying out. */
  burst(x: number, y: number, n: number, colors: number[], speed: number, life: number, ring = false) {
    if (this.still) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = ring ? (i / n) * Math.PI * 2 : rand(0, Math.PI * 2), v = ring ? speed : rand(speed * 0.3, speed);
      this.part(x, y, Math.cos(a) * v, Math.sin(a) * v, life * rand(0.7, 1.1), colors[Math.floor(Math.random() * colors.length)], Math.random() < 0.3 ? 2 : 1, ring ? 0 : 60);
    }
  }

  /** A word rising from (x, y), kept on screen and below the HUD bar. */
  float(x: number, y: number, text: string, color: string) {
    const t = label(this.scene, Math.max(30, Math.min(WIDTH - 30, x)), Math.max(BAR + 22, y), text, 8, color, { align: 'center', stroke: '#0a0618', strokeWidth: 2 })
      .setOrigin(0.5)
      .setDepth(DEPTH.text);
    this.floats.push({ text: t, t: 1.3 });
  }

  /** Shakes the view by up to `amp` game px, easing off. */
  kick(amp: number) {
    if (!this.still) this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  update(dt: number) {
    for (const p of this.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      p.life -= dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    const g = this.gfx.clear();
    for (const p of this.parts) g.fillStyle(p.color, Math.max(0, Math.min(1, p.life / p.max))).fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    for (const f of this.floats) {
      f.t -= dt;
      f.text.y -= 12 * dt;
      f.text.setAlpha(Math.max(0, Math.min(1, f.t * 1.5)));
      if (f.t <= 0) f.text.destroy();
    }
    this.floats = this.floats.filter((f) => f.t > 0);
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 8);
    const a = this.shakeAmp;
    this.shake = a > 0 ? { x: Math.round(rand(-a, a)), y: Math.round(rand(-a, a)) } : { x: 0, y: 0 };
  }

  get count() {
    return this.parts.length;
  }

  clear() {
    this.parts = [];
    this.gfx.clear();
    for (const f of this.floats) f.text.destroy();
    this.floats = [];
    this.shakeAmp = 0;
  }

  destroy() {
    this.clear();
    this.gfx.destroy();
  }
}
