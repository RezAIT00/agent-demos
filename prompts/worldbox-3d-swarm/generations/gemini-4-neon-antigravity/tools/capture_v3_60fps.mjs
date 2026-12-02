import { spawn } from 'child_process';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';

const DRY_RUN = process.argv.includes('--dry-run');
const FPS = 60;
const DT = 1 / FPS;
const TOTAL_FRAMES = 1464; // 24.40s exact at 60.000 FPS

const OUTPUT_MP4 =
  'C:\\Users\\rdp\\.t3\\scratch\\2026-12-02-what-s-that-game-where-6e261cfd\\worldbox-3d-v3-showcase-60fps.mp4';
const SCRATCH_DIR =
  'C:\\Users\\rdp\\.t3\\userdata\\providers\\antigravity\\ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32\\antigravity-acp\\brain\\63398895-170a-47bd-9d3c-cb10cbad9a8f\\scratch';
const DRY_DIR = join(SCRATCH_DIR, 'v3_dryrun');
const PROFILE_DIR = 'C:\\Users\\rdp\\.t3\\scratch\\edge-v3-60fps-profile';

const DRY_FRAMES = new Set([60, 270, 420, 520, 630, 810, 960, 1230, 1430]);

function buildChoreoBootstrap() {
  return `(() => {
    const wb = window.__WORLDBOX__;
    const cam = window.__CAM_CTRL__;
    const hud = window.__HUD__;
    const canvas = document.querySelector('#canvas-host canvas');
    const rect = canvas.getBoundingClientRect();

    // Dismiss controls hint pill cleanly
    const pillClose = document.querySelector('.wb-controls-pill button, .wb-controls-close');
    if (pillClose) pillClose.click();

    // Pre-grow towns so cobblestone streets, lanterns, cottages, farms, and watchtowers are lush at t=0
    wb.updateRenderSettings({ timeMode: 'day', showBorders: true, showLabels: true });
    const sim = wb.getSim();
    for (let i = 0; i < 230; i++) {
      sim.update(0.1);
    }
    wb.setSelection(null);
    wb.setActivePower('inspect');
    wb.setSpeed(1);
    wb.resetCamera();
    for (let i = 0; i < 45; i++) window.__STEP_FRAME__(1 / 60);

    // Pick Kingdom A as the kingdom with the most open, cliff-free sunlit meadow capital!
    const world = wb.getWorld();
    const aliveK = Array.from(sim.kingdoms.values()).filter((k) => k.alive && k.capitalVillageId);
    const cliffScore = (k) => {
      const v = sim.villages.get(k.capitalVillageId);
      if (!v) return 999;
      const baseH = world.getInterpolatedY(v.centerX, v.centerZ);
      let maxExcess = 0;
      for (let dz = -11; dz <= 11; dz += 2) {
        for (let dx = -11; dx <= 11; dx += 2) {
          const gx = Math.round(v.centerX + dx);
          const gz = Math.round(v.centerZ + dz);
          if (!world.inBounds(gx, gz)) continue;
          const excess = world.getInterpolatedY(gx, gz) - baseH;
          if (excess > maxExcess) maxExcess = excess;
        }
      }
      return maxExcess - (v.buildingIds.length * 0.15);
    };
    aliveK.sort((a, b) => cliffScore(a) - cliffScore(b));

    const kA = aliveK[0];
    const kB =
      aliveK.find((k) => k.id !== kA.id && (k.race === 'orc' || k.race === 'dwarf')) ||
      aliveK.find((k) => k.id !== kA.id) ||
      aliveK[0];

    const capA = sim.villages.get(kA.capitalVillageId);
    const capAx = capA ? capA.centerX : 48;
    const capAz = capA ? capA.centerZ : 48;

    const tapCanvas = (nx, ny) => {
      const cx = rect.left + nx * rect.width;
      const cy = rect.top + ny * rect.height;
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: cx, clientY: cy, button: 0, buttons: 0, pointerId: 1 }));
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: cx, clientY: cy, button: 0, buttons: 1, pointerId: 1 }));
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: cx, clientY: cy, button: 0, buttons: 0, pointerId: 1 }));
    };

    const toggleHideHud = () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', key: 'h', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyH', key: 'h', bubbles: true }));
    };

    const smoothOrbit = (frame, startF, endF, peakRadPerSec) => {
      if (frame < startF || frame > endF) return;
      const u = (frame - startF) / Math.max(1, endF - startF);
      // Smooth sine bell envelope for zero abrupt start/stop jerk
      const env = Math.sin(u * Math.PI);
      const ease = 0.25 + 0.75 * env;
      cam.addDesiredOrbit(peakRadPerSec * ease * (1 / 60));
    };

    window.__V3_STATE__ = {
      kAId: kA.id,
      kAName: kA.name,
      kBId: kB.id,
      kBName: kB.name,
      capAx,
      capAz,
      battleX: capAx,
      battleZ: capAz,
      hudHidden: false,
    };

    window.__V3_TICK__ = (frame) => {
      const S = window.__V3_STATE__;

      // === BEAT 1 (0 - 167, 0.0 - 2.8s): Sunlit overview smooth sweep ===
      if (frame === 0) {
        wb.updateRenderSettings({ timeMode: 'day', showBorders: true, showLabels: true });
        wb.setSpeed(1);
      }
      smoothOrbit(frame, 0, 165, 0.34);

      // === BEAT 2 (168 - 371, 2.8 - 6.2s): Swoop down into Eye-Level Street View ===
      if (frame === 168) {
        wb.setSpeed(2);
        wb.focusOn(S.capAx, S.capAz, 9.2);
      }
      smoothOrbit(frame, 195, 370, 0.22);

      // === BEAT 3 (372 - 683, 6.2 - 11.4s): Live Civilization Customizer + God-Like Ascension ===
      if (frame === 372) {
        wb.setSpeed(1);
        wb.focusOn(S.capAx, S.capAz, 11.4);
        hud.openCivCustomizer(S.kAId);
      }
      if (frame === 435) {
        // One-click God-Like Society preset -> crystal beacon spire, golden halos, hexagonal arcane shields!
        wb.applyKingdomPreset(S.kAId, 'god_society');
        wb.customizeKingdomIdentity(S.kAId, 'Olympian Empire', '#eab308');
      }
      // Smoothly scroll customizer down to show the live Stat Sliders & Boost buttons!
      if (frame >= 485 && frame <= 520) {
        const scroller = document.querySelector('.wb-cust-body');
        if (scroller) {
          const u = (frame - 485) / 35;
          const easeU = u * u * (3 - 2 * u);
          scroller.scrollTop = Math.round(easeU * 380);
        }
      }
      // Smoothly animate the 3D Stature / Size slider live from 1.45x -> 2.00x (frames 520..590)
      if (frame >= 520 && frame <= 590) {
        const u = (frame - 520) / 70;
        const smoothU = u * u * (3 - 2 * u);
        const sz = Math.round((1.45 + smoothU * 0.55) * 20) / 20;
        wb.updateKingdomModifiers(S.kAId, { size: sz });
      }
      if (frame === 602) {
        // Summon towering named Demigod Champion!
        wb.boostKingdom(S.kAId, 'champion');
      }
      smoothOrbit(frame, 380, 682, 0.16);

      // === BEAT 4 (684 - 1055, 11.4 - 17.6s): Colossal Flame Titans vs Golden God-Like Demigods War! ===
      if (frame === 684) {
        // Close customizer cleanly via Escape
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape', bubbles: true }));

        // Transform rival into towering 2.15x Colossal Flame Titans w/ molten weapons!
        wb.applyKingdomPreset(S.kBId, 'titans');
        wb.toggleKingdomTrait(S.kBId, 'pyro_forged');
        wb.updateKingdomModifiers(S.kBId, { size: 2.1 });
        wb.customizeKingdomIdentity(S.kBId, undefined, '#ef4444');

        // Launch Epic War & swoop Battle Cam right onto the open meadow!
        wb.setSpeed(1);
        wb.sparkEpicWar();
        const b = sim.findActiveBattle?.();
        if (b) {
          S.battleX = b.gx;
          S.battleZ = b.gz;
          wb.focusOn(b.gx, b.gz, 12.8);
        }
      }
      if (frame === 780) {
        const b = sim.findActiveBattle?.();
        if (b) {
          S.battleX = b.gx;
          S.battleZ = b.gz;
          wb.focusOn(b.gx, b.gz, 11.4);
        }
      }
      smoothOrbit(frame, 700, 875, 0.22);

      // Shift to Golden Sunset + Cinematic Hide HUD (H) right over the glowing clash!
      if (frame === 876) {
        wb.updateRenderSettings({ timeMode: 'sunset' });
        const b = sim.findActiveBattle?.();
        if (b) {
          S.battleX = b.gx;
          S.battleZ = b.gz;
          wb.focusOn(b.gx, b.gz, 11.2);
        }
        toggleHideHud();
        S.hudHidden = true;
      }
      smoothOrbit(frame, 880, 1054, -0.24);

      // === BEAT 5 (1056 - 1307, 17.6 - 21.8s): Dragon + Lightning + Meteor + 3D Tsar Bomba! ===
      if (frame === 1056) {
        if (S.hudHidden) {
          toggleHideHud();
          S.hudHidden = false;
        }
        wb.setSpeed(1);
        wb.focusOn(S.battleX, S.battleZ, 36);
      }
      if (frame === 1090) {
        wb.setActivePower('spawn_dragon');
        tapCanvas(0.50, 0.43);
      }
      if (frame === 1110) {
        wb.setActivePower('lightning');
        tapCanvas(0.41, 0.48);
      }
      if (frame === 1126) {
        tapCanvas(0.57, 0.47);
      }
      if (frame === 1146) {
        wb.setActivePower('meteor');
        tapCanvas(0.58, 0.51);
      }
      if (frame === 1170) {
        wb.setActivePower('nuke');
        tapCanvas(0.47, 0.49);
        canvas.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
      }
      smoothOrbit(frame, 1070, 1306, 0.24);

      // === BEAT 6 (1308 - 1463, 21.8 - 24.4s): 3D Rain Clouds & Moonlit Nightfall Outro ===
      if (frame === 1308) {
        wb.setActivePower('rain');
        tapCanvas(0.47, 0.49);
      }
      if (frame === 1320) {
        tapCanvas(0.56, 0.50);
        canvas.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
      }
      if (frame === 1332) {
        wb.updateRenderSettings({ timeMode: 'night' });
        wb.resetCamera();
      }
      smoothOrbit(frame, 1334, 1463, 0.22);

      // Step EXACT 1/60s deterministic frame!
      window.__STEP_FRAME__(1 / 60);
    };

    return window.__V3_STATE__;
  })()`;
}

