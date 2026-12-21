// All sound is made in the browser: a drum and lute whose pace follows the
// fighting, plus short effects.
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

export class Sound {
  constructor(muted) { this.muted = muted; this.step = 0; this.next = 0; this.heat = 0; this.last = {}; this.tune = 4; }

  start() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
      const n = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, n, n);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  mute(on) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.02); }

  tone(hz, at, length, volume, type = "triangle", slideTo = 0) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(this.out);
    o.start(at); o.stop(at + length + 0.02);
  }

  hiss(at, length, volume, pitch, q = 1) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = "bandpass"; f.frequency.value = pitch; f.Q.value = q;
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    s.connect(f).connect(g).connect(this.out);
    s.start(at, Math.random() * 0.5, length + 0.05);
  }

  note(degree) { return 146.8 * Math.pow(2, (DORIAN[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7)) / 12); }

  // `fighting` is how many troops are trading blows.
  music(fighting) {
    if (!this.ctx || this.muted) return;
    this.heat += (Math.min(1, fighting / 14) - this.heat) * 0.02;
    const now = this.ctx.currentTime, gap = 60 / (88 + this.heat * 34) / 2;
    if (this.next < now) this.next = now + 0.04;
    while (this.next < now + 0.1) {
      const s = this.step++, t = this.next;
      this.next += gap;
      if (s % 8 === 0 || (s % 8 === 5 && this.heat > 0.15)) this.tone(82, t, 0.3, 0.42, "sine", 44);
      if (s % 4 === 2 && this.heat > 0.3) this.hiss(t, 0.08, 0.12, 1700);
      if (s % 2 && this.heat > 0.65) this.hiss(t, 0.04, 0.06, 5000);
      if (s % 32 === 0) this.root = [0, 0, 3, 4][Math.floor(s / 32) % 4];
      if (s % 8 === 0) { this.tone(this.note(this.root - 7), t, 1.4, 0.09, "sawtooth"); this.tone(this.note(this.root - 3), t, 1.4, 0.05, "sawtooth"); }
      if (s % 2 === 0 ? Math.random() < 0.75 : Math.random() < 0.25 + this.heat * 0.3) {
        this.tune += Math.floor(Math.random() * 5) - 2;
        if (this.tune < 2 || this.tune > 12) this.tune = 7;
        this.tone(this.note(s % 8 === 0 ? this.root + 7 : this.tune), t, 0.42, 0.1);
      }
    }
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (t - (this.last[name] || 0) < 0.06) return; // a crowd shouldn't become a roar
    this.last[name] = t;
    const r = 0.9 + Math.random() * 0.2;
    switch (name) {
      case "clash": this.hiss(t, 0.07, 0.13, 3200 * r, 6); this.tone(900 * r, t, 0.06, 0.03, "square"); break;
      case "archer": this.hiss(t, 0.1, 0.07, 2400 * r, 2); break;
      case "siege": this.tone(170, t, 0.25, 0.2, "triangle", 70); break;
      case "mage": this.tone(500 * r, t, 0.3, 0.07, "sine", 1300); break;
      case "boom": this.tone(110, t, 0.5, 0.5, "sine", 34); this.hiss(t, 0.35, 0.3, 380); break;
      case "die": this.tone(260 * r, t, 0.16, 0.06, "triangle", 110); break;
      case "train": this.tone(this.note(7), t, 0.12, 0.1); this.tone(this.note(11), t + 0.07, 0.16, 0.1); break;
      case "build": [7, 9, 11, 14].forEach((n, i) => this.tone(this.note(n), t + i * 0.06, 0.3, 0.1)); break;
      case "no": this.tone(130, t, 0.12, 0.1, "square"); break;
      case "comet": this.tone(1500, t, 0.7, 0.12, "sawtooth", 130); break;
      case "boss": [0, 1, 0].forEach((n, i) => this.tone(this.note(n - 7), t + i * 0.3, 0.6, 0.25, "sawtooth")); break;
      case "win": [7, 9, 11, 14, 16, 18].forEach((n, i) => this.tone(this.note(n), t + i * 0.13, 0.8, 0.14)); break;
      case "lose": [7, 5, 3, 0].forEach((n, i) => this.tone(this.note(n), t + i * 0.24, 0.9, 0.14)); break;
    }
  }
}
