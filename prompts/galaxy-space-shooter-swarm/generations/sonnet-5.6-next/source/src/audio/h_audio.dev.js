// WP-H audio smoke test: inits the procedural audio, plays every effect + each music mood, records the analyser RMS (window.__audioTest).
//   node tools/shot.mjs dev/h_audio --eval "window.__audioTest" --timeout 120000
import { boot } from '../dev/boot.js';
import { installGame } from '../game/index.js';
import { installAudio } from './index.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
boot(async (engine, p) => {
  installGame(engine);
  const a = installAudio(engine);
  a.init();
  for (let i = 0; i < 60 && a.ctx.state !== 'running'; i++) await sleep(50);
  const out = (window.__audioTest = { state: a.ctx.state, sampleRate: a.ctx.sampleRate, sfx: {}, music: {} });
  const buf = new Float32Array(a.analyser.fftSize);
  let absMax = 0;
  const peak = async (ms) => { let m = 0; for (let t = 0; t < ms; t += 25) { await sleep(25); a.analyser.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { s += buf[i] * buf[i]; absMax = Math.max(absMax, Math.abs(buf[i])); } m = Math.max(m, Math.sqrt(s / buf.length)); } return +m.toFixed(4); };
  a.setMusic('calm', true); a.setVolume('music', 0);   // isolate the one-shots
  const names = ['laser', 'laser_enemy', 'missile', 'explosion', 'hit', 'shield_hit', 'shield_down', 'shield_up', 'loot', 'upgrade', 'deny', 'ui_hover', 'ui_click', 'ui_open', 'ui_close', 'ui_back', 'warp_charge', 'warp_jump', 'warp_arrive', 'touchdown', 'gear', 'alarm', 'boost', 'scan', 'player_destroyed', 'lance', 'hit_confirm'];
  out.silent = await peak(200);
  for (const n of names) { const ok = a.play(n, { size: 1.5 }); out.sfx[n] = { played: ok, rms: await peak(220) }; await sleep(260); }
  a.setVolume('music', 0.8);
  for (const m of ['space', 'atmo', 'combat', 'calm']) { a.setMusic(m); await sleep(1200); out.music[m] = await peak(1500); }
  a.setEngine(0.9, 300, true); a.setAtmo(0.8, 380, 0.6); out.engine = await peak(600);
  out.voices = a.voices; out.absPeak = +absMax.toFixed(3); out.done = true;
});

