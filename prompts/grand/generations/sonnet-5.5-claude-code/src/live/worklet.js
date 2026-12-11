// The played piano's voice. Every buffer is in piano real time (tau); one clock, the same the
// picture reads, says which instant of it is heard now. At rate 1/1000 the read position creeps,
// so pitch falls by exactly the same factor, like tape. Dampers act in tau too.

const BUFFER_SR = 48000;
const PRE = 0.005; // as synth.js
const PEDAL_LAG = 0.06; // a pedal takes this long (tau s) to move the felts
const MAX_VOICES = 40;
const FAR_DECAY = 3.5; // 1/s: what the hall still holds when a damper lands

class GrandLive extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffers = new Map();
    this.voices = [];
    this.clock = [{ time: 0, tau: 0, rate: 1 }];
    this.sustain = []; // {tau, down}
    this.near = 1;
    this.far = 0.11;
    this.nearGoal = 1;
    this.farGoal = 0.11;
    this.meterPeak = 0;
    this.meterAge = 0;
    this.seed = 22695477;
    this.air = [0, 0, 0, 0];
    this.airGain = 0;
    this.dc = [0, 0, 0, 0];
    this.lastTau = 0;
    this.port.onmessage = ({ data }) => this.receive(data);
  }

  receive(m) {
    if (m.type === 'buffer') this.buffers.set(m.key, { data: m.data, scale: m.scale });
    else if (m.type === 'clock') {
      this.clock.push({ time: m.time, tau: m.tau, rate: m.rate });
      if (this.clock.length > 8) this.clock.shift();
    } else if (m.type === 'voice') {
      this.voices.push({ id: m.id, key: m.key, start: m.strike - PRE, strike: m.strike, off: Infinity, beta: m.beta, gain: m.gain ?? 1, gn: 1, gf: 1, fade: 0, dying: false });
      let alive = this.voices.filter((v) => !v.dying);
      for (let i = 0; i < alive.length - MAX_VOICES; i++) alive[i].dying = true;
    } else if (m.type === 'release') {
      for (const v of this.voices) if (v.id === m.id) v.off = Math.max(m.tau, v.strike + 0.03) + 0.045;
    } else if (m.type === 'sustain') {
      this.sustain.push({ tau: m.tau + PEDAL_LAG, down: m.down });
      if (this.sustain.length > 64) this.sustain.shift();
    } else if (m.type === 'room') {
      this.nearGoal = m.near;
      this.farGoal = m.far;
    } else if (m.type === 'stop') {
      for (const v of this.voices) v.dying = true;
      this.sustain.length = 0;
    }
  }

  tauAt(time) {
    let s = this.clock[0];
    for (const c of this.clock) if (c.time <= time) s = c;
    return s.tau + (time - s.time) * s.rate;
  }

  sustainAt(tau) {
    let down = false;
    let best = -Infinity;
    for (const e of this.sustain) if (e.tau <= tau && e.tau >= best) { best = e.tau; down = e.down; }
    return down;
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const L = out[0];
    const R = out[1] ?? out[0];
    const n = L.length;
    const tauA = this.tauAt(currentTime);
    const tauB = this.tauAt(currentTime + n / sampleRate);
    const dtau = Math.max(0, tauB - tauA);
    const step = (dtau / n) * BUFFER_SR;
    const near0 = this.near;
    const far0 = this.far;
    this.near += (this.nearGoal - this.near) * 0.06;
    this.far += (this.farGoal - this.far) * 0.06;
    const dNear = (this.near - near0) / n;
    const dFar = (this.far - far0) / n;
    const pedal = this.sustainAt(tauA);

    for (let k = this.voices.length - 1; k >= 0; k--) {
      const v = this.voices[k];
      const buf = this.buffers.get(v.key);
      if (!buf) { this.voices.splice(k, 1); continue; }
      const [a, b, c, d] = buf.data;
      const len = a.length;
      let pos = (tauA - v.start) * BUFFER_SR;
      if (pos + step * n < 0) continue; // not struck yet
      if (pos >= len - 3) { this.voices.splice(k, 1); continue; }
      // a voice that arrives late joins softly
      if (v.fade === 0 && pos > 2000) v.late = true;
      const damped = !pedal && tauA > v.off && v.beta > 0;
      const gn0 = v.gn;
      const gf0 = v.gf;
      if (damped) {
        const over = Math.min(dtau, tauA - v.off + dtau);
        v.gn *= Math.exp(-v.beta * over);
        v.gf *= Math.exp(-Math.min(v.beta, FAR_DECAY) * over);
      }
      const dgn = (v.gn - gn0) / n;
      const dgf = (v.gf - gf0) / n;
      const k0 = buf.scale * v.gain;
      let fade = v.late ? v.fade : 1;
      const fadeStep = v.dying ? -1 / 480 : 1 / 480;
      for (let i = 0; i < n; i++, pos += step) {
        if (v.dying) fade = Math.max(0, fade - 1 / 480);
        else if (fade < 1) fade = Math.min(1, fade + fadeStep);
        if (pos < 0 || pos >= len - 3) continue;
        const j = pos | 0;
        const u = pos - j;
        const j0 = j > 0 ? j - 1 : 0;
        const wn = (near0 + dNear * i) * (gn0 + dgn * i) * k0 * fade;
        const wf = (far0 + dFar * i) * (gf0 + dgf * i) * k0 * fade;
        // four-point Hermite: exact at whole samples, clean however slowly pos moves
        const c0 = -0.5 * u * (1 - u) * (1 - u);
        const c1 = 1 + u * u * (1.5 * u - 2.5);
        const c2 = u * (0.5 + u * (2 - 1.5 * u));
        const c3 = 0.5 * u * u * (u - 1);
        L[i] += wn * (c0 * a[j0] + c1 * a[j] + c2 * a[j + 1] + c3 * a[j + 2])
          + wf * (c0 * c[j0] + c1 * c[j] + c2 * c[j + 1] + c3 * c[j + 2]);
        R[i] += wn * (c0 * b[j0] + c1 * b[j] + c2 * b[j + 1] + c3 * b[j + 2])
          + wf * (c0 * d[j0] + c1 * d[j] + c2 * d[j + 1] + c3 * d[j + 2]);
      }
      v.fade = fade;
      if ((v.dying && fade <= 0) || v.gn + v.gf < 2e-4) this.voices.splice(k, 1);
    }

    // in slow motion the air of the room is a low, warm breath, as in the film
    const rate = dtau / (n / sampleRate);
    const slow = rate < 1 && rate > 0 ? Math.min(1, -Math.log10(rate) / 2.2) : 0;
    this.airGain += (slow * slow - this.airGain) * 0.01;
    if (this.airGain > 1e-4) {
      const lp = 1 - Math.exp((-2 * Math.PI * 95) / sampleRate);
      const s = this.air;
      for (let i = 0; i < n; i++) {
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
        const w1 = this.seed / 2147483648;
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
        const w2 = this.seed / 2147483648;
        s[0] += lp * (w1 - s[0]);
        s[1] += lp * (s[0] - s[1]);
        s[2] += lp * (w2 - s[2]);
        s[3] += lp * (s[2] - s[3]);
        L[i] += this.airGain * 0.22 * s[1];
        R[i] += this.airGain * 0.22 * s[3];
      }
    }

    // nothing below hearing reaches the speakers
    const hp = Math.exp((-2 * Math.PI * 22) / sampleRate);
    const z = this.dc;
    let peak = this.meterPeak;
    for (let i = 0; i < n; i++) {
      const xl = L[i];
      const xr = R[i];
      z[1] = xl - z[0] + hp * z[1];
      z[0] = xl;
      z[3] = xr - z[2] + hp * z[3];
      z[2] = xr;
      L[i] = z[1];
      if (R !== L) R[i] = z[3];
      peak = Math.max(peak, Math.abs(z[1]), Math.abs(z[3]));
    }
    this.meterPeak = peak;
    this.meterAge += n;
    if (this.meterAge >= sampleRate / 10) {
      this.port.postMessage({ type: 'meter', peak: this.meterPeak, voices: this.voices.length, tau: tauB });
      this.meterAge = 0;
      this.meterPeak = 0;
    }
    return true;
  }
}

registerProcessor('grand-live', GrandLive);
