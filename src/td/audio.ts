import type { Mutation } from './catalog.ts';

export class Sfx {
  private ctx: AudioContext | null = null;
  muted = false;
  private lastShot = 0;

  unlock(): void {
    if (this.muted) return;
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    if (!this.ctx) this.ctx = new Audio();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0): void {
    if (this.muted || !this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  click(): void {
    this.tone(620, 0.05, 'square', 0.03);
  }

  hop(): void {
    this.tone(380, 0.09, 'triangle', 0.05);
    this.tone(620, 0.12, 'triangle', 0.04, 0.07);
  }

  place(): void {
    this.tone(160, 0.09, 'square', 0.045);
  }

  deny(): void {
    this.tone(110, 0.12, 'sawtooth', 0.03);
  }

  slash(): void {
    this.tone(180, 0.05, 'sawtooth', 0.04);
    this.tone(420, 0.08, 'square', 0.03, 0.02);
  }

  kick(): void {
    this.tone(240, 0.06, 'sine', 0.04);
  }

  buy(): void {
    this.tone(520, 0.08, 'triangle', 0.04);
    this.tone(740, 0.1, 'triangle', 0.035, 0.07);
  }

  emote(): void {
    this.tone(660, 0.07, 'triangle', 0.04);
    this.tone(880, 0.09, 'triangle', 0.03, 0.06);
  }

  shot(now: number): void {
    if (now - this.lastShot < 0.045) return;
    this.lastShot = now;
    this.tone(540, 0.03, 'square', 0.012);
  }

  roll(mutation: Mutation): void {
    if (mutation === 'galaxy') {
      this.tone(440, 0.12, 'triangle', 0.05);
      this.tone(660, 0.14, 'triangle', 0.05, 0.1);
      this.tone(880, 0.18, 'triangle', 0.05, 0.2);
      this.tone(1320, 0.28, 'sine', 0.04, 0.32);
      return;
    }
    if (mutation === 'gold') {
      this.tone(520, 0.1, 'triangle', 0.05);
      this.tone(780, 0.16, 'triangle', 0.05, 0.09);
      return;
    }
    this.tone(360, 0.08, 'square', 0.04);
  }

  win(): void {
    this.tone(523, 0.12, 'triangle', 0.05);
    this.tone(659, 0.12, 'triangle', 0.05, 0.12);
    this.tone(784, 0.2, 'triangle', 0.05, 0.24);
  }

  lose(): void {
    this.tone(220, 0.2, 'sawtooth', 0.04);
    this.tone(140, 0.28, 'sawtooth', 0.04, 0.16);
  }

  depart(): void {
    this.tone(90, 0.35, 'sawtooth', 0.04);
    this.tone(140, 0.2, 'square', 0.03, 0.05);
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
