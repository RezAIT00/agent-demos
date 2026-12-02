// ---------------------------------------------------------------------------
// Running rigging and footropes. Every line starts on cloth, spar or eyebolt
// and ends on a pin or cleat; every change of direction is a block that is
// itself stropped to a spar, mast or rail.
// ---------------------------------------------------------------------------
const TRI_SAILS = [
  { id: 'foreStaysail', stayA: 'st:foreA', stayB: 'st:foreB', tack: 0.07, head: 0.70, clewX: 26.6, clewY: 7.4, clewZ: 2.5, plan: 'jibInner', rail: 'bowRail' },
  { id: 'innerJib', stayA: 'st:ftmA', stayB: 'st:ftmB', tack: 0.045, head: 0.66, clewX: 31.2, clewY: 9.3, clewZ: 3.0, plan: 'jibInner', rail: 'bowRail' },
  { id: 'outerJib', stayA: 'st:ftgA', stayB: 'st:ftgB', tack: 0.04, head: 0.60, clewX: 35.4, clewY: 11.4, clewZ: 2.7, plan: 'jibOuter', rail: 'focs' },
  { id: 'flyingJib', stayA: 'st:froyA', stayB: 'st:froyB', tack: 0.035, head: 0.47, clewX: 39.3, clewY: 14.2, clewZ: 2.2, plan: 'jibOuter', rail: 'focs' },
  { id: 'mainTopmastStaysail', stayA: 'st:mtmA', stayB: 'st:mtmB', tack: 0.07, head: 0.82, clewX: 4.2, clewY: 17.2, clewZ: 2.4, plan: 'staysail', rail: 'waistFwd' },
  { id: 'mainTgStaysail', stayA: 'st:mtgA', stayB: 'st:mtgB', tack: 0.05, head: 0.74, clewX: 6.0, clewY: 28.6, clewZ: 2.0, plan: 'tgallant', rail: 'foreSide' },
  { id: 'mizzenStaysail', stayA: 'st:mizA', stayB: 'st:mizB', tack: 0.08, head: 0.86, clewX: -12.6, clewY: 8.4, clewZ: 2.6, plan: 'staysail', rail: 'waistAft' },
  { id: 'mizzenTopmastStaysail', stayA: 'st:mzmA', stayB: 'st:mzmB', tack: 0.06, head: 0.80, clewX: -11.6, clewY: 20.2, clewZ: 2.2, plan: 'staysail', rail: 'mainSide' },
  { id: 'stormStaysail', stayA: 'st:foreA', stayB: 'st:foreB', tack: 0.10, head: 0.46, clewX: 28.6, clewY: 7.7, clewZ: 2.1, plan: 'storm', rail: 'bowRail' },
];

const SQUARE_SAILS = YARDS.map(Y => {
  const below = yardBelow(Y);
  return {
    id: Y.id, yard: Y.id, footYard: below ? below.id : null,
    clewY: Y.id === 'fore_course' ? 6.35 : Y.id === 'main_course' ? 6.1 : Y.id === 'mizzen_course' ? 8.35 : 0,
    clewFwd: Y.lvl === 0 ? 0.55 : 0.2, roach: Y.lvl === 0 ? 0.075 : 0.05,
    bunts: Y.lvl === 0 ? [0.27, 0.5, 0.73] : Y.lvl === 1 ? [0.34, 0.66] : [0.5],
    reefBands: Y.lvl === 1, lvl: Y.lvl, mast: Y.mast,
  };
});

