// Single-scattering atmosphere with ozone (gives the blue hour) and a multiple-scattering
// approximation, integrated on the CPU into one small sky table per wedge.
const Rg = 6360e3, Ra = 6420e3;
const bR = [5.802e-6, 13.558e-6, 33.1e-6];
const bMs = 5.2e-6, bMa = 4.4e-6; // slightly hazy sub-tropical air
const bO = [0.65e-6, 1.881e-6, 0.085e-6];
const HR = 8000, HM = 1200;

const densR = (h) => Math.exp(-h / HR);
const densM = (h) => Math.exp(-h / HM);
const densO = (h) => Math.max(0, 1 - Math.abs(h - 25000) / 15000);

function raySphere(r, mu, R) {
  const disc = r * r * (mu * mu - 1) + R * R;
  if (disc < 0) return -1;
  return -r * mu + Math.sqrt(disc);
}
function hitsGround(r, mu) {
  const disc = r * r * (mu * mu - 1) + Rg * Rg;
  return mu < 0 && disc >= 0;
}

const TW = 128, TH = 32;
let TLUT = null;
function buildTransmittance() {
  TLUT = new Float32Array(TW * TH * 3);
  for (let j = 0; j < TH; j++) {
    const h = ((j + 0.5) / TH) ** 2 * (Ra - Rg);
    const r = Rg + h + 2;
    for (let i = 0; i < TW; i++) {
      const mu = -0.2 + 1.2 * ((i + 0.5) / TW);
      let t = [0, 0, 0];
      const len = raySphere(r, mu, Ra);
      const N = 40;
      const ds = len / N;
      let blocked = hitsGround(r, mu);
      for (let k = 0; k < N; k++) {
        const s = (k + 0.5) * ds;
        const rs = Math.sqrt(r * r + s * s + 2 * r * s * mu);
        const hs = Math.max(0, rs - Rg);
        const dr = densR(hs), dm = densM(hs), dz = densO(hs);
        for (let c = 0; c < 3; c++) t[c] += (bR[c] * dr + (bMs + bMa) * dm + bO[c] * dz) * ds;
      }
      for (let c = 0; c < 3; c++) TLUT[(j * TW + i) * 3 + c] = blocked ? 0 : Math.exp(-t[c]);
    }
  }
}
export function transmittance(h, mu, out = [0, 0, 0]) {
  if (!TLUT) buildTransmittance();
  // soft planet shadow
  const r = Rg + Math.max(0, h) + 2;
  const horizonMu = -Math.sqrt(Math.max(0, 1 - (Rg / r) ** 2));
  const vis = Math.min(1, Math.max(0, (mu - horizonMu) / 0.012 + 0.5));
  const u = Math.min(TW - 1.001, Math.max(0, ((Math.max(mu, horizonMu + 0.002) + 0.2) / 1.2) * TW - 0.5));
  const v = Math.min(TH - 1.001, Math.max(0, Math.sqrt(Math.max(0, h) / (Ra - Rg)) * TH - 0.5));
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  for (let c = 0; c < 3; c++) {
    const a = TLUT[(j * TW + i) * 3 + c], b = TLUT[(j * TW + i + 1) * 3 + c];
    const d = TLUT[((j + 1) * TW + i) * 3 + c], e = TLUT[((j + 1) * TW + i + 1) * 3 + c];
    out[c] = ((a * (1 - fu) + b * fu) * (1 - fv) + (d * (1 - fu) + e * fu) * fv) * vis;
  }
  return out;
}

// Radiance seen from the ground looking along (viewEl, cos of angle to light), light elevation lightEl,
// for a light of irradiance 1.
export function skyRadiance(viewEl, cosVS, lightEl, out = [0, 0, 0]) {
  if (!TLUT) buildTransmittance();
  const r0 = Rg + 200;
  const mu = Math.sin(viewEl);
  const mus0 = Math.sin(lightEl);
  let len = raySphere(r0, mu, Ra);
  if (hitsGround(r0, mu)) len = -r0 * mu - Math.sqrt(r0 * r0 * (mu * mu - 1) + Rg * Rg);
  const N = 28;
  const g = 0.78;
  const pr = (3 / (16 * Math.PI)) * (1 + cosVS * cosVS);
  const pm = (3 / (8 * Math.PI)) * ((1 - g * g) * (1 + cosVS * cosVS)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cosVS, 1.5));
  const tau = [0, 0, 0];
  const L = [0, 0, 0];
  const ts = [0, 0, 0];
  for (let k = 0; k < N; k++) {
    // quadratic step distribution (denser near the viewer)
    const a = k / N, b = (k + 1) / N;
    const s = ((a * a + b * b) / 2) * len;
    const ds = (b * b - a * a) * len;
    const rs = Math.sqrt(r0 * r0 + s * s + 2 * r0 * s * mu);
    const hs = Math.max(0, rs - Rg);
    const dr = densR(hs), dm = densM(hs), dz = densO(hs);
    // light zenith cosine at the sample (planet curvature)
    const musS = (r0 * mus0 + s * cosVS) / rs;
    transmittance(hs, musS, ts);
    // multiple scattering: a little isotropic light even where the sun is just set
    const msVis = Math.min(1, Math.max(0, (musS + 0.18) / 0.38));
    for (let c = 0; c < 3; c++) {
      const ext = bR[c] * dr + (bMs + bMa) * dm + bO[c] * dz;
      const Tv = Math.exp(-(tau[c] + ext * ds * 0.5));
      const scat = ts[c] * (bR[c] * dr * pr + bMs * dm * pm);
      const ozoneT = Math.exp(-bO[c] * 15000 * 2.5);
      const ms = (bR[c] * dr + bMs * dm) * msVis * msVis * 0.026 * (0.6 + 0.4 * ozoneT);
      L[c] += Tv * (scat + ms) * ds;
      tau[c] += ext * ds;
    }
  }
  out[0] = L[0]; out[1] = L[1]; out[2] = L[2];
  return out;
}

export const SKY_W = 64, SKY_H = 96;
// v in [0,1] -> elevation, concentrating samples at the horizon
export const vToEl = (v) => { const x = v * 2 - 1; return Math.sign(x) * x * x * (Math.PI / 2); };
export const elToV = (el) => 0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.min(1, Math.abs(el) / (Math.PI / 2)));

export function skyTable(lightEl, irradiance, tint = [1, 1, 1], extra = null) {
  const data = new Float32Array(SKY_W * SKY_H * 3);
  const o = [0, 0, 0];
  for (let j = 0; j < SKY_H; j++) {
    const el = vToEl((j + 0.5) / SKY_H);
    for (let i = 0; i < SKY_W; i++) {
      const az = ((i + 0.5) / SKY_W) * Math.PI;
      const cosVS = Math.cos(el) * Math.cos(lightEl) * Math.cos(az) + Math.sin(el) * Math.sin(lightEl);
      skyRadiance(Math.max(el, -0.02), cosVS, lightEl, o);
      const k = (j * SKY_W + i) * 3;
      for (let c = 0; c < 3; c++) data[k + c] = o[c] * irradiance * tint[c];
    }
  }
  return data;
}
