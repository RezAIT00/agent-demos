// ---------- THE PROGRAM. This text is the universe. It is executed for real; the picture only ever sees what comes out.
const FILM_LINES = ['camera.roll = 0', 'fps = 60', 'resolution = 1080', 'textures = on', 'colors = on', 'shadows = on', 'gravity = 9.8', 'solid = yes'];
// the words this universe knows. Anything else evaluates to an Unknown.
const WORDS = { on: true, off: false, yes: true, no: false, deep: 'deep', red: 'red', blue: 'blue', glue: 'glue', gold: 'gold', white: 'white' };
const unknown = w => ({ unknown: w });
function execute(source) { // each complete line (one that ends in a newline) is a statement; an unfinished line has not run yet
  const out = { camera: {}, errors: [] }, lines = source.split('\n'); lines.pop();
  const env = new Proxy(out, { has: () => true, get: (o, k) => k === Symbol.unscopables ? undefined : k in o ? o[k] : Object.hasOwn(WORDS, k) ? WORDS[k] : unknown(String(k)) });
  for (const line of lines) { try { new Function('env', 'with (env) { ' + line + '\n }')(env); } catch (e) { out.errors.push(line); } }
  return out;
}
const _ran = new Map(), run = src => { let v = _ran.get(src); if (!v) _ran.set(src, v = execute(src)); return v; };
// ---------- the edit log: every keystroke of the film, with its time. Nothing else may change the program.
// A document is an ordered list of lines {id, text, done}. done = it has its newline.
const EDITS = [];
const edit = (t, op, id, a = {}) => EDITS.push({ t, op, id, ...a });
function typeLine(id, text, t0, t1, enter, o = {}) { edit(o.born ?? t0, 'new', id, { after: o.after }); for (let i = 0; i < text.length; i++) { const t = o.times ? o.times[i] : mix(t0, t1, text.length < 2 ? 0 : i / (text.length - 1)); edit(t, 'ins', id, { at: i, ch: text[i], key: 1 }); } if (enter !== null) edit(enter, 'enter', id, { key: 1 }); }
const T = { sea: .5, mountains: 2.5, city: 4, bridge: 5.5, boats: 7, glue: 9, rip: 19.5, undo: 25, jam: 27, snap: 28, comment: 29, uncomment: 32, goats: 33, fountains: 35.5, roll: 38, rollfix: 39.1, fps: 39.5, fpsfix: 40.7, res: 41, resfix: 42.2, bridgeFall: 42.5, bridgeOff: 43.7, lue: 45.5, snapB: 46, tex: 48, col: 49, shad: 49.75, grav: 50.5, solid: 51.25, void: 52.5, home: 54, blue: 55.5, ship: 65, END: 68 };
{
  FILM_LINES.forEach((s, i) => { edit(-20 + i * .1, 'new', 'f' + i); edit(-20 + i * .1 + .01, 'set', 'f' + i, { text: s }); edit(-20 + i * .1 + .02, 'enter', 'f' + i); });
  typeLine('sea', 'sea = deep', 0, 0, T.sea, { born: -1, times: [-.9, -.8, -.7, -.6, -.5, -.4, .04, .14, .24, .34] });
  typeLine('mountains', 'mountains = 9', 1.3, 2.3, T.mountains);
  typeLine('city', 'city = 400', 3.1, 3.82, T.city);
  typeLine('bridge', 'bridge = red', 4.6, 5.34, T.bridge);
  typeLine('boats', 'boats = 12', 6.1, 6.82, T.boats);
  typeLine('sky', 'sky = glue', 7.5, 8.7, T.glue, { times: [7.5, 7.6, 7.7, 7.8, 7.9, 8.0, 8.25, 8.4, 8.55, 8.7] });
  // ---- the panic
  edit(T.comment - .12, 'ins', 'sky', { at: 0, ch: '/', key: 1 }); edit(T.comment, 'ins', 'sky', { at: 1, ch: '/', key: 1 });
  edit(T.uncomment - .14, 'del', 'sky', { at: 1, key: 1 }); edit(T.uncomment, 'del', 'sky', { at: 0, key: 1 });
  edit(T.goats, 'rep', 'boats', { at: 0, ch: 'g', key: 1 });
  edit(T.fountains, 'rep', 'mountains', { at: 0, ch: 'f', key: 1 });
  edit(T.roll, 'ins', 'f0', { at: 14, ch: '9', key: 1 }); edit(T.rollfix, 'del', 'f0', { at: 15, key: 1 });
  edit(T.fps, 'del', 'f1', { at: 7, key: 1 }); edit(T.fpsfix, 'ins', 'f1', { at: 7, ch: '0', key: 1 });
  edit(T.res, 'del', 'f2', { at: 16, key: 1 }); edit(T.resfix, 'ins', 'f2', { at: 16, ch: '0', key: 1 });
  edit(T.bridgeOff, 'drop', 'bridge');
  edit(T.lue, 'del', 'sky', { at: 6, key: 1 });
  edit(T.tex, 'drop', 'f3'); edit(T.col, 'drop', 'f4'); edit(T.shad, 'drop', 'f5'); edit(T.grav, 'drop', 'f6'); edit(T.solid, 'drop', 'f7');
  edit(T.void, 'drop', 'city'); edit(T.void + .1, 'drop', 'mountains'); edit(T.void + .2, 'drop', 'sea'); edit(T.void + .3, 'drop', 'boats');
  edit(T.blue, 'ins', 'sky', { at: 6, ch: 'b', key: 1 }); // the cap lands at T.home; the press, and the letter, come at T.blue
  // everything comes back with the blue: the dropped lines are put back where they were
  const back = [['sea', 'sea = deep'], ['mountains', 'mountains = 9'], ['city', 'city = 400'], ['bridge', 'bridge = red'], ['boats', 'boats = 11'], ['goat', 'goats = 1'], ['f3', 'textures = on'], ['f4', 'colors = on'], ['f5', 'shadows = on'], ['f6', 'gravity = 9.8'], ['f7', 'solid = yes']];
  back.forEach(([id, s], i) => edit(T.blue + 1e-5 + i * 1e-4, 'put', id, { before: 'sky', text: s })); // whole lines at once: a half-placed line would run into the sky's
  edit(T.blue + .002, 'set', 'f0', { text: 'camera.roll = 0' });
  typeLine('ship', '// ship it', T.ship, T.ship + .9, null, { born: 61.8, times: [0, .12, .3, .42, .5, .58, .66, .78, .86, .96].map(x => T.ship + x) });
}
EDITS.sort((a, b) => a.t - b.t);
// ---------- history: replay the log once, keep a snapshot after every edit
function replay(edits) {
  const snaps = [{ t: -1e9, doc: [], src: '', val: run('') }]; let doc = [];
  for (const e of edits) {
    doc = doc.map(l => ({ ...l, born: l.born.slice() })); const l = doc.find(x => x.id === e.id);
    if (e.op === 'new') { const n = { id: e.id, text: '', done: false, born: [], t0: e.t, back: e.back }; const i = e.before ? doc.findIndex(x => x.id === e.before) : doc.length; doc.splice(i < 0 ? doc.length : i, 0, n); }
    else if (e.op === 'put') { const n = { id: e.id, text: e.text, done: true, born: [...e.text].map(() => e.t), t0: e.t, entered: e.t, back: 1, caret: e.text.length }, i = doc.findIndex(x => x.id === e.before); doc.splice(i < 0 ? doc.length : i, 0, n); }
    else if (e.op === 'ins') { l.text = l.text.slice(0, e.at) + e.ch + l.text.slice(e.at); l.born.splice(e.at, 0, e.t); l.edit = e.t; l.caret = e.at + 1; }
    else if (e.op === 'del') { l.text = l.text.slice(0, e.at) + l.text.slice(e.at + 1); l.born.splice(e.at, 1); l.edit = e.t; l.caret = e.at; }
    else if (e.op === 'rep') { l.text = l.text.slice(0, e.at) + e.ch + l.text.slice(e.at + 1); l.born[e.at] = e.t; l.edit = e.t; l.caret = e.at + 1; }
    else if (e.op === 'set') { l.text = e.text; l.born = [...e.text].map(() => e.t); l.caret = e.text.length; }
    else if (e.op === 'enter') { l.done = true; l.entered = e.t; }
    else if (e.op === 'drop') doc = doc.filter(x => x.id !== e.id);
    const src = doc.map(x => x.text + (x.done ? '\n' : '')).join(''); snaps.push({ t: e.t, doc, src, val: run(src), e });
  }
  return snaps;
}
// Undo does not add an edit: it runs history backwards, jams, then snaps back to the present.
const UNDO_H = 9.62; // the last moment everything was perfect
const histTime = t => t < T.undo ? t : t < T.jam ? mix(T.undo, UNDO_H, ss(T.undo, T.jam, t) * .35 + .65 * Math.pow((t - T.undo) / (T.jam - T.undo), .8))
  : t < T.snap - .14 ? UNDO_H + .3 * Math.abs(Math.sin((t - T.jam) * 23)) * lin(T.jam, T.jam + .12, t) : t < T.snap ? mix(UNDO_H + .1, T.snap, easeIn((t - T.snap + .14) / .14, 2)) : t;
