// The page itself: a 4:5 frame in the middle of the window, a thin loading ring, one soft play
// button and a few unlabelled controls. Nothing here has a word, a number, a title or a tooltip.

const CSS = `
html,body{background:#050407;-webkit-user-select:none;user-select:none;touch-action:none}
.frame{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100vw,80vh);height:min(125vw,100vh)}
.frame canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .5s;touch-action:none;outline:none}
.shown canvas{opacity:1}
.layer{position:absolute;inset:0;pointer-events:none}
.ring{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;
 border:1.5px solid rgba(255,238,214,.14);border-top-color:rgba(255,238,214,.85);box-sizing:border-box;
 animation:turn 1.1s linear infinite;will-change:transform}
@keyframes turn{to{transform:rotate(360deg)}}
button{all:unset;box-sizing:border-box;cursor:pointer;pointer-events:auto;display:grid;place-items:center;border-radius:50%;
 -webkit-tap-highlight-color:transparent}
button:focus-visible{outline:1.5px solid rgba(255,238,214,.8);outline-offset:2px}
.play{position:absolute;left:50%;top:50%;width:88px;height:88px;margin:-44px;background:rgba(16,10,20,.38);
 border:1px solid rgba(255,240,220,.35);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:transform .25s,background .25s}
.play:hover{transform:scale(1.06);background:rgba(16,10,20,.55)}
.bar{position:absolute;left:50%;bottom:2.4%;transform:translateX(-50%);display:flex;gap:14px;align-items:center;
 padding:7px 12px;border-radius:40px;background:rgba(12,8,16,.34);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
 transition:opacity .4s;pointer-events:auto}
.bar button{width:46px;height:46px;color:rgba(255,238,214,.72);transition:color .15s,background .15s}
.bar button:hover{color:#fff;background:rgba(255,238,214,.1)}
.bar button.on{color:#ffc266;background:rgba(255,180,80,.18)}
.dial{touch-action:none;cursor:ns-resize}
.corner{position:absolute;right:3%;bottom:2.4%;width:46px;height:46px;color:rgba(255,238,214,.7);
 background:rgba(12,8,16,.34);transition:opacity .5s}
.off{opacity:0!important;pointer-events:none!important}
.off *{pointer-events:none!important}
.gone{display:none!important}
.still{cursor:none}
`;

const svg = (body, size = 30) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  play: '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M11 7.5 L27.5 17 L11 26.5 Z" fill="rgba(255,244,230,.92)" stroke="rgba(255,244,230,.92)" stroke-width="2.4" stroke-linejoin="round"/></svg>',
  // strings with every felt lifted clear, over the right-hand pedal
  sustain: svg('<path d="M8 3v15M16 3v15M24 3v15" opacity=".5"/><path d="M5.5 7.5h5M13.5 7.5h5M21.5 7.5h5" stroke-width="3.2"/><path d="M13 22h6l1.8 5.2a2 2 0 0 1-1.9 2.8h-5.8a2 2 0 0 1-1.9-2.8z"/>'),
  // a hammer moved aside under its three strings
  soft: svg('<path d="M8 3v11M16 3v11M24 3v11" opacity=".5"/><path d="M17 15.5c4 0 6 2.4 6 5.4h-12c0-3 2-5.4 6-5.4zM17 21v4"/><path d="M5 28.5h14M8.5 25.5l-3.500 3 3.500 3"/>'),
  replay: svg('<path d="M8.4 11.2A9.2 9.2 0 1 1 6.8 17"/><path d="M7.6 5.4v6.4h6.4"/>'),
  orbit: svg('<ellipse cx="16" cy="16" rx="13" ry="5.4" transform="rotate(-18 16 16)"/><circle cx="16" cy="16" r="4.2" fill="currentColor" stroke="none"/>'),
};

/** The slow-motion dial: a knob whose pointer and arc show how far time is stretched (0..1). */
function dialIcon(u) {
  const a = (-135 + 270 * u) * (Math.PI / 180);
  const at = (r, ang) => [16 + r * Math.sin(ang), 16 - r * Math.cos(ang)].map((v) => v.toFixed(2)).join(' ');
  const from = (-135 * Math.PI) / 180;
  const to = (135 * Math.PI) / 180;
  const arc = u > 0.001 ? `<path d="M${at(13.4, from)}A13.4 13.4 0 ${270 * u > 180 ? 1 : 0} 1 ${at(13.4, a)}" stroke="#ffc266" stroke-width="2.4"/>` : '';
  return svg(`<path d="M${at(13.4, from)}A13.4 13.4 0 1 1 ${at(13.4, to)}" opacity=".35"/>${arc}<circle cx="16" cy="16" r="8.4"/><path d="M${at(2.5, a)}L${at(8, a)}" stroke-width="2.4"/>`, 34);
}

export function createUI() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const el = (tag, className, html) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (html) e.innerHTML = html;
    return e;
  };
  const frame = el('div', 'frame');
  const canvas = el('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  canvas.tabIndex = 0;
  const layer = el('div', 'layer');
  const ring = el('div', 'ring');
  const play = el('button', 'play gone', ICONS.play);
  play.dataset.act = 'play';
  const bar = el('div', 'bar off');
  const button = (act, html, extra = '') => {
    const b = el('button', extra, html);
    b.dataset.act = act;
    bar.appendChild(b);
    return b;
  };
  const sustain = button('sustain', ICONS.sustain);
  const soft = button('soft', ICONS.soft);
  const dial = button('dial', dialIcon(0), 'dial');
  const replay = button('replay', ICONS.replay);
  const explore = el('button', 'corner off', ICONS.orbit);
  explore.dataset.act = 'explore';

  layer.append(ring, play, bar, explore);
  frame.append(canvas, layer);
  document.body.appendChild(frame);
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    frame,
    canvas,
    play,
    sustain,
    soft,
    dial,
    replay,
    explore,
    bar,
    setDial(u) {
      dial.innerHTML = dialIcon(u);
    },
    /** 'loading' | 'idle' | 'film' | 'explore' */
    setState(state) {
      frame.classList.toggle('shown', state !== 'loading');
      ring.classList.toggle('gone', state !== 'loading');
      play.classList.toggle('gone', state !== 'idle');
      bar.classList.toggle('off', state !== 'explore');
      if (state !== 'film') explore.classList.add('off');
      canvas.classList.toggle('still', false);
    },
  };
}
