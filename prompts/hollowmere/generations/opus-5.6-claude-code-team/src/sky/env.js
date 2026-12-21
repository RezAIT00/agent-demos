// Time of day, sun, moon, weather and wind. OWNER: agent B.
export const SUN_E = [1331, 1280, 1235]; const TAU = Math.PI * 2, LAT = 42 * Math.PI / 180, RG = 6360, RT = 6460;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// cover 0..1, type 0 = flat stratus .. 1 = towering cumulus, cirrus 0..1, haze = aerosol extinction 1/m at the ground (visibility = 3.9/haze), fog = ground fog 1/m, wind m/s
export const WEATHER = {
  clear:    { cover: 0.20, type: 0.62, cirrus: 0.20, density: 0.9, haze: 0.000050, fog: 0.00000, mie: 1.8, wind: 2.5, rain: 0, snowfall: 0, storm: 0, mist: 0.75 },
  fair:     { cover: 0.44, type: 0.78, cirrus: 0.20, density: 0.9, haze: 0.000062, fog: 0.00000, mie: 2.3, wind: 4.0, rain: 0, snowfall: 0, storm: 0, mist: 0.6 },
  cloudy:   { cover: 0.66, type: 0.70, cirrus: 0.15, density: 1.0, haze: 0.000085, fog: 0.00000, mie: 2.2, wind: 5.0, rain: 0, snowfall: 0, storm: 0, mist: 0.35 },
  overcast: { cover: 0.93, type: 0.12, cirrus: 0.00, density: 0.8, haze: 0.000130, fog: 0.00006, mie: 2.8, wind: 4.0, rain: 0, snowfall: 0, storm: 0, mist: 0.3 },
  rain:     { cover: 0.97, type: 0.20, cirrus: 0.00, density: 1.1, haze: 0.000260, fog: 0.00180, mie: 3.2, wind: 6.0, rain: 0.62, snowfall: 0, storm: 0, mist: 0.25 },
  storm:    { cover: 0.99, type: 0.55, cirrus: 0.00, density: 1.7, haze: 0.000320, fog: 0.00230, mie: 3.4, wind: 12.0, rain: 1, snowfall: 0, storm: 1, mist: 0 },
  snow:     { cover: 0.96, type: 0.10, cirrus: 0.00, density: 0.7, haze: 0.000500, fog: 0.00110, mie: 3.0, wind: 2.5, rain: 0, snowfall: 0.75, storm: 0, mist: 0 },
  mist:     { cover: 0.30, type: 0.15, cirrus: 0.40, density: 0.6, haze: 0.000220, fog: 0.00120, mie: 2.4, wind: 0.8, rain: 0, snowfall: 0, storm: 0, mist: 1.5 },
};
const NEXT = { clear: ['fair', 'fair', 'cloudy'], fair: ['clear', 'cloudy', 'cloudy', 'fair'], cloudy: ['fair', 'overcast', 'rain', 'fair'], overcast: ['rain', 'rain', 'storm', 'fair'], rain: ['storm', 'cloudy', 'fair', 'fair'], storm: ['rain', 'fair', 'cloudy'], snow: ['overcast', 'cloudy', 'clear'], mist: ['clear', 'fair'] };
export function sunDirAt(t) { const H = (t - 12) / 12 * Math.PI; return [-Math.sin(H), Math.cos(H) * Math.cos(LAT), Math.cos(H) * Math.sin(LAT)]; }
// same medium as the GPU look-up tables, integrated on the CPU
export function sunTransmittance(mu, hKm, mie) {
  mu = Math.max(mu, 0); const r0 = RG + hKm, d = -r0 * mu + Math.sqrt(Math.max(0, r0 * r0 * (mu * mu - 1) + RT * RT)), N = 48; let oR = 0, oM = 0, oO = 0;
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, t = d * (a * a + b * b) * 0.5, dt = d * (b * b - a * a), h = Math.sqrt(r0 * r0 + t * t + 2 * r0 * t * mu) - RG; oR += Math.exp(-h / 8) * dt; oM += Math.exp(-h / 1.2) * dt; oO += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt; }
  const eR = [0.0066, 0.01355, 0.0315], eO = [0.00165, 0.00172, 0.00012], eM = 0.00444 * mie; return eR.map((e, k) => Math.exp(-(e * oR + eM * oM + eO[k] * oO)));
}
export class Env {
  constructor() {
    this.timeOfDay = 9; this.dayLength = 1200; this.day = 0; this.paused = false; this.weather = 'fair'; this.auto = true; this.timer = 260; this.moonPhase0 = 0.455;
    this.c = { ...WEATHER.fair }; this.wetness = 0; this.puddle = 0; this.snow = 0; this.lightning = 0; this.flash = []; this.nextFlash = 4; this.time = 0; this.gust = 0.3; this.windAng = 0.6; this.cloudOff = [0, 0]; this.windOff = [0, 0]; this.lightPos = [0, 0]; this.rand = mulberry(1234567); this.onLightning = null; this.snowSeen = 0;
    this.cloudShadowScale = 12000; this.compute();
  }
  setTime(h) { this.timeOfDay = ((h % 24) + 24) % 24; this.compute(); }
  setWeather(name, instant = false) { if (!WEATHER[name]) return; this.weather = name; this.timer = 170 + this.rand() * 230; if (instant) { this.c = { ...WEATHER[name] }; this.wetness = this.c.rain > 0 ? 1 : 0; this.puddle = this.c.rain > 0 ? 0.12 + 0.30 * this.c.rain : 0; this.snow = this.c.snowfall > 0 ? 0.85 : 0; this.flash = []; this.lightning = 0; this.compute(); } }
  get rain() { return this.c.rain * (1 - (this.cold || 0)); } get snowfall() { return clamp(this.c.snowfall + this.c.rain * 0.9 * (this.cold || 0)); } get isNight() { return this.sunDir[1] < -0.07; }
  update(dt, camPos, biome) {
    dt = Math.min(dt || 0, 0.25); this.time += dt; if (!this.paused) { const t = this.timeOfDay + dt * 24 / this.dayLength; if (t >= 24) this.day++; this.timeOfDay = t % 24; }
    // rain falls as snow where it is cold
    if (!biome && camPos) { const jump = camPos && this.lastPos && Math.hypot(camPos[0] - this.lastPos[0], camPos[2] - this.lastPos[2]) > 100; if (camPos) this.lastPos = [...camPos]; if (jump || !(this.time < this.bioT)) { if (jump) this.humid = this.cold = undefined; this.bioT = this.time + 2; try { this.bio = globalThis.__vx?.world?.biomeAt?.(Math.floor(camPos[0]), Math.floor(camPos[2])); } catch {} } biome = this.bio; } const co = biome && biome.temperature < 3 ? 1 : 0; this.cold = this.cold === undefined ? co : mix(this.cold, co, 1 - Math.exp(-dt / 6)); const hu = biome ? smooth(0.42, 0.72, biome.humidity) : 0.5; this.humid = this.humid === undefined ? hu : mix(this.humid, hu, 1 - Math.exp(-dt / 6)); // damp forest air shows the sun's rays
    if (this.auto && !this.paused) { this.timer -= dt; if (this.timer <= 0) { const L = NEXT[this.weather]; let n = L[Math.floor(this.rand() * L.length)]; const cold = biome && biome.temperature !== undefined && biome.temperature < 3; if (cold && (n === 'rain' || n === 'storm')) n = 'snow'; if (biome && biome.humidity < 0.2 && n === 'rain' && this.rand() < 0.7) n = 'cloudy'; this.setWeather(n); } }
    const T = WEATHER[this.weather], k = 1 - Math.exp(-dt / 22), kp = 1 - Math.exp(-dt / 9), c = this.c; for (const n in T) c[n] += (T[n] - c[n]) * ((n === 'rain' || n === 'snowfall') ? kp : k);
    if (c.rain > 0.02 && c.cover < 0.75) c.rain *= Math.exp(-dt / 3);
    const day = smooth(0, 0.5, this.sunDir[1]); this.wetness = clamp(this.wetness + dt * (this.rain > 0.05 ? this.rain / 25 : -(0.35 + 0.9 * day) / 160)); this.puddle = clamp(this.puddle + dt * (this.rain > 0.05 ? (this.puddle < 0.45 ? this.rain / 200 : 0) : -(0.3 + day) / 420));
    this.snow = clamp(this.snow + dt * (this.snowfall > 0.05 ? this.snowfall / 90 : -(0.15 + day) / 500)); if (this.rain > 0.1) this.snow = clamp(this.snow - dt * this.rain / 60);
    const t = this.time; this.gust = clamp(0.32 + 0.26 * Math.sin(t * 0.37 + 1.3 * Math.sin(t * 0.113)) + 0.2 * Math.sin(t * 1.13 + 2 * Math.sin(t * 0.21)) + 0.1 * Math.sin(t * 2.9)); this.windAng = 0.6 + 0.5 * Math.sin(t * 0.0071) + 0.12 * Math.sin(t * 0.083);
    const w = c.wind, dx = Math.cos(this.windAng), dz = Math.sin(this.windAng); this.cloudOff[0] += dx * (6 + w * 1.6) * dt; this.cloudOff[1] += dz * (6 + w * 1.6) * dt; this.windOff[0] += dx * w * dt; this.windOff[1] += dz * w * dt;
    // a rainbow stands for a few minutes when the sun breaks through after rain
    this.shower = clamp((this.shower || 0) + dt * (c.rain > 0.2 ? 0.05 : -1 / 170)); const e = this.sunDir[1]; this.rainbow = this.shower * (1 - smooth(0.62, 0.86, c.cover)) * smooth(0.03, 0.12, e) * (1 - smooth(0.60, 0.68, e));
    this.updateLightning(dt, camPos); this.compute();
  }
  updateLightning(dt, camPos) {
    if (this.c.storm > 0.6) { this.nextFlash -= dt; if (this.nextFlash <= 0) { this.nextFlash = 3 + this.rand() * 11; const a = this.rand() * TAU, d = 700 + this.rand() * 3800; this.lightPos = [(camPos?.[0] || 0) + Math.cos(a) * d, (camPos?.[2] || 0) + Math.sin(a) * d]; const n = 2 + Math.floor(this.rand() * 4); let t = 0; this.flash = []; for (let i = 0; i < n; i++) { this.flash.push({ t, a: (0.35 + 0.65 * this.rand()) * (1 - i * 0.12) }); t += 0.04 + this.rand() * 0.13; } this.flashT = 0; this.flashD = d; this.onLightning?.({ distance: d, x: this.lightPos[0], z: this.lightPos[1], strength: this.flash[0].a, delay: d / 340 }); } }
    let L = 0; if (this.flash.length) { this.flashT += dt; for (const f of this.flash) { const u = this.flashT - f.t; if (u >= 0) L += f.a * Math.exp(-u / 0.055); } if (this.flashT > 1.5) this.flash = []; } if (this.holdFlash) { L = this.holdFlash; this.lightPos = this.holdPos; } this.lightning = clamp(L);
  }
  compute() {
    const c = this.c, H = (this.timeOfDay - 12) / 12 * Math.PI; const s = this.sunDir = sunDirAt(this.timeOfDay); this.moonPhase = (this.moonPhase0 + (this.day + this.timeOfDay / 24) / 14) % 1;
    const Hm = H - TAU * this.moonPhase, dec = 0.13; this.moonDir = [-Math.sin(Hm) * Math.cos(dec), Math.cos(Hm) * Math.cos(dec) * Math.cos(LAT) + Math.sin(dec) * Math.sin(LAT), Math.cos(Hm) * Math.cos(dec) * Math.sin(LAT) - Math.sin(dec) * Math.cos(LAT)];
    const mie = c.mie; this.mieScale = mie; this.sunUp = smooth(-0.012, 0.02, s[1]); const Ts = sunTransmittance(s[1], 0.1, mie); this.sunColor = Ts.map((v, k) => v * SUN_E[k] * this.sunUp);
    const m = this.moonDir, frac = 0.5 - 0.5 * Math.cos(TAU * this.moonPhase); this.moonE = 0.040 * Math.pow(frac, 1.7) + 0.0006; const Tm = sunTransmittance(m[1], 0.1, mie), mUp = smooth(-0.01, 0.10, m[1]); const MC = [1.0, 0.97, 0.93]; this.moonTOA = MC.map(v => v * this.moonE); this.moonColor = Tm.map((v, k) => v * MC[k] * this.moonE * mUp);
    const el = Math.asin(s[1]); // sun hands over to the moon while both are zero
    if (el > -0.055) { this.keyDir = s; this.keyColor = this.sunColor; this.keyIsSun = true; } else { const f = smooth(-0.075, -0.135, el); this.keyDir = m; this.keyColor = this.moonColor.map(v => v * f); this.keyIsSun = false; }
    this.starVis = smooth(-0.10, -0.26, el); const h = this.timeOfDay, dawn = Math.exp(-Math.pow((h - 6.7) / 1.25, 2)) + 0.35 * Math.exp(-Math.pow((h - 19) / 1.5, 2)) + 0.14 * (h < 5 || h > 21 ? 1 : 0); this.mist = clamp((c.mist * dawn - 0.10) / 0.9, 0, 1); if (this.weather === 'mist') this.mist = Math.max(this.mist, 0.8 * clamp(c.mist));
  }
  fill(F) {
    const c = this.c; F.set('sunDir', this.sunDir).set('sunAngle', 0.00465).set('sunColor', this.sunColor).set('sunUp', this.sunUp).set('moonDir', this.moonDir).set('moonPhase', this.moonPhase).set('moonColor', this.moonColor).set('starVis', this.starVis);
    F.set('keyDir', this.keyDir).set('keyAngle', this.keyIsSun ? 0.00465 : 0.0055).set('keyColor', this.keyColor).set('cloudShadowScale', this.cloudShadowScale).set('windDir', [Math.cos(this.windAng), Math.sin(this.windAng)]).set('windSpeed', c.wind * (0.75 + 0.6 * this.gust)).set('gust', this.gust);
    F.set('wetness', this.wetness).set('puddle', this.puddle).set('snow', this.snow).set('rain', clamp(this.rain)).set('cloudCover', c.cover).set('fogDensity', c.fog).set('mist', this.mist).set('lightning', this.lightning).set('seaLevel', 64.88);
    const y = F.v.camPos?.[1]; if (F.v.underwater && y > 64.85 && y < 65) F.set('underwater', 0); // the surface sits 12 cm below the top of its block
  }
  save() { return { timeOfDay: this.timeOfDay, day: this.day, weather: this.weather, c: { ...this.c }, wetness: this.wetness, puddle: this.puddle, snow: this.snow }; }
  load(o) { if (!o) return; Object.assign(this, { timeOfDay: o.timeOfDay ?? 9, day: o.day ?? 0, weather: o.weather ?? 'fair', wetness: o.wetness ?? 0, puddle: o.puddle ?? 0, snow: o.snow ?? 0 }); if (o.c) this.c = { ...WEATHER[this.weather], ...o.c }; this.compute(); }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