async function main() {
  mkdirSync(SCRATCH_DIR, { recursive: true });
  if (DRY_RUN) mkdirSync(DRY_DIR, { recursive: true });

  const edge = spawn(
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    [
      '--headless=new',
      '--remote-debugging-port=9237',
      '--window-size=1280,720',
      '--force-device-scale-factor=1',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      `--user-data-dir=${PROFILE_DIR}`,
      'http://127.0.0.1:5173/?capture=1',
    ],
    { stdio: 'ignore' },
  );

  let ffmpegProc = null;

  try {
    let target;
    for (let i = 0; i < 45; i++) {
      try {
        const r = await fetch('http://127.0.0.1:9237/json');
        const list = await r.json();
        target = list.find((t) => t.type === 'page');
        if (target) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 200));
    }
    if (!target) throw new Error('Edge CDP target not found');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));

    let msgId = 1;
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const cid = msgId++;
        const fn = (e) => {
          const m = JSON.parse(e.data);
          if (m.id === cid) {
            ws.removeEventListener('message', fn);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
          }
        };
        ws.addEventListener('message', fn);
        ws.send(JSON.stringify({ id: cid, method, params }));
      });

    await send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Wait for __WORLDBOX__ + __STEP_FRAME__ ready
    for (let i = 0; i < 40; i++) {
      const check = await send('Runtime.evaluate', {
        returnByValue: true,
        expression: 'Boolean(window.__WORLDBOX__ && window.__STEP_FRAME__ && window.__HUD__)',
      });
      if (check.result?.value) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    const bootRes = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: buildChoreoBootstrap(),
    });
    console.log('Bootstrapped:', JSON.stringify(bootRes.result?.value));

    if (!DRY_RUN) {
      ffmpegProc = spawn(
        'ffmpeg',
        [
          '-y',
          '-f', 'image2pipe',
          '-vcodec', 'mjpeg',
          '-framerate', String(FPS),
          '-i', '-',
          '-vf', 'scale=1280:720:in_range=full:out_range=tv:flags=lanczos,format=yuv420p',
          '-c:v', 'libx264',
          '-profile:v', 'high',
          '-level', '4.2',
          '-pix_fmt', 'yuv420p',
          '-color_range', 'tv',
          '-colorspace', 'bt709',
          '-color_primaries', 'bt709',
          '-color_trc', 'bt709',
          '-crf', '18',
          '-maxrate', '6M',
          '-bufsize', '12M',
          '-preset', 'slow',
          '-movflags', '+faststart',
          '-an',
          OUTPUT_MP4,
        ],
        { stdio: ['pipe', 'ignore', 'pipe'] },
      );
      ffmpegProc.stderr.on('data', () => {});
    }

    const tStart = performance.now();
    let dryIdx = 0;

    for (let f = 0; f < TOTAL_FRAMES; f++) {
      await send('Runtime.evaluate', { expression: `window.__V3_TICK__(${f});` });

      if (DRY_RUN) {
        if (DRY_FRAMES.has(f)) {
          const shot = await send('Page.captureScreenshot', {
            format: 'jpeg',
            quality: 90,
            optimizeForSpeed: true,
          });
          const buf = Buffer.from(shot.data, 'base64');
          writeFileSync(join(DRY_DIR, `dry_${String(++dryIdx).padStart(2, '0')}_f${f}.jpg`), buf);
        }
      } else {
        const shot = await send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 94,
          optimizeForSpeed: true,
        });
        const buf = Buffer.from(shot.data, 'base64');
        const ok = ffmpegProc.stdin.write(buf);
        if (!ok) {
          await new Promise((r) => ffmpegProc.stdin.once('drain', r));
        }
        if ((f + 1) % 240 === 0 || f === TOTAL_FRAMES - 1) {
          const sec = ((performance.now() - tStart) / 1000).toFixed(1);
          console.log(`Captured ${f + 1}/${TOTAL_FRAMES} frames (${sec}s elapsed)`);
        }
      }
    }

    if (ffmpegProc) {
      ffmpegProc.stdin.end();
      await new Promise((resolve, reject) => {
        ffmpegProc.on('close', (code) =>
          code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)),
        );
      });
    }

    const totalSec = ((performance.now() - tStart) / 1000).toFixed(1);
    console.log(DRY_RUN ? `Dry-run complete in ${totalSec}s (${dryIdx} shots)` : `60fps MP4 rendered in ${totalSec}s -> ${OUTPUT_MP4}`);
    ws.close();
  } finally {
    edge.kill();
    await new Promise((r) => setTimeout(r, 400));
    try {
      rmSync(PROFILE_DIR, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
