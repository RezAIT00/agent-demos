// Tiny DOM overlay owned by the integrator: boot/loading screen, fatal-error screen and a FALLBACK title card used only when engine.ui
// (WP-H) is missing. Everything else (HUD, menus) is WP-H's. Pure DOM/CSS, no layout work per frame.
const CSS = `
#asc-boot{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 50% 60%,#0b1430 0%,#02030a 70%);color:#cfe6ff;font:500 13px/1.4 "Segoe UI",system-ui,sans-serif;
  letter-spacing:.32em;text-transform:uppercase;transition:opacity .7s ease;user-select:none}
#asc-boot.asc-hide{opacity:0;pointer-events:none}
#asc-boot h1{margin:0 0 10px;font:200 clamp(34px,6vw,86px)/1 "Segoe UI Light","Segoe UI",system-ui,sans-serif;letter-spacing:.55em;padding-left:.55em;
  color:#eaf4ff;text-shadow:0 0 28px rgba(120,190,255,.55),0 0 80px rgba(80,140,255,.35)}
#asc-boot .sub{opacity:.62;font-size:11px;margin-bottom:34px}
#asc-boot .bar{width:min(360px,60vw);height:2px;background:rgba(160,200,255,.16);overflow:hidden;border-radius:2px}
#asc-boot .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4aa8ff,#bfe6ff);box-shadow:0 0 12px #6cc0ff;transition:width .25s ease}
#asc-boot .msg{margin-top:16px;font-size:10px;opacity:.5;min-height:14px;letter-spacing:.28em}
#asc-boot .go{margin-top:30px;font-size:12px;letter-spacing:.42em;color:#e8f6ff;opacity:0;transition:opacity .6s ease}
#asc-boot.asc-title .go{opacity:1;animation:asc-pulse 2.2s ease-in-out infinite}   /* only once the fallback title card is shown (an always-on animation overrides opacity:0) */
#asc-boot.asc-title.asc-clear{background:transparent}
#asc-boot .keys{position:absolute;bottom:26px;font-size:10px;opacity:.38;letter-spacing:.22em;text-align:center;padding:0 20px}
#asc-boot.asc-err{background:#12060a;color:#ffb4b4;letter-spacing:.04em;text-transform:none;padding:30px;text-align:left;align-items:flex-start;justify-content:flex-start;overflow:auto}
#asc-boot.asc-err pre{white-space:pre-wrap;font:12px/1.45 Consolas,monospace;color:#ffd7d7;max-width:1100px}
@keyframes asc-pulse{0%,100%{opacity:.55}50%{opacity:1}}
`;

export function createOverlay({ hidden = false } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'asc-boot';
  root.innerHTML = '<h1>ASCENDANT</h1><div class="sub">procedural galaxy &middot; seamless space to surface</div>' +
    '<div class="bar"><i></i></div><div class="msg"></div><div class="go">PRESS ENTER OR CLICK TO LAUNCH</div>' +
    '<div class="keys">W A S D thrust &middot; MOUSE steer &middot; SHIFT boost &middot; SPACE brake &middot; F fire &middot; M map &middot; U upgrades &middot; ESC pause</div>';
  if (hidden) root.style.display = 'none';
  document.body.appendChild(root);
  const bar = root.querySelector('.bar i'), msg = root.querySelector('.msg');
  let pct = 0;
  return {
    root,
    progress(p, text) { pct = Math.max(pct, Math.min(1, p)); bar.style.width = (pct * 100).toFixed(0) + '%'; if (text != null) msg.textContent = text; },
    /** Fallback title card (only used when engine.ui is missing): keeps the card, hides the loading bar. */
    title() { root.classList.add('asc-title', 'asc-clear'); root.querySelector('.bar').style.display = 'none'; msg.textContent = ''; },
    hide() { root.classList.add('asc-hide'); setTimeout(() => { root.style.display = 'none'; }, 900); },
    show() { root.style.display = ''; root.classList.remove('asc-hide'); },
    fatal(text) {
      root.className = 'asc-err'; root.style.display = '';
      root.innerHTML = '<pre>ASCENDANT failed to start\n\n' + String(text).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;')) + '</pre>';
    },
  };
}