function buildRunningRigging(R, G, rig) {
  const SN = s => (s < 0 ? 'P' : 'S');
  const S = () => rig.S;
  const pinFrom = names => { for (const n of names) { const r = R.rails[n]; if (r && r.next < r.pins.length) return R.pin(n); } throw new Error('no free pin in ' + names.join(',')); };
  const both = (base, side) => base + SN(side);
  const fallbacks = side => ['mainSide', 'foreSide', 'waistFwd', 'waistAft', 'mizzenSide', 'quarter', 'focs', 'mainFife', 'foreFife', 'mizzenFife'].map(n => both(n, side));
  const pinNear = (prefs, side) => pinFrom([...prefs.map(n => (n.endsWith('FifeAft') ? n : both(n, side))), ...fallbacks(side)]);

  // a block carried on a yard: it moves with the yard and hangs on a strop
  const yardBlock = (id, yid, u, up, fwd) => {
    const par = R.fit(id + ':eye', 'spar', () => onYard(S().yards[yid], u, 0, 0), { type: 'yard', yard: yid });
    const b = R.fit(id, 'block', () => onYard(S().yards[yid], u, up, fwd), { type: 'strop', parent: par });
    strop(R, G, b, par);
    return b;
  };
  const yardSpar = (id, yid, u, up = 0, fwd = 0) => R.fit(id, 'spar', () => onYard(S().yards[yid], u, up, fwd), { type: 'yard', yard: yid });
  // a block on a mast, stropped to an eye in the mast surface
  const mastBlock = (id, m, y, sec, side, dx = 0, out = 0.3) => {
    const eye = R.fit(id + ':eye', 'eyebolt', sparPointOnMast(m, y + 0.12, sec, side, dx * 0.4, 0), { type: 'mast', mast: m, sec });
    const b = R.fit(id, 'block', sparPointOnMast(m, y, sec, side, dx, out), { type: 'strop', parent: eye });
    strop(R, G, b, eye);
    return b;
  };
  const railBlock = (id, x, side, yFn, inset = 0.3) => {
    const y = yFn(x), z = side * (hullHalf(x, y) - inset);
    const eye = R.fit(id + ':eye', 'eyebolt', V3(x, y - 0.12, side * (hullHalf(x, y - 0.12) - 0.14)), { type: 'bulwark' });
    const b = R.fit(id, 'block', V3(x, y, z), { type: 'strop', parent: eye });
    strop(R, G, b, eye);
    return b;
  };
  const sailPt = (id, sid, u, v, off = 0) => R.fit(id, 'sailpt', () => rig.sails[sid].sample(u, v, V3(), off), { type: 'sail', sail: sid, u, v, off });

  for (const Y of YARDS) {
    const m = Y.mast, M = MASTS[m], id = Y.id;
    const fife = side => [m + 'Fife', m + 'FifeAft'];
    const bunts = SQUARE_SAILS.find(q => q.id === id).bunts;
    const hoistTop = Y.yH;
    const liftY = Y.lvl === 0 ? M.top - 0.45 : Y.lvl === 1 ? M.tm - 0.55 : Y.lvl === 2 ? M.tg - 0.25 : M.truck - 0.75;
    const liftSec = Y.lvl === 0 ? 0 : Y.lvl === 1 ? 1 : 2;
    // where the braces lead
    const braceTo = {
      fore_course: ['waist', 8.1, 'waistFwd'], fore_topsail: ['waist', 8.9, 'waistFwd'], fore_tgallant: ['waist', 9.7, 'mainSide'], fore_royal: ['waist', 10.5, 'foreSide'],
      main_course: ['rail', -17.4, 0, 0], main_topsail: ['waist', -12.5, 'waistAft'], main_tgallant: ['waist', -11.6, 'waistAft'], main_royal: ['waist', -10.7, 'mainSide'],
      mizzen_course: ['main', 9.4, 0, -1], mizzen_topsail: ['main', 17.2, 0, -1], mizzen_tgallant: ['main', 24.4, 1, -1], mizzen_royal: ['main', 29.9, 1, -1],
    }[id];
    for (const side of [-1, 1]) {
      const w = SN(side), arm = yardSpar(`${id}:arm${w}`, id, side * 0.985, 0, 0);
      // lift
      const lb = mastBlock(`${id}:liftblk${w}`, m, liftY - Y.lvl * 0.02, liftSec, side, 0.05, 0.16);
      R.rope(`${id} lift ${w}`, 'running', [arm, lb, pinNear(Y.lvl % 2 ? [m + 'Fife', m + 'FifeAft'] : [m + 'Side', m + 'Fife'], side)], 0.0135);
      // brace
      const bb = yardBlock(`${id}:braceblk${w}`, id, side * 0.965, -Y.r - 0.12, -0.06);
      let lead, standing, pin;
      if (braceTo[0] === 'waist') {
        const bx = braceTo[1], sx = bx - 0.42, sy = sheerY(sx) + 0.62;
        standing = R.fit(`${id}:bracestand${w}`, 'eyebolt', V3(sx, sy, side * (hullHalf(sx, sy) - 0.16)), { type: 'bulwark' });
        lead = railBlock(`${id}:bracelead${w}`, bx, side, x => sheerY(x) + 0.9, 0.32);
        pin = pinNear([braceTo[2], 'waistFwd', 'waistAft'], side);
      } else if (braceTo[0] === 'rail') {
        standing = R.fit(`${id}:bracestand${w}`, 'eyebolt', V3(-18.6, poopY(-18.6) + 0.45, side * (hullHalf(-18.6, poopY(-18.6) + 0.45) - 0.16)), { type: 'bulwark' });
        lead = railBlock(`${id}:bracelead${w}`, braceTo[1], side, x => poopY(x) + 0.78, 0.32);
        pin = pinNear(['mizzenSide'], side);
      } else {
        const bm = braceTo[0], sec = braceTo[2], dx = braceTo[3] * (sec === 0 ? MASTS[bm].r * 0.6 : 0.16);
        standing = R.fit(`${id}:bracestand${w}`, 'eyebolt', sparPointOnMast(bm, braceTo[1] + 0.7, sec, side, dx * 0.6, 0.02), { type: 'mast', mast: bm, sec });
        lead = mastBlock(`${id}:bracelead${w}`, bm, braceTo[1], sec, side, dx, 0.22);
        pin = pinNear(bm === 'main' ? (m === 'fore' ? ['waistFwd', 'mainFife', 'mainSide'] : ['mainSide', 'mainFife', 'waistAft']) : ['mizzenSide', 'mizzenFife'], side);
      }
      R.rope(`${id} brace ${w}`, 'running', [standing, bb, lead, pin], 0.019, { sag: 0.006, seg: 5 });
      // sheets
      if (Y.lvl === 0) {
        const cx = M.x0 - 6.6 - (m === 'mizzen' ? 1.2 : 0);
        const yfn = m === 'mizzen' ? x => poopY(x) + 0.72 : x => sheerY(x) + 1.0;
        const clew = sailPt(`${id}:clew${w}`, id, side < 0 ? 0 : 1, 1);
        const sb = railBlock(`${id}:sheetblk${w}`, cx, side, yfn);
        R.rope(`${id} sheet ${w}`, 'running', [clew, sb, pinNear(m === 'mizzen' ? ['quarter', 'mizzenSide'] : m === 'main' ? ['waistAft', 'mainSide'] : ['waistFwd', 'foreSide'], side)], 0.022, { sag: 0.008, seg: 6, group: id });
        const tx = M.x0 + (m === 'fore' ? 5.2 : 4.4);
        const tfn = m === 'mizzen' ? x => (x < POOP_X ? poopY(x) : sheerY(x)) + 0.9 : m === 'fore' ? x => (x > FOCS_X ? focsY(x) : sheerY(x)) + 0.9 : x => sheerY(x) + 0.95;
        const tb = railBlock(`${id}:tackblk${w}`, m === 'mizzen' ? -16.8 : tx, side, tfn);
        R.rope(`${id} tack ${w}`, 'running', [clew, tb, pinNear(m === 'mizzen' ? ['mizzenSide', 'waistAft'] : m === 'main' ? ['waistFwd', 'mainSide'] : ['focs', 'foreSide'], side)], 0.022, { sag: 0.01, seg: 6, group: id });
      } else {
        const low = yardBelow(Y);
        const clew = sailPt(`${id}:clew${w}`, id, side < 0 ? 0 : 1, 1);
        const armB = yardBlock(`${id}:sheetarm${w}`, low.id, side * 0.9, -low.r - 0.14, 0.1);
        const midB = yardBlock(`${id}:sheetmid${w}`, low.id, side * (0.075 + Y.lvl * 0.012), -low.r - 0.15, 0.12);
        R.rope(`${id} sheet ${w}`, 'running', [clew, armB, midB, pinNear(fife(side), side)], 0.017);
      }
      // clewline
      const qb = yardBlock(`${id}:clq${w}`, id, side * 0.40, -Y.r - 0.12, -0.02);
      const cb = yardBlock(`${id}:clc${w}`, id, side * (0.11 + Y.lvl * 0.01), -Y.r - 0.13, -0.08);
      R.rope(`${id} clewline ${w}`, 'running', [`${id}:clew${w}`, qb, cb, pinNear(Y.lvl > 1 ? [m + 'FifeAft', m + 'Fife'] : [m + 'Fife', m + 'Side'], side)], 0.0115, { sag: 0.004, seg: 3, group: id });
      // leechline on the two lower sails
      if (Y.lvl <= 1) {
        const l1 = sailPt(`${id}:leech${w}`, id, side < 0 ? 0 : 1, 0.55, 0);
        const yb2 = yardBlock(`${id}:leechyard${w}`, id, side * 0.62, -0.02, Y.r + 0.16);
        const mb = mastBlock(`${id}:leechmast${w}`, m, hoistTop + (Y.lvl === 0 ? 0.55 : 0.7), Y.sec, side, 0.12, 0.2);
        R.rope(`${id} leechline ${w}`, 'running', [l1, yb2, mb, pinNear([m + 'Side', m + 'Fife'], side)], 0.0095, { group: id });
      }
      // reef pendant
      if (Y.lvl === 1) {
        const rp = sailPt(`${id}:reefcr${w}`, id, side < 0 ? 0 : 1, 0.42, 0);
        R.rope(`${id} reef pendant ${w}`, 'running', [rp, yardSpar(`${id}:reefcl${w}`, id, side * 0.955, Y.r * 0.55, 0)], 0.012, { group: id });
      }
      // footropes and their stirrups
      const fa = yardSpar(`${id}:frA${w}`, id, side * 0.955, -Y.r * 0.5, -Y.r * 0.7);
      const fz = yardSpar(`${id}:frZ${w}`, id, -side * 0.04, -Y.r * 0.8, -Y.r * 0.8);
      const drop = [0.78, 0.74, 0.62, 0.5][Y.lvl];
      const nSt = Y.lvl >= 2 ? 2 : 3;
      const nodes = [fa];
      for (let k = 1; k <= nSt; k++) {
        const f = k / (nSt + 1), u = side * lerp(0.955, -0.04, f);
        const dip = 0.55 + 0.45 * Math.sin(Math.PI * f);
        const fp = R.fit(`${id}:frN${w}${k}`, 'block', () => onYard(S().yards[id], u, -drop * dip, -Y.r - 0.16), { type: 'footrope', name: id + w });
        const top = yardSpar(`${id}:frT${w}${k}`, id, u, -Y.r * 0.75, -Y.r * 0.72);
        R.rope(`${id} stirrup ${w} ${k}`, 'foot', [top, fp], 0.011);
        nodes.push(fp);
      }
      nodes.push(fz);
      R.rope(`${id} footrope ${w}`, 'foot', nodes, 0.019, { sag: 0.018, seg: 4 });
    }
    // halyard or slings at the middle of the yard
    if (Y.lvl >= 1) {
      const c = yardSpar(`${id}:slings`, id, 0.025, Y.r * 0.9, 0);
      const side = Y.lvl % 2 ? 1 : -1;
      const hb = mastBlock(`${id}:halblk`, m, Y.yH + 1.05, Y.sec, side, 0.14, 0.16);
      R.rope(`${id} halyard`, 'running', [c, hb, pinNear([m + 'Side', m + 'FifeAft', m + 'Fife'], side)], 0.019);
      const hb2 = mastBlock(`${id}:halblk2`, m, Y.yH + 1.0, Y.sec, -side, 0.14, 0.16);
      R.rope(`${id} flying halyard`, 'running', [yardSpar(`${id}:slings2`, id, -0.025, Y.r * 0.9, 0), hb2, pinNear([m + 'FifeAft', m + 'Side', m + 'Fife'], -side)], 0.014);
    } else {
      for (const side of [-1, 1]) {
        const eye = R.fit(`${id}:slingeye${side}`, 'eyebolt', sparPointOnMast(m, M.top - 0.28, 0, side, 0.18, 0.03), { type: 'mast', mast: m, sec: 0 });
        R.rope(`${id} sling chain ${side}`, 'standing', [yardSpar(`${id}:slingpt${side}`, id, side * 0.03, Y.r * 0.95, -0.05), eye], 0.024);
      }
    }
    // buntlines girdle the front of the sail from the foot up to blocks on the yard
    bunts.forEach((u, k) => {
      const side = u < 0.5 ? -1 : u > 0.5 ? 1 : (Y.lvl % 2 ? 1 : -1);
      const su = u * 2 - 1;
      const path = [1.0, 0.8, 0.58, 0.36, 0.16].map((v, i) => sailPt(`${id}:bunt${k}:${i}`, id, u, v, 0.045));
      const yb2 = yardBlock(`${id}:buntyard${k}`, id, su * 0.92, Y.r * 0.35, Y.r + 0.15);
      const mb = mastBlock(`${id}:buntmast${k}`, m, Y.yH + 0.35 + k * 0.17 + Y.lvl * 0.08, Y.sec, side, 0.3, 0.12);
      R.rope(`${id} buntline ${k}`, 'running', [...path, yb2, mb, pinNear(Y.lvl === 0 ? [m + 'Side', m + 'Fife'] : [m + 'FifeAft', m + 'Fife', m + 'Side'], side)], 0.0092, { group: id });
    });
  }

  // ---- jibs and staysails ----
  for (const T of TRI_SAILS) {
    const id = T.id;
    const headPt = sailPt(`${id}:headpt`, id, 0, 1), tackPt = sailPt(`${id}:tackpt`, id, 0, 0), clewPt = sailPt(`${id}:clewpt`, id, 1, 0);
    // top block on the stay's masthead end
    const A = R.fits.get(T.stayA);
    const mastName = A.attach.mast, sec = A.attach.sec;
    const side = TRI_SAILS.indexOf(T) % 2 ? 1 : -1;
    const hb = mastBlock(`${id}:halblk`, mastName, A.p.y - 0.12 - (id === 'stormStaysail' ? 0.5 : 0), sec, side, 0.12, 0.18);
    R.rope(`${id} halyard`, 'running', [headPt, hb, pinNear([mastName + 'Fife', mastName + 'Side', mastName + 'FifeAft'], side)], 0.015, { group: id });
    const B = R.fits.get(T.stayB);
    const tb = R.fit(`${id}:tackblk`, 'block', V3().lerpVectors(B.p, A.p, 0.012).add(V3(0, 0, -side * 0.2)), { type: 'strop', parent: T.stayB });
    strop(R, G, tb, T.stayB);
    const tc = R.fit(`${id}:tackcleat`, 'cleat', V3().lerpVectors(B.p, A.p, T.tack * 0.55), { type: 'rope', a: T.stayB, b: T.stayA });
    R.rope(`${id} tack lashing`, 'running', [tackPt, tc], 0.016, { group: id });
    const dpin = pinNear(['bowRail', 'focs'], -side);
    if (B.p.x > 20) R.rope(`${id} downhaul`, 'running', [headPt, tb, dpin], 0.0095, { sag: 0.004, seg: 3, group: id });
    // a sheet to each side; the weather one hangs slack
    for (const s of [-1, 1]) {
      const bx = clamp(T.clewX - (T.clewX > 18 ? 4.4 : 3.4), -22, 28.6);
      const yfn = x => (x < POOP_X ? poopY(x) + 0.8 : x > FOCS_X ? focsY(x) + 0.62 : sheerY(x) + 0.98);
      const sb = railBlock(`${id}:sheetblk${SN(s)}`, bx, s, yfn, 0.34);
      const rail = T.rail;
      R.rope(`${id} sheet ${SN(s)}`, 'running', [clewPt, sb, pinNear(rail === 'bowRail' ? ['bowRail', 'focs'] : rail === 'focs' ? ['focs', 'foreSide'] : [rail], s)], 0.016,
        { seg: 10, sag: 0.012, slackFn: () => (rig.S.leeSign === s ? 0.006 : 0.07), group: id });
    }
  }

  // ---- spanker ----
  const sp = () => rig.S.spanker;
  const boomPt = (id, f, dy = 0) => R.fit(id, 'spar', () => V3().lerpVectors(sp().bA, sp().bE, f).add(V3(0, dy, 0)), { type: 'boom' });
  const gaffPt = (id, f, dy = 0) => R.fit(id, 'spar', () => V3().lerpVectors(sp().gA, sp().gE, f).add(V3(0, dy, 0)), { type: 'gaff' });
  const M = MASTS.mizzen;
  const peakB = mastBlock('spk:peakblk', 'mizzen', M.tm - 3.3, 1, 1, -0.12, 0.16);
  R.rope('spanker peak halyard', 'running', [gaffPt('spk:peakA', 0.72, 0.11), peakB, gaffPt('spk:peakB', 0.4, 0.13), peakB, pinFrom(['mizzenFifeAft', 'mizzenFifeS', 'mizzenSideS', 'quarterS', ...fallbacks(1)])], 0.017);
  const throatB = mastBlock('spk:throatblk', 'mizzen', 15.7, 0, -1, -0.3, 0.14);
  R.rope('spanker throat halyard', 'running', [gaffPt('spk:throat', 0.04, 0.12), throatB, pinFrom(['mizzenFifeAft', 'mizzenFifeP', 'mizzenSideP', 'quarterP', ...fallbacks(-1)])], 0.019);
  for (const s of [-1, 1]) {
    const cl = railBlock(`spk:vangblk${SN(s)}`, -29.7, s, x => poopY(x) + 0.72, 0.34);
    R.rope(`spanker vang ${SN(s)}`, 'running', [gaffPt(`spk:vang${SN(s)}`, 0.985), cl, pinNear(['quarter'], s)], 0.012, { sag: 0.025, seg: 9 });
    const tl = mastBlock(`spk:topblk${SN(s)}`, 'mizzen', M.top - 0.75, 0, s, -0.28, 0.14);
    R.rope(`spanker topping lift ${SN(s)}`, 'running', [boomPt(`spk:topping${SN(s)}`, 0.985, 0.13), tl, pinNear(['mizzenFife'], s)], 0.015, { sag: 0.012, seg: 7 });
    R.rope(`spanker boom footrope ${SN(s)}`, 'foot', [boomPt(`spk:bfa${SN(s)}`, 0.62, -0.16), boomPt(`spk:bfb${SN(s)}`, 0.98, -0.14)], 0.016, { sag: 0.1, seg: 7 });
  }
  const trav = R.fit('spk:traveller', 'eyebolt', V3(-30.75, poopDeckY(-30.75, 0) + 0.06, 0), { type: 'deck' });
  const sheetB = R.fit('spk:sheetblk', 'block', V3(-30.75, poopDeckY(-30.75, 0) + 0.36, 0), { type: 'strop', parent: trav });
  strop(R, G, sheetB, trav);
  const bs = boomPt('spk:sheetboom', 0.8, -0.16);
  R.rope('spanker sheet', 'running', [bs, sheetB, R.fit('spk:sheetboom2', 'spar', () => V3().lerpVectors(sp().bA, sp().bE, 0.75).add(V3(0, -0.16, 0)), { type: 'boom' }), pinNear(['quarter'], 1)], 0.018);
  R.rope('spanker outhaul', 'running', [sailPt('spk:clewpt', 'spanker', 1, 1), boomPt('spk:outhaul', 0.995, 0.08)], 0.016);
  for (const [k, v] of [[0, 0.33], [1, 0.66]]) {
    const gb = gaffPt(`spk:brailgaff${k}`, 0.1 + k * 0.06, -0.14);
    R.rope(`spanker brail ${k}`, 'running', [sailPt(`spk:brail${k}`, 'spanker', 1, v, 0.04), sailPt(`spk:brailm${k}`, 'spanker', 0.55, v * 0.62, 0.05), gb, pinNear(['mizzenFife', 'mizzenSide'], k ? 1 : -1)], 0.0092, { group: 'spanker' });
  }
  // ensign halyard to the gaff peak and pennant halyard to the main truck
  R.rope('ensign halyard', 'running', [gaffPt('flag:peak', 1.0, 0.1), pinFrom(['quarterP', 'mizzenSideP', ...fallbacks(-1)])], 0.008, { sag: 0.015, seg: 8 });
  const truck = R.fit('flag:truck', 'eyebolt', mastPt('main', MASTS.main.truck - 0.12, 2), { type: 'mast', mast: 'main', sec: 2 });
  R.rope('pennant halyard', 'running', [truck, pinNear(['mainFife', 'mainSide'], 1)], 0.006);

  // ---- roping sewn round every sail ----
  const edge = (sid, name, pts) => {
    const ids = pts.map(([u, v], i) => sailPt(`${sid}:rope:${name}:${i}`, sid, u, v));
    R.rope(`${sid} boltrope ${name}`, 'boltrope', ids, 0.024, { group: sid, mat: 1 });
  };
  const run = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
  for (const q of SQUARE_SAILS) { edge(q.id, 'head', run([0, 0], [1, 0], 14)); edge(q.id, 'foot', run([0, 1], [1, 1], 18)); edge(q.id, 'leechP', run([0, 0], [0, 1], 12)); edge(q.id, 'leechS', run([1, 0], [1, 1], 12)); }
  for (const T of TRI_SAILS) { edge(T.id, 'luff', run([0, 0], [0, 1], 12)); edge(T.id, 'foot', run([0, 0], [1, 0], 10)); edge(T.id, 'leech', run([1, 0], [1, 1], 12)); }
  edge('spanker', 'head', run([0, 0], [1, 0], 10)); edge('spanker', 'foot', run([0, 1], [1, 1], 12)); edge('spanker', 'luff', run([0, 0], [0, 1], 10)); edge('spanker', 'leech', run([1, 0], [1, 1], 12));
}
