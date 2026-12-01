// Procedural sound for Stormcoast: every effect is a short WebAudio phrase,
// no audio files are shipped. The context is created lazily on the first
// player gesture, so headless screenshot runs stay silent and deterministic.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crackleTimer = 0;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, vol, lowpass) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  chop() { this.noise(0.09, 0.2, 900); this.tone(140, 0.08, 'triangle', 0.1, 70); }
  pickup() { this.tone(660, 0.09, 'sine', 0.12, 990); }
  eat() { this.tone(300, 0.12, 'triangle', 0.12, 180); this.tone(420, 0.1, 'sine', 0.08, 520); }
  craft() { this.tone(520, 0.1, 'square', 0.06, 780); this.tone(780, 0.14, 'sine', 0.1, 1040); }
  hurt() { this.tone(220, 0.18, 'sawtooth', 0.12, 90); }
  swing() { this.noise(0.08, 0.08, 2400); }
  wolfBite() { this.tone(160, 0.15, 'sawtooth', 0.14, 60); this.noise(0.12, 0.12, 700); }
  wolfDie() { this.tone(300, 0.4, 'sawtooth', 0.1, 50); }
  questDone() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'sine', 0.12), i * 90)); }
  thunder() { this.noise(1.4, 0.22, 220); this.tone(55, 1.2, 'sine', 0.16, 32); }
  splash() { this.noise(0.25, 0.14, 1600); }
  fireLit() { this.noise(0.5, 0.12, 3000); this.tone(180, 0.3, 'triangle', 0.08, 360); }
  // Occasional campfire crackle while the player stands near a lit fire.
  tickCrackle(dt, nearFire) {
    if (!nearFire || this.muted) return;
    this.crackleTimer -= dt;
    if (this.crackleTimer <= 0) {
      this.crackleTimer = 0.4 + Math.random() * 1.4;
      this.noise(0.05, 0.05, 3200);
    }
  }
}
