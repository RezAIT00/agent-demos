// ===================== core: imports, settings, presets, utils =====================
import * as THREE from 'three';
const URLP = new URLSearchParams(location.search);
const CINE_HASH = location.hash === '#cinematic';
const DEMO = URLP.get('demo') === '1' || CINE_HASH;
const STORE = (() => {
  let ls = null; try { ls = window.localStorage; const k = '__t'; ls.setItem(k, '1'); ls.removeItem(k); } catch (e) { ls = null; }
  if (ls) return { get: k => ls.getItem(k), set: (k, v) => ls.setItem(k, v), persistent: true };
  let mem = {}; try { const o = JSON.parse(window.name || '{}'); if (o && o.__lithos) mem = o.data || {}; } catch (e) { }
  const flush = () => { try { window.name = JSON.stringify({ __lithos: 1, data: mem }); } catch (e) { } };
  return { get: k => (k in mem ? mem[k] : null), set: (k, v) => { mem[k] = String(v); flush(); }, persistent: false };
})();
const GAME_NAME = 'LITHOS';
const PRESETS = {
  low: { renderDist: 6, shadowRes: 1024, shadowDist: 70, texRes: 256, grass: 0.35, foliageDist: 2, ssao: 0, volSteps: 0, cloudSteps: 28, cloudRes: 0.25, pom: 0, resScale: 0.75, lodRange: 768, lights: 4, bloom: 1, ssr: 0 },
  medium: { renderDist: 9, shadowRes: 2048, shadowDist: 110, texRes: 256, grass: 0.6, foliageDist: 3, ssao: 1, volSteps: 16, cloudSteps: 40, cloudRes: 0.25, pom: 1, resScale: 1, lodRange: 1200, lights: 8, bloom: 1, ssr: 1 },
  high: { renderDist: 12, shadowRes: 2048, shadowDist: 150, texRes: 256, grass: 1.0, foliageDist: 4, ssao: 1, volSteps: 24, cloudSteps: 56, cloudRes: 0.5, pom: 1, resScale: 1, lodRange: 1800, lights: 12, bloom: 1, ssr: 1 },
  ultra: { renderDist: 16, shadowRes: 4096, shadowDist: 220, texRes: 512, grass: 1.25, foliageDist: 5, ssao: 2, volSteps: 40, cloudSteps: 96, cloudRes: 0.5, pom: 2, resScale: 1, lodRange: 2600, lights: 16, bloom: 1, ssr: 2 },
};
const SETTINGS_KEY = 'lithos.settings.v1';
const SETTINGS = Object.assign({ preset: 'high', renderDist: null, shadowQ: null, fov: 75, sens: 1.0, volume: 0.8, debug: false, seed: 20261202 }, (() => { try { return JSON.parse(STORE.get(SETTINGS_KEY) || '{}'); } catch (e) { return {}; } })());
if (DEMO) { SETTINGS.preset = 'ultra'; SETTINGS.renderDist = null; }
function Q() { const p = Object.assign({}, PRESETS[SETTINGS.preset] || PRESETS.high); if (SETTINGS.renderDist) p.renderDist = SETTINGS.renderDist; if (SETTINGS.shadowQ) p.shadowRes = SETTINGS.shadowQ; if (DEMO) { p.renderDist = 18; p.foliageDist = 6; } return p; }
let QUALITY = Q();
function saveSettings() { const s = Object.assign({}, SETTINGS); try { STORE.set(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { } }

const G = { t: 0, frame: 0, dt: 0, paused: true, mode: 'title' }; // global game state
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TMPV = [V3(), V3(), V3(), V3()];
function srgb2lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function $(s) { return document.querySelector(s); }
function el(tag, attrs, parent, html) { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === 'style') e.style.cssText = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const raf = () => new Promise(r => requestAnimationFrame(r));
function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeInOutCubic(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
