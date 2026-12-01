// Mothlight Garden — sound. One job: every blip, splash and chime, synthesised
// with WebAudio. No audio files, no network. Silent until the player first
// interacts (browsers require a gesture before sound).

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  /** Create the context on the first user gesture; safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.startMusic();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain, freq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    if (name === 'plant') {
      this.tone(320, 0.12, 'sine', 0.16, 0, 520);
      this.noise(0.08, 0.05, 1200);
    } else if (name === 'water') {
      this.noise(0.35, 0.12, 900);
      this.noise(0.25, 0.07, 1600, 0.08);
      this.tone(220, 0.2, 'sine', 0.05, 0.05, 140);
    } else if (name === 'harvest') {
      this.tone(660, 0.12, 'triangle', 0.16);
      this.tone(880, 0.14, 'triangle', 0.16, 0.09);
      this.tone(1320, 0.22, 'triangle', 0.12, 0.18);
    } else if (name === 'compost') {
      this.noise(0.15, 0.08, 500);
      this.tone(180, 0.18, 'sine', 0.12, 0.05, 260);
    } else if (name === 'clear') {
      this.noise(0.12, 0.06, 800);
    } else if (name === 'deny') {
      this.tone(160, 0.14, 'square', 0.05, 0, 120);
    } else if (name === 'click') {
      this.tone(520, 0.06, 'sine', 0.1);
    } else if (name === 'day') {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.1, i * 0.11));
    } else if (name === 'festival') {
      [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, i * 0.13));
    }
  }

  // A slow pentatonic lullaby: one soft note every beat, never loud.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const scale = [262, 294, 330, 392, 440, 523, 587];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 5, 4, 3, 2, 1, 0];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const note = scale[pattern[this.musicStep % pattern.length]];
      this.tone(note, 1.4, 'sine', 0.035);
      if (this.musicStep % 4 === 0) this.tone(note / 2, 1.8, 'sine', 0.02);
      this.musicStep += 1;
    }, 620);
  }
}
