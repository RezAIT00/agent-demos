import * as THREE from 'three';
import { rng, clamp, smooth, tube, tidy } from '../../engine/util.js';
/* Scarlet macaw, Ara macao: 0.89 m long (0.48 m of it tail), span 1.08 m. Local axes: +Z is backward (the bird flies toward -Z), +Y up, +X right.
 * Every flight feather is its own bent blade, hung on a three-bone wing (humerus, forearm, hand) that the vertex shader folds and flaps. */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const N_BIRD = 40;
export function macawGeometry() {
  const r = rng(4701), P = [], N = [], U = [], F = [], G = [], ix = [];
  const vtx = (p, n, u, f, g) => { P.push(...p); N.push(...n); U.push(...u); F.push(...f); G.push(...g); return P.length / 3 - 1; };
  // ---- wing feather: k chain position 0..3, beta angle from the span axis toward the tail, len, width, stack height, colour code
  const feather = (side, k, beta, len, w, z, code, seg = 8, camber = .06) => { const rn = r(), st = P.length / 3; for (let i = 0; i <= seg; i++) { const u = i / seg; const prof = Math.min(1, .42 + u * 2.6) * Math.pow(Math.max(1 - u, 0), .28) * (u > .999 ? 0 : 1) + (u > .999 ? .12 : 0); for (let j = 0; j <= 2; j++) { const q = j - 1; const asym = q < 0 ? .72 : 1.12; vtx([0, 0, 0], [0, 1, 0], [u, q], [k, beta, u * len, q * w * prof * asym], [z - Math.abs(q) * w * .14 + camber * len * u * (1 - u) * .6, side, code, rn]); if (i < seg && j < 2) { const a = st + i * 3 + j; side > 0 ? ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) : ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } } } };
  const D = Math.PI / 180;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) { const q = i / 9; feather(s, 2.05 + .93 * q, (82 - 70 * Math.pow(q, 1.15)) * D, .235 + .05 * Math.sin(q * 2.6) - .03 * q * q, .0215, .0 - i * .0009, 1, 10); }               // primaries
    for (let i = 0; i < 11; i++) { const q = i / 10; feather(s, 1.02 + .98 * q, (96 - 12 * q) * D, .175 + .035 * q, .021, .0005 + (11 - i) * .0006, 1, 7); }                                                    // secondaries
    for (let i = 0; i < 5; i++) { const q = i / 4; feather(s, .25 + .7 * q, (101 - 4 * q) * D, .15, .024, .006 + (5 - i) * .0008, 2, 5); }                                                                       // tertials
    const row = (n, k0, k1, b0, b1, l0, l1, w, z, code, seg) => { for (let i = 0; i < n; i++) { const q = (i + .5) / n; feather(s, k0 + (k1 - k0) * q, (b0 + (b1 - b0) * q + r.range(-4, 4)) * D, (l0 + (l1 - l0) * q) * r.range(.92, 1.08), w, z + (i % 2) * .0007, code, seg); } };
    row(9, 2.0, 2.9, 78, 26, .125, .11, .019, .0065, 1, 4);      // greater primary coverts, blue
    row(15, .35, 2.02, 100, 84, .105, .11, .0185, .0085, 3, 5);  // greater secondary coverts, yellow tipped green
    row(17, .2, 2.3, 100, 74, .068, .064, .0165, .0105, 4, 4);   // median coverts, yellow-red
    row(21, .05, 2.6, 100, 60, .048, .04, .0145, .0125, 5, 3);   // lesser coverts, scarlet
    row(24, .0, 2.8, 104, 50, .032, .028, .013, .0145, 5, 3); row(24, .0, 2.9, 100, 40, .018, .016, .012, .0155, 5, 2);
    row(14, .3, 2.7, 98, 50, .10, .10, .02, -.0055, 6, 3); row(18, .1, 2.8, 98, 50, .055, .05, .016, -.008, 6, 3); row(20, .0, 2.9, 98, 45, .026, .024, .014, -.0095, 6, 2); // under-wing coverts, scarlet
    // leading edge: rounded roll over bones
    { const st = P.length / 3, K = 18, M = 6; for (let i = 0; i <= K; i++) for (let j = 0; j <= M; j++) { const k = i / K * 2.98, a = (j / M) * Math.PI * 1.15 - .25, rad = .0125 * (1 - .62 * i / K); vtx([0, 0, 0], [0, 1, 0], [i / K, j / M], [k, -1, Math.cos(a) * rad, -Math.sin(a) * rad * 1.3 + .008], [.004 + Math.cos(a) * rad, s, 7, j / M]); if (i < K && j < M) { const q = st + i * (M + 1) + j; s > 0 ? ix.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2) : ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } } }
  }
  // ---- body: smooth loft under a coat of contour feathers. G.y = 0 marks "not wing"; F = (tail weight, 0, 0, 0)
  const ST = [[-.222, .006, .012, .014], [-.205, .012, .024, .026], [-.185, .015, .031, .033], [-.160, .015, .0365, .037], [-.130, .010, .038, .038], [-.100, .004, .0395, .040], [-.065, -.002, .046, .046], [-.025, -.008, .056, .055], [.02, -.010, .060, .058], [.065, -.008, .056, .052], [.11, -.003, .046, .041], [.155, .002, .033, .029], [.20, .005, .020, .015], [.225, .006, .010, .006]];
  const at = z => { let i = 0; while (i < ST.length - 2 && z > ST[i + 1][0]) i++; const a = ST[i], b = ST[i + 1], t = clamp((z - a[0]) / (b[0] - a[0])), m = t * t * (3 - 2 * t) * .5 + t * .5; return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * m); };
  const sk = (z, a) => { const [cy, rx, ry] = at(z); return [rx * Math.cos(a), cy + ry * Math.sin(a), z]; };
  const nrm = (z, a) => { const p = V(...sk(z, a)), q = V(...sk(z + .004, a)).sub(p), w = V(...sk(z, a + .02)).sub(p); const n = q.cross(w).normalize(); if (n.dot(V(Math.cos(a), Math.sin(a), 0)) < 0) n.negate(); return n; };
  { const st = P.length / 3, A = 22, B = 34; for (let i = 0; i <= B; i++) for (let j = 0; j <= A; j++) { const z = -.222 + .447 * i / B, a = j / A * 6.28318, n = nrm(z, a); vtx(sk(z, a), [n.x, n.y, n.z], [i / B, j / A], [0, 0, 0, 0], [0, 0, 10, 0]); if (i < B && j < A) { const q = st + i * (A + 1) + j; ix.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } } }
  const blade = (b, d, n, len, w, code, seg, tail, lift = .12, rn = r()) => { const s = d.clone().cross(n).normalize(), st = P.length / 3; for (let i = 0; i <= seg; i++) { const u = i / seg, pr = (Math.min(1, .5 + u * 2.2) * Math.pow(1 - u, .33) + (i === seg ? .1 : 0)); const c = b.clone().addScaledVector(d, len * u).addScaledVector(n, lift * len * (u * .55 - u * u * .8) + .0015); for (let j = 0; j <= 2; j++) { const q = j - 1, p = c.clone().addScaledVector(s, q * w * pr).addScaledVector(n, -Math.abs(q) * w * .22), nn = n.clone().addScaledVector(s, q * .42).normalize(); vtx([p.x, p.y, p.z], [nn.x, nn.y, nn.z], [u, q], [tail ? clamp((p.z - .19) / .5) : 0, 0, 0, 0], [0, 0, code, rn]); if (i < seg && j < 2) { const a = st + i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } } } };
  for (let i = 0; i < 520; i++) { const z = -.178 + .375 * Math.pow((i + r()) / 520, .86), a = i * 2.399963, head = z < -.115; const p = sk(z, a), n = nrm(z, a); const face = head && Math.abs(Math.cos(a)) > .5 && z < -.142 && Math.sin(a) < .55; if (face) continue; const t = V(0, 0, 1).addScaledVector(n, -n.z).normalize(); const l = head ? r.range(.014, .02) : r.range(.03, .044); const back = Math.sin(a) > .2; blade(V(...p), t, n, l, l * .36, z > .085 && back ? 11 : 10, 2, false); }
  // ---- tail: 12 graduated feathers, the central pair far the longest
  for (let i = 0; i < 12; i++) { const q = (i - 5.5) / 5.5, aq = Math.abs(q), len = .485 - .33 * Math.pow(aq, .8) - .012 * (i % 2); blade(V(q * .016, .008 - aq * .004 - .0012 * (6 - Math.abs(i - 5.5)) * -1, .185), V(q * .16, -.01, 1).normalize(), V(q * .25, 1, 0).normalize(), len, .0155 - .003 * aq, aq > .62 ? 13 : 12, 16, true, .05); }
  for (let i = 0; i < 22; i++) { const a = r.range(.15, Math.PI - .15), z = r.range(.14, .2); blade(V(...sk(z, a)), V(Math.cos(a) * .12, .0, 1).normalize(), nrm(z, a), r.range(.07, .13), .014, 11, 3, true, .06); } // pale blue tail coverts
  for (let i = 0; i < 14; i++) { const a = -r.range(.15, Math.PI - .15), z = r.range(.13, .2); blade(V(...sk(z, a)), V(Math.cos(a) * .12, 0, 1).normalize(), nrm(z, a), r.range(.06, .11), .014, 10, 3, true, .06); }
  const push = (g, code, f) => { tidy(g); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, st = P.length / 3; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [n.getX(i), n.getY(i), n.getZ(i)]; if (f) f(q, m); vtx(q, m, [u.getX(i), u.getY(i)], [0, 0, 0, 0], [0, 0, code, 0]); } const I = g.index.array; for (let i = 0; i < I.length; i++) ix.push(I[i] + st); };
  // bill: deep ivory upper mandible with black base and tip, black lower mandible
  { const up = [], lo = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = u * 1.75; up.push([0, .0185 + .030 * (Math.cos(a) - 1) * 1.15 + .004 * Math.sin(u * 3.1), -.205 - .034 * Math.sin(a), .0165 * Math.pow(1 - u, .62) + .0006]); } for (let i = 0; i <= 7; i++) { const u = i / 7; lo.push([0, -.006 - .004 * u + .010 * u * u, -.203 - .019 * u, .0118 * Math.pow(1 - u, .5) + .001]); } const sq = k => (q, m) => { q[0] *= k; m[0] /= k; const l = Math.hypot(...m); m[0] /= l; m[1] /= l; m[2] /= l; }; push(tube(up, 14), 14, sq(.72)); push(tube(lo, 12), 15, sq(.95)); }
  for (const s of [-1, 1]) { const e = new THREE.SphereGeometry(.0058, 14, 10); e.rotateZ(-s * Math.PI / 2); e.translate(s * .0305, .0235, -.176); push(e, 16); const ring = new THREE.TorusGeometry(.0062, .0013, 6, 16); ring.rotateY(Math.PI / 2); ring.translate(s * .0318, .0235, -.176); push(ring, 17); }
  // feet, gripping the vine under the belly
  for (const s of [-1, 1]) { push(tube([[s * .020, -.045, .05, .009], [s * .020, -.066, .035, .0065], [s * .014, -.082, .03, .006]], 6), 15); for (const q of [-1, -.35, .35, 1]) push(tube([[s * .014, -.082, .03, .0048], [s * .014 + q * .008, -.092, .03 + (Math.abs(q) > .5 ? .014 : -.014), .0042], [s * .014 + q * .006, -.102, .03 + (Math.abs(q) > .5 ? .008 : -.008), .003], [s * .012, -.105, .03, .0015]], 5), 15); }
  const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); A('position', P, 3); A('normal', N, 3); A('uv', U, 2); A('aF', F, 4); A('aG', G, 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); return g;
}
export const BIRD_VERT = /* glsl */`
vec2 rv(float a){ return vec2(cos(a),sin(a)); }
void vert(inout vec3 p,inout vec3 n){ vG=aG; float ph=iB.x,amp=iB.y,fl0=iB.z; vec3 q=p,m=n; float tl=0.;
  if(abs(aG.y)>.5){ float s=aG.y; float c=cos(ph),sn=sin(ph);                 // ph: 0 = wings at the top of the stroke, pi = bottom
    float up=sat(sn*-1.); float fold=mix(fl0,.04+1.02*smoothstep(.0,.85,up),amp);             // wrist and elbow flex on the upstroke
    float a1=radians(16.+44.*fold),a2=radians(-20.-34.*fold),a3=radians(6.+50.*fold);
    vec2 S=vec2(.030,-.062),E=S+.088*rv(a1),W=E+.108*rv(a2),T=W+.092*rv(a3); float k=aF.x; vec2 b=k<1.?mix(S,E,k):(k<2.?mix(E,W,k-1.):mix(W,T,k-2.));
    vec2 o; vec2 dr; if(aF.y>-.5){ float sw=k<2.?radians(6.)*fold:radians(34.)*fold; float be=aF.y+sw+(a3*.55)*smoothstep(1.8,2.6,k); dr=rv(be); vec2 la=vec2(-dr.y,dr.x); o=b+dr*aF.z+la*aF.w; } else { vec2 t=normalize(k<1.?E-S:(k<2.?W-E:T-W)); o=b+vec2(-t.y,t.x)*aF.w; dr=t; }
    float h=aG.x; float sp=max(o.x-.03,0.); float L=.54; float vel=-sn*amp;                                    // vel<0 on the downstroke
    float thA=mix(iC.w,radians(14.)+radians(57.)*c,amp),thB=mix(iC.w*.2-radians(7.),radians(62.)*cos(ph-.88)+radians(1.),amp); float r=sp/L; float th=mix(thA,thB,sat(r)); float tm=mix(thA,mix(thA,thB,.5),sat(r));
    float bend=(aF.y>-.5?aF.z*aF.z:0.)*(2.7*sat(sn)*amp+.95*(1.-amp)+.30-1.5*up*amp); h+=bend*(k>2.?1.:.5);                    // feather tips bend against the air
    float tw=(-.42*sat(sn)+.30*up)*amp*r; float zc=o.y; h+=-(zc-(-.06))*sin(tw);                              // pronation on the downstroke
    q=vec3(s*(.030+sp*cos(tm)-h*sin(th)),.020+sp*sin(tm)+h*cos(th),zc); if(o.x<.03) q.x=s*(o.x-h*sin(th));
    float ud=aG.z>6.5?0.:uv.y*.35; vec3 nn=vec3(-sin(th)*s-ud*dr.y*s*1.,cos(th),sin(tw)+ud*dr.x); m=normalize(nn); if(aG.z>6.5){ m=normalize(vec3(0.,aG.w*2.-1.,-1.)); } }
  else { float t=aF.x; q.x*=1.+t*4.2*iC.x*sat(abs(p.x)*40.); q.y-=t*.10*iC.x*abs(p.x)*6.; // the tail: spread, swung to the side, whipped by the beat
    q.y+=t*t*(.13*sin(ph*1.+1.9)*amp-.03-.16*iC.x)+.015*t*sin(uTime*9.+iB.w*20.)+(.0035*cos(ph)*amp); q.x+=t*t*(.24*iC.y+.05*sin(uTime*6.3+iB.w*40.));
    float hw=smoothstep(-.095,-.170,p.z); if(hw>0.){ float a=iC.z*hw,ca=cos(a),sa=sin(a); vec2 d=vec2(q.x,q.z+.11); q.xz=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y)+vec2(0.,-.11); m.xz=vec2(ca*m.x+sa*m.z,-sa*m.x+ca*m.z); } }
  vB=q; vRn=iB.w; p=instP(q); n=instN(m); }
`;
export const BIRD_SURF = /* glsl */`
void surf(inout Surf s,vec2 uv){ float code=floor(vG.z+.5),rn=fract(vG.w*7.31+vRn*3.7); float u=uv.x,v=uv.y,a=abs(v); bool wing=abs(vG.y)>.5; float under=wing?(dot(s.N,s.Ng)>0.&&gFace<0.?1.:0.):0.;
  vec3 red=vec3(.54,.014,.010),red2=vec3(.63,.036,.010),blue=vec3(.010,.056,.33),blue2=vec3(.016,.115,.42),yel=vec3(.86,.50,.015),grn=vec3(.05,.26,.05); vec3 c=red;
  // barbs: fine oblique lines running out from the shaft; splits in the vane
  float bd=u*62.-a*13.; float fw=fwidth(bd); float vis=1.-smoothstep(.35,1.1,fw); float barb=abs(fract(bd)-.5)*2.; float shaft=smoothstep(.10+fwidth(v),.03,a); float feather=1.;
  if(code<1.5){ c=mix(blue2,blue,smoothstep(.0,.75,u+a*.3)); c=mix(c,vec3(.010,.018,.06),(v<0.?.7:.2)*smoothstep(.2,.9,a)); if(under>.5) c=mix(vec3(.34,.055,.018),vec3(.16,.035,.025),smoothstep(.3,1.,u)); }
  else if(code<2.5){ c=mix(blue2,grn,.35); if(under>.5) c=vec3(.34,.05,.02); }
  else if(code<3.5){ c=mix(yel,grn,smoothstep(.70,.90,u+.1*rn-.12*a)); c=mix(c,blue2,smoothstep(.93,1.,u)*.7); if(under>.5) c=red*.8; }
  else if(code<4.5){ c=mix(red2,yel,smoothstep(.15,.5,u+.25*rn)); if(under>.5) c=red; }
  else if(code<6.5){ c=mix(red,red2,rn); }
  else if(code<7.5){ c=red; feather=0.; }
  else if(code<10.5){ c=mix(red,red2,rn); feather=vG.w>0.?1.:0.; float f=length(vec2((vB.z+.176)*1.1,(vB.y-.012)*1.05)); float face=smoothstep(.036,.029,f)*step(.018,abs(vB.x))*smoothstep(.052,.046,vB.y+.02); if(vB.z<-.135&&feather<.5){ c=mix(c,vec3(.70,.60,.55),face); float ln=abs(fract((vB.y*1.+vB.z*.35)*190.)-.5); c=mix(c,red,face*smoothstep(.14,.06,ln)*.6*smoothstep(.0,.01,.012-vB.y)); } }
  else if(code<11.5){ c=mix(vec3(.10,.36,.62),vec3(.05,.22,.55),rn); }
  else if(code<12.5){ c=mix(red,vec3(.08,.28,.60),smoothstep(.90,.99,u)*.8); if(gFace<0.) c=vec3(.42,.035,.015); }
  else if(code<13.5){ c=mix(red,blue2,smoothstep(.15,.55,u)); if(gFace<0.) c=vec3(.36,.04,.02); }
  else if(code<14.5){ float tip=smoothstep(.60,.86,u); c=mix(vec3(.74,.66,.50),vec3(.012),max(tip,smoothstep(.06,.0,u)*.9)); c=mix(c,vec3(.02),smoothstep(-.006,-.013,vB.y-.012+(vB.z+.215)*.35)*.8); s.albedo=c; s.rough=.34; s.coat=.35; s.coatRough=.2; s.N=bumpN(s.N,s.pos,tn(vB*90.).r*.0006,1.); s.sss=vec3(.2,.12,.06); return; }
  else if(code<15.5){ s.albedo=vec3(.028,.026,.025); s.rough=.5; s.N=bumpN(s.N,s.pos,tn(vB*300.).g*.0006,1.); return; }
  else if(code<16.5){ float e=length(vB.yz-vec2(.0235,-.176))/.0058; s.albedo=mix(vec3(.004),vec3(.80,.62,.14),smoothstep(.42,.48,e)); s.albedo=mix(s.albedo,vec3(.02),smoothstep(.82,.9,e)); s.rough=.06; s.coat=1.; s.coatRough=.02; return; }
  else { s.albedo=vec3(.05,.045,.045); s.rough=.6; return; }
  if(feather>.5){ float spl=smoothstep(.93,1.,fract(bd*.137+rn*3.))*smoothstep(.3,.9,a); c*=mix(1.,.78+.34*barb,vis)*(1.-.55*spl); c=mix(c,c*.35+vec3(.02),shaft*(code<2.5||code>11.5?.75:.15)); c*=mix(.62,1.05,smoothstep(0.,.38,u)); s.N=bumpN(s.N,s.pos,barb*.0006*vis,1.); }
  else { vec2 q=vec2(vB.z*62.+floor(atan(vB.y,vB.x)*9.)*.5,atan(vB.y,vB.x)*9.); float f=fract(q.x); c*=.7+.45*f; }
  s.albedo=c; s.rough=.46; s.spec=.030; s.sheen=c*.12+.003; s.sheenRough=.42; s.trans=wing||code>11.5?c*vec3(.75,.62,.5):vec3(0.); if(code<1.5||code>10.5&&code<11.5) s.spec=.042; s.ao*=mix(wing?.50:.40,1.,smoothstep(-.35,.55,dot(s.N,normalize(vec3(.2,.8,.5))))); }
`;
/** Where bird i is, relative to the slider (metres, x across, y up, z out of the falls), and how it moves. */
export function flock() { const r = rng(4800), B = []; for (let i = 0; i < N_BIRD; i++) { const a = i * 2.399963, q = Math.sqrt((i + .5) / N_BIRD); const near = i % 5 === 0; const th = ((i * .618034) % 1 * 2 - 1) * 1.12, rad = 4.6 + 8.6 * Math.pow(((i * 13) % N_BIRD + .5) / N_BIRD, .8); B.push({ x: rad * Math.sin(th) * 1.05 + r.range(-.5, .5), y: rad * Math.cos(th) * .92 + r.range(-.4, .4), z: r.range(-3.5, 6.5), f: r.range(4.1, 5.1), p: r() * 6.283, w: [r.range(.5, .9), r.range(.4, .8), r.range(.5, .9), r() * 6.28, r() * 6.28, r() * 6.28], amp: r.range(.82, 1), gl: r() * 6.28, yaw: r.range(-.5, .5), id: r(), sc: r.range(.94, 1.07) }); } return B; }
const X = V(0, 0, 0), T0 = V(0, 0, 0);
export function birdPose(b, sl, t, dsdt, live) {
  const w = b.w, sx = Math.sin(t * w[0] * 2 + w[3]), sy = Math.sin(t * w[1] * 2.3 + w[4]), sz = Math.sin(t * w[2] * 1.9 + w[5]); const ph = (t * b.f + b.p / 6.283) * 2 * Math.PI;
  const g = smooth(.80, .97, Math.sin(t * 1.3 + b.gl)) * .85, amp = b.amp * (1 - g); const heave = .055 * Math.cos(ph - .9) * -1 * amp; // the body rises on the downstroke
  const pos = V(sl.x + b.x + sx * .8, sl.y + b.y + sy * .8, sl.z + b.z + sz * .9); const vx = 1.1 * w[0] * 2 * Math.cos(t * w[0] * 2 + w[3]), vz = 1.2 * w[2] * 1.9 * Math.cos(t * w[2] * 1.9 + w[5]);
  const fwd = V(vx * .16 + b.yaw * .28, .86, -.42 + vz * .10).normalize(); const up0 = V(-b.yaw * .5 - vx * .18, .42, .86); const right = fwd.clone().cross(up0).normalize(), up = right.clone().cross(fwd); pos.addScaledVector(up, heave); return { pos, fwd, up, right, ph, amp, fold: .10 + .15 * g };
}