let SNAPS = replay(EDITS);
function snapAt(h) { let a = 0, b = SNAPS.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (SNAPS[m].t <= h) a = m; else b = m - 1; } return SNAPS[a]; }
const kindOf = v => v === undefined ? 'none' : v && typeof v === 'object' && v.unknown ? 'unknown' : v;
// value of one name at history time h, the value before it, and how long it has held
function track(name, h) {
  let i = SNAPS.length - 1; while (i > 0 && SNAPS[i].t > h) i--;
  const get = s => name === 'camera.roll' ? s.val.camera.roll : s.val[name], k = kindOf(get(SNAPS[i])); let j = i; while (j > 0 && kindOf(get(SNAPS[j - 1])) === k) j--;
  return { val: get(SNAPS[i]), kind: k, prev: j > 0 ? kindOf(get(SNAPS[j - 1])) : 'none', prevVal: j > 0 ? get(SNAPS[j - 1]) : undefined, since: h - SNAPS[j].t, at: SNAPS[j].t };
}
function held(name, kind, h) { // total time up to h that name has had this value
  let s = 0; for (let i = 0; i < SNAPS.length && SNAPS[i].t <= h; i++) if (kindOf(SNAPS[i].val[name]) === kind) s += Math.min(h, i + 1 < SNAPS.length ? SNAPS[i + 1].t : 1e9) - SNAPS[i].t; return s;
}
