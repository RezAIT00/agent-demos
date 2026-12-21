/* The loose fibres of a zipper's tape are far thinner than a pixel from a few metres on. Drawn at their true width they break up into dots,
 * so from there on fewer of them are drawn, each just wide enough to stay a line: the same amount of fluff in all. */
export function fineFibres(W, build, closedOnly = false) {
  const own = Object.prototype.hasOwnProperty.call(W, 'material'), mk = W.material, cut = closedOnly ? 'iT.x<uZs.x+.2||' : ''; let n = 0;
  W.material = o => { if (/:fibre$/.test(o.name)) o = { ...o, vert: o.vert.replace(/float r=([\d.e-]+)\*\(1\.-\.75\*t\);/, (a, r) => { n++; return `${a} { float rm=.42*length(zipPos(iT.xy)-uCam)*uView.z,kp=.625*${r}/max(rm,1e-9); if(${cut}fract(iT.z*61.7+iT.w*17.3)>kp){ p=vec3(0.,-1e4,0.); n=vec3(0.,1.,0.); return; } r=max(r,rm*min(1.,2.5-2.5*t+.4)); }`; }) }; return mk.call(W, o); };
  const z = build(); if (own) W.material = mk; else delete W.material; if (n !== 1) console.warn('fineFibres: the fibre shader has changed, nothing done'); return z;
}
