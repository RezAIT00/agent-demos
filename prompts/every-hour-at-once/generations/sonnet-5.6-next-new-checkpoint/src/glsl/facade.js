// Window walls: curtain walls, tiled tenements, residential slabs, shopfronts and cut-open
// building sections, with ray-cast rooms behind the glass so that night shows life inside.
import { PRELUDE, NOISE, PACK, GBUFFER_OUT, VS_HEAD, WEDGE_DATA, FADE } from './common.js';

export const FACADE_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec3 color;
in vec2 uv;
in vec4 aF0;
in vec4 aF1;
in vec4 aF2;
out vec3 vWorld;
out vec3 vN;
out vec3 vObj;
out vec2 vUv;
out vec3 vColor;
flat out vec4 vF0;
flat out vec4 vF1;
flat out vec4 vF2;
out float vViewDist;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vObj = position;
  vN = mat3(modelMatrix) * normal;
  vUv = uv;
  vColor = color;
  vF0 = aF0; vF1 = aF1; vF2 = aF2;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const FACADE_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform float uTime;
uniform vec3 uCamPos;
in vec3 vWorld;
in vec3 vN;
in vec3 vObj;
in vec2 vUv;
in vec3 vColor;
flat in vec4 vF0;
flat in vec4 vF1;
flat in vec4 vF2;
in float vViewDist;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + FADE + /* glsl */`

float box2(vec2 p, vec2 c, vec2 h, vec2 fw) {
  vec2 d = abs(p - c) - h;
  vec2 a = 1.0 - smoothstep(-fw, fw, d);
  return a.x * a.y;
}

vec3 lampColor(float h, int usage) {
  if (usage == 0) return h < 0.6 ? vec3(0.78, 0.9, 1.0) : vec3(1.0, 0.9, 0.72);
  if (usage == 1) {
    if (h < 0.58) return vec3(1.0, 0.66, 0.34);
    if (h < 0.9) return vec3(0.8, 0.93, 1.0);
    if (h < 0.96) return vec3(1.0, 0.5, 0.55);
    return vec3(0.45, 0.6, 1.0);
  }
  return h < 0.7 ? vec3(1.0, 0.72, 0.42) : vec3(0.95, 0.95, 0.9);
}

// what is seen through a window: a box room with furniture and, sometimes, a person.
// p: entry point in room metres (x along the wall, y up), size (w,h,depth), rd: view ray in wall space
vec3 room(vec2 p, vec3 size, vec3 rd, float rid, float lit, vec3 lamp, int usage, float amb) {
  vec3 ro = vec3(p, 0.0);
  rd.z = max(rd.z, 0.05);
  vec3 t3 = (step(vec3(0.0), rd) * size - ro) / rd;
  t3.z = size.z / rd.z;
  float t = min(min(t3.x, t3.y), t3.z);
  vec3 h = ro + rd * t;
  vec3 r3 = hash32(vec2(rid, rid * 1.7 + 3.1));
  vec3 wall = r3.x < 0.5 ? vec3(0.72, 0.68, 0.6) : r3.x < 0.68 ? vec3(0.6, 0.7, 0.62) : r3.x < 0.82 ? vec3(0.75, 0.55, 0.4) : vec3(0.55, 0.62, 0.74);
  if (usage == 0) wall = mix(wall, vec3(0.66, 0.67, 0.68), 0.75);
  vec3 col;
  float shade = 1.0;
  if (t == t3.z) { // back wall with shelves, frames, doorway
    col = wall;
    vec2 q = h.xy / size.xy;
    if (usage == 0) {
      float cab = step(q.y, 0.42) * step(0.12, fract(q.x * 5.0 + r3.y));
      col = mix(col, vec3(0.2, 0.2, 0.22), cab);
      col = mix(col, vec3(0.08, 0.1, 0.14), box2(q, vec2(0.3 + r3.z * 0.4, 0.52), vec2(0.07, 0.07), vec2(0.004)));
    } else {
      col = mix(col, vec3(0.22, 0.12, 0.06), box2(q, vec2(0.18 + r3.y * 0.2, 0.3), vec2(0.13, 0.3), vec2(0.004)));
      col = mix(col, hash32(vec2(rid, 9.0)) * 0.6, box2(q, vec2(0.55 + r3.z * 0.2, 0.62), vec2(0.11, 0.1), vec2(0.004)));
      float shelf = step(0.82, fract(q.y * 6.0)) * step(0.62, q.x);
      col = mix(col, vec3(0.16, 0.09, 0.05), shelf * step(0.3, r3.y));
    }
  } else if (t == t3.y) {
    if (rd.y > 0.0) { // ceiling with its light
      col = vec3(0.8);
      vec2 q = vec2(h.x / size.x, h.z / size.z);
      float panel = usage == 0
        ? step(0.82, fract(q.x * 3.0)) * step(0.3, fract(q.y * 3.0))
        : 1.0 - smoothstep(0.05, 0.12, length((q - vec2(0.5, 0.5)) * vec2(size.x / size.z, 1.0)));
      col += lamp * panel * 5.0 * lit;
    } else col = usage == 0 ? vec3(0.14, 0.14, 0.15) : vec3(0.28, 0.17, 0.09);
  } else col = wall * 0.82;
  // light falls off away from the window-side lamp
  shade = 0.62 + 0.38 * (1.0 - h.z / size.z);
  // a middle layer: desks, a sofa, a person, a plant
  float tm = size.z * 0.55 / rd.z;
  if (tm < t) {
    vec3 m = ro + rd * tm;
    vec2 q = vec2(m.x, m.y);
    float sil = 0.0;
    vec3 sc = vec3(0.05);
    if (usage == 0) {
      float desk = step(q.y, 0.78) * step(0.7, q.y) + step(q.y, 0.7) * step(0.9, fract(q.x / 1.6));
      float mon = step(0.82, q.y) * step(q.y, 1.18) * step(abs(fract(q.x / 1.6) - 0.5), 0.16);
      sil = max(desk, mon);
      sc = mon > 0.5 ? vec3(0.05, 0.09, 0.14) : vec3(0.22, 0.18, 0.14);
    } else if (r3.z < 0.6) {
      float sofa = box2(q, vec2(size.x * (0.3 + 0.4 * r3.y), 0.45), vec2(0.8, 0.32), vec2(0.01));
      sil = sofa; sc = hash32(vec2(rid, 4.0)) * 0.35;
    }
    float who = hash11(rid * 3.7);
    if (who < (usage == 0 ? 0.35 : 0.3) && lit > 0.5) {
      float px = size.x * (0.2 + 0.6 * hash11(rid * 5.3)) + 0.15 * sin(uTime * TAU * 0.05 * (1.0 + floor(who * 9.0)) + rid);
      float head = 1.0 - smoothstep(0.11, 0.14, length(q - vec2(px, 1.52)));
      float body = box2(q, vec2(px, 1.05), vec2(0.2, 0.34), vec2(0.04));
      if (max(head, body) > 0.4) { sil = 1.0; sc = head > 0.4 ? vec3(0.16, 0.09, 0.06) : hash32(vec2(rid, 8.0)) * 0.3; }
    }
    if (sil > 0.5) { col = sc; shade = 0.75; }
  }
  float level = mix(amb, 1.0, lit);
  vec3 tint = mix(vec3(0.75, 0.85, 1.0), lamp, lit);
  return col * shade * tint * level;
}

void main() {
  int style = int(vF0.x + 0.5);
  float floorH = vF0.y, bayW = vF0.z, seed = vF0.w;
  float winW = vF1.x, winH = vF1.y, tint = vF1.z;
  int usage = int(vF1.w + 0.5);
  float wallLen = vF2.x, bh = vF2.y, groundH = vF2.z, extraFlag = vF2.w;
  vec3 N = normalize(vN);
  vec3 wallCol = toLinear(vColor);
  vec3 T = normalize(cross(vec3(0, 1, 0), N));
  vec3 V = normalize(vWorld - uCamPos);
  vec3 rd = vec3(dot(V, T), V.y, -dot(V, N));

  float u = vUv.x, v = vUv.y;
  vec2 fwm = vec2(fwidth(u), fwidth(v));
  float px = max(max(fwm.x, fwm.y), 1e-4);

  vec4 w5 = WD(5, uWedge), w9 = WD(9, uWedge), w10 = WD(10, uWedge);
  float emisK = w5.w;
  float officeF = w9.w, resiF = w10.x, shopF = w10.y;
  float dayness = WD(14, uWedge).z;
  float wet = w9.y;
  float amb = 0.035 + 0.16 * dayness;

  vec3 albedo = wallCol;
  float rough = 0.75;
  float metal = 0.0;
  int mclass = 0;
  vec3 emissive = vec3(0.0);
  float extra = 0.0;

  // grime shared by all walls
  vec4 nz = noiseT(vec2(u, v) * 0.027 + seed);
  float streak = smoothstep(0.52, 0.85, noiseT(vec2(u * 0.4 + seed * 7.0, v * 0.021)).g);

  float nFloors = max(1.0, floor((bh - groundH) / floorH + 0.5));

  if (v < groundH && groundH > 0.5) {
    // ---------------- shopfronts ----------------
    float sw = max(2.8, wallLen / max(1.0, floor(wallLen / 4.2)));
    float si = floor(u / sw);
    float su = u - si * sw;
    float sid = seed * 91.0 + si * 13.7 + dot(floor(N.xz * 3.0 + 3.0), vec2(1.0, 7.0));
    vec3 sh = hash32(vec2(sid, seed * 31.0));
    float pier = 1.0 - box2(vec2(su, v), vec2(sw * 0.5, 0.0), vec2(sw * 0.5 - 0.18, groundH - 0.75), fwm);
    // fascia band with abstract coloured shapes (never letters)
    if (v > groundH - 0.75) {
      vec3 base = sh.x < 0.3 ? vec3(0.45, 0.05, 0.03) : sh.x < 0.5 ? vec3(0.03, 0.2, 0.12) : sh.x < 0.7 ? vec3(0.55, 0.38, 0.05) : sh.x < 0.85 ? vec3(0.05, 0.08, 0.3) : vec3(0.5, 0.48, 0.44);
      vec2 q = vec2(su - sw * 0.5, v - (groundH - 0.4));
      // ornament: a disc between two diamonds and two beads
      vec2 aq = vec2(abs(q.x), q.y);
      float aa = max(max(fwm.x, fwm.y), 0.008);
      float disc = 1.0 - smoothstep(0.15 - aa, 0.15 + aa, length(q));
      float dia = 1.0 - smoothstep(0.16 - aa, 0.16 + aa, abs(aq.x - sw * 0.2) + abs(aq.y));
      float bead = 1.0 - smoothstep(0.065 - aa, 0.065 + aa, length(aq - vec2(sw * 0.33, 0.0)));
      float rim = 1.0 - box2(vec2(su, v), vec2(sw * 0.5, groundH - 0.4), vec2(sw * 0.5 - 0.1, 0.27), fwm);
      albedo = mix(base, vec3(0.75, 0.62, 0.3), SAT(disc + dia + bead + rim * 0.8));
      emissive = albedo * (sh.y < 0.6 ? 0.55 : 0.0) * (sh.z < shopF ? 1.0 : 0.0) * emisK * (1.0 - dayness * 0.8);
      rough = 0.4;
    } else if (pier > 0.5) {
      albedo = wallCol * (0.7 + 0.5 * nz.r);
      rough = 0.7;
    } else {
      bool open = sh.z < shopF;
      if (!open) { // roller shutter
        float corr = 0.5 + 0.5 * sin(v * 58.0);
        float k = 1.0 - smoothstep(0.02, 0.07, px);
        albedo = vec3(0.2, 0.21, 0.22) * (0.75 + 0.4 * nz.r) * mix(1.0, 0.7 + 0.5 * corr, k);
        albedo = mix(albedo, hash32(vec2(sid, 5.0)) * 0.25, smoothstep(0.6, 0.7, noiseT(vec2(su, v) * 0.19 + sid).b) * 0.7);
        metal = 0.4; rough = 0.45; mclass = 6;
      } else {
        vec3 sz = vec3(sw - 0.36, groundH - 0.75, 5.0);
        vec2 p = vec2(su - 0.18, v);
        vec3 ro = vec3(p, 0.0);
        vec3 d = rd; d.z = max(d.z, 0.05);
        vec3 t3 = (step(vec3(0.0), d) * sz - ro) / d;
        t3.z = sz.z / d.z;
        float t = min(min(t3.x, t3.y), t3.z);
        vec3 h = ro + d * t;
        int kind = int(sh.y * 6.0);
        vec3 col;
        vec2 q = (t == t3.z) ? h.xy : (t == t3.x) ? vec2(h.z, h.y) : h.xz;
        if (t == t3.y) col = d.y > 0.0 ? vec3(0.6) : vec3(0.22, 0.19, 0.16);
        else {
          // shelves of goods: jars with lids, bottles, stacked packets, heaped baskets, gaps
          float cw = kind == 1 ? 0.22 : kind == 3 ? 0.24 : 0.34, ch = kind == 1 ? 0.2 : 0.44;
          vec2 g = q / vec2(cw, ch);
          vec2 cell = floor(g);
          vec2 f = g - cell;
          vec2 fw = max(fwm / vec2(cw, ch), vec2(0.01));
          vec3 hc = hash32(cell + sid);
          float detail = 1.0 - smoothstep(0.14, 0.4, max(fw.x, fw.y)); // too far to resolve: average it
          if (kind == 1) { // herbalist's wall of little drawers
            col = vec3(0.2, 0.085, 0.032) * (0.7 + 0.6 * hc.x);
            col *= 0.8 + 0.45 * smoothstep(0.1, 0.95, f.y);
            col = mix(col, vec3(0.035, 0.014, 0.005), max(step(f.x, 0.07), step(f.y, 0.09)) * detail);
            col = mix(col, vec3(0.75, 0.58, 0.22), (1.0 - smoothstep(0.07, 0.07 + fw.x, length((f - vec2(0.54, 0.52)) * vec2(1.0, 0.9)))) * detail);
          } else {
            vec3 gm = kind == 2 ? vec3(0.55, 0.3, 0.12) : kind == 3 ? vec3(0.3, 0.34, 0.3) : kind == 4 ? vec3(0.5, 0.42, 0.3) : vec3(0.6, 0.28, 0.12);
            vec3 gc = kind == 2 ? mix(vec3(0.78, 0.5, 0.22), vec3(0.32, 0.13, 0.04), hc.x)
                    : kind == 3 ? mix(vec3(0.08, 0.28, 0.16), hc.x < 0.5 ? vec3(0.5, 0.25, 0.04) : vec3(0.65, 0.7, 0.75), hc.y)
                    : kind == 4 ? (hc.x < 0.55 ? vec3(0.78, 0.7, 0.52) : vec3(0.1, 0.22, 0.45))
                    : (hc.x < 0.5 ? vec3(0.62, 0.07, 0.03) : hc.x < 0.75 ? vec3(0.82, 0.6, 0.16) : vec3(0.1, 0.32, 0.18));
            vec3 back = vec3(0.12, 0.085, 0.055);
            float pick = fract(hc.z * 7.31);
            float x = f.x - 0.5, y = f.y - 0.08, mask = 0.0, side = 0.0;
            vec3 item = gc;
            if (pick < 0.32) { // a glass jar and its lid
              float hh = 0.46 + 0.2 * hc.y;
              mask = box2(vec2(x, y), vec2(0.0, hh * 0.5), vec2(0.33, hh * 0.5), fw);
              float lid = box2(vec2(x, y), vec2(0.0, hh + 0.05), vec2(0.25, 0.05), fw);
              item = mix(item, vec3(0.5, 0.06, 0.03), lid);
              mask = max(mask, lid);
              side = x / 0.35;
            } else if (pick < 0.56) { // a pair of bottles
              float bx = abs(x) - 0.23;
              mask = max(box2(vec2(bx, y), vec2(0.0, 0.23), vec2(0.17, 0.23), fw), box2(vec2(bx, y), vec2(0.0, 0.57), vec2(0.055, 0.12), fw));
              item = mix(gc, gc.gbr * 0.8 + 0.08, step(0.0, x));
              side = bx / 0.19;
            } else if (pick < 0.8) { // packets stacked two or three high
              float rows = 2.0 + step(0.5, hc.y);
              float yy = y / 0.23, row = floor(yy);
              float xx = x + (hash11(row * 3.1 + cell.x * 7.7 + cell.y) - 0.5) * 0.16;
              mask = box2(vec2(xx, fract(yy)), vec2(0.0, 0.47), vec2(0.4, 0.42), fw * vec2(1.0, 4.3)) * step(row, rows - 1.0) * step(0.0, y);
              item = gc * (0.75 + 0.4 * hash11(row + hc.x * 31.0));
              side = xx / 0.8;
            } else if (pick < 0.93) { // a basket, heaped
              float tub = box2(vec2(x, y), vec2(0.0, 0.12), vec2(0.4, 0.12), fw);
              vec2 lump = vec2(x * 9.0 + hc.x * 5.0, y * 11.0);
              float heap = 1.0 - smoothstep(0.85, 1.0, length(vec2(x / 0.4, (y - 0.24) / (0.2 + 0.12 * hc.y))));
              heap *= step(0.23, y);
              item = y < 0.24 ? vec3(0.36, 0.2, 0.08) * (0.8 + 0.4 * step(0.5, fract(x * 11.0))) : gc * (0.65 + 0.7 * (1.0 - length(fract(lump) - 0.5)));
              mask = max(tub, heap);
              side = x / 0.55;
            }
            // round things: darker towards the edges, one glint
            item *= 0.42 + 0.72 * sqrt(max(0.0, 1.0 - side * side));
            item += (1.0 - smoothstep(0.04, 0.14, abs(side + 0.35))) * step(pick, 0.56) * 0.16;
            col = mix(back, item, mask);
            col = mix(col, vec3(0.38, 0.24, 0.12), step(f.y, 0.075));  // the shelf's front edge
            col *= 1.0 - 0.62 * smoothstep(0.72, 1.0, f.y);           // and the shadow under the next
            col = mix(mix(back, gm, 0.42), col, detail);
          }
          col *= 1.0 - 0.55 * step(fract(q.x / 1.36), 0.045) * detail; // uprights
        }
        // counter and shopkeeper
        float tm = 1.4 / d.z;
        if (tm < t) {
          vec3 m = ro + d * tm;
          if (m.y < 0.95 && m.x > sz.x * 0.12 && m.x < sz.x * 0.88) { // counter with a glass case of trays
            col = vec3(0.24, 0.15, 0.085) * (0.85 + 0.3 * noiseT(vec2(m.x * 0.9, m.y * 0.12) + sid).r);
            if (m.y > 0.42 && m.y < 0.85) {
              vec2 c2 = vec2(m.x * 5.5, (m.y - 0.42) * 7.0);
              float bun = 1.0 - smoothstep(0.26, 0.46, length((fract(c2) - vec2(0.5, 0.38)) * vec2(0.85, 1.2)));
              float far = smoothstep(0.03, 0.1, px);
              col = mix(mix(vec3(0.17, 0.17, 0.15), hash32(floor(c2) + sid) * vec3(0.75, 0.4, 0.16) + vec3(0.12, 0.07, 0.03), bun), vec3(0.28, 0.2, 0.11), far);
              col += 0.12 * (1.0 - smoothstep(0.0, 0.05, abs(fract((m.x + m.y) * 0.8) - 0.5))); // the glass catches light
            }
            if (m.y > 0.9) col *= 2.2;
          }
          float kx = sz.x * (0.3 + 0.4 * sh.x);
          if (length(vec2(m.x - kx, m.y - 1.55)) < 0.13) col = vec3(0.35, 0.2, 0.13);
          else if (abs(m.x - kx) < 0.23 && m.y > 0.95 && m.y < 1.4) col = hash32(vec2(sid, 2.0)) * 0.5 + 0.1;
        }
        vec3 lamp = sh.x < 0.65 ? vec3(1.0, 0.74, 0.44) : vec3(0.92, 0.97, 1.0);
        float fall = 0.55 + 0.45 * (1.0 - h.z / sz.z);
        float lvl = mix(amb * 2.5, 1.5, smoothstep(0.0, 1.0, emisK * 1.4));
        emissive = col * lamp * fall * lvl;
        albedo = vec3(0.01);
        rough = 0.9;
      }
    }
  } else if (style == 5) {
    // ---------------- the building, cut open ----------------
    float j = floor((v - groundH) / floorH);
    float cv = (v - groundH) - j * floorH;
    float rw = 3.6;
    float i = floor(u / rw);
    float cu = u - i * rw;
    float rid = seed * 53.0 + i * 7.3 + j * 3.1;
    float slab = step(cv, 0.32);
    float party = step(cu, 0.14);
    if (slab > 0.5 || party > 0.5) {
      albedo = vec3(0.46, 0.43, 0.39) * (0.7 + 0.5 * noiseT(vec2(u, v) * 0.7).r);
      float rebar = (1.0 - smoothstep(0.012, 0.03, abs(cv - 0.16))) * step(0.6, fract(u * 3.0)) * slab;
      albedo = mix(albedo, vec3(0.18, 0.07, 0.03), rebar);
    } else {
      float lp = usage == 0 ? officeF : resiF;
      float lit = step(hash11(rid), lp);
      vec3 lamp = lampColor(hash11(rid * 2.1), usage);
      vec3 c = room(vec2(cu - 0.14, cv - 0.32), vec3(rw - 0.14, floorH - 0.32, 3.2), rd, rid, lit, lamp, usage, amb * 2.2);
      // each tenant paints its own walls, and life goes on right up to the cut
      vec3 own = hash32(vec2(j + seed * 91.0, floor(i / 3.0) + 5.0));
      c *= mix(vec3(1.0), 0.35 + 1.2 * own, 0.5 - 0.28 * dayness);
      vec2 q = vec2(cu - 0.14, cv - 0.32);
      // shade gathers under the slab above and in the corners, so each floor reads as a room with depth
      c *= (0.45 + 0.55 * smoothstep(0.0, 0.6, min(q.x, rw - 0.14 - q.x))) * (0.3 + 0.7 * smoothstep(0.0, 1.05, floorH - 0.32 - q.y));
      float level = lit > 0.5 ? 0.62 * max(max(lamp.r, lamp.g), lamp.b) : 0.2;
      vec3 prop = vec3(-1.0);
      float dx = 0.5 + 2.4 * hash11(rid * 3.3);
      if (box2(q, vec2(dx, 0.72), vec2(0.62, 0.035), vec2(0.008)) > 0.5 || (abs(abs(q.x - dx) - 0.56) < 0.025 && q.y < 0.72)) prop = vec3(0.36, 0.22, 0.1);
      if (box2(q, vec2(dx + 0.12, 0.98), vec2(0.2, 0.14), vec2(0.008)) > 0.5) prop = vec3(0.1, 0.35, 0.55) * 2.0;
      float who = hash11(rid * 5.9);
      if (who < 0.72) {
        float px = dx - 0.62 + 0.04 * sin(uTime * TAU * 0.08 * (1.0 + floor(who * 6.0)) + rid);
        float sit = who < 0.45 ? 0.0 : 0.34;
        vec3 shirt = hash32(vec2(rid, 31.0)) * 0.75 + 0.05;
        if (box2(q, vec2(px, 0.86 + sit), vec2(0.15, 0.28), vec2(0.008)) > 0.5) prop = shirt;
        if (length(q - vec2(px, 1.27 + sit)) < 0.12) prop = q.y > 1.3 + sit ? vec3(0.03, 0.02, 0.015) : vec3(0.7, 0.45, 0.3);
        if (box2(q, vec2(px + (sit > 0.0 ? 0.0 : 0.17), 0.3 + sit * 0.4), vec2(sit > 0.0 ? 0.1 : 0.2, sit > 0.0 ? 0.34 : 0.09), vec2(0.008)) > 0.5) prop = vec3(0.04, 0.05, 0.09);
      }
      float gx = fract(dx * 0.37 + 0.41) * 2.9 + 0.25;
      if (hash11(rid * 8.7) < 0.55) {
        if (box2(q, vec2(gx, 0.17), vec2(0.14, 0.17), vec2(0.008)) > 0.5) prop = vec3(0.5, 0.2, 0.1);
        if (length((q - vec2(gx, 0.66)) * vec2(1.25, 0.85)) < 0.3 + 0.08 * noiseT(q * 1.9 + rid).r) prop = vec3(0.05, 0.28, 0.06) * (0.6 + 1.2 * noiseT(q * 4.0).g);
      }
      if (prop.x >= 0.0) c = prop * level;
      emissive = c * (lit > 0.5 ? 1.15 * emisK + 0.3 * dayness : 0.55 - 0.2 * dayness);
      albedo = vec3(0.015);
      rough = 0.9;
    }
  } else {
    // ---------------- regular floors ----------------
    float vv = v - groundH;
    float j = floor(vv / floorH);
    float i = floor(u / bayW);
    float cu = u / bayW - i;
    float cv = vv / floorH - j;
    float faceId = dot(floor(N.xz * 2.5 + 3.0), vec2(1.0, 11.0));
    float roomI = usage == 0 ? floor((i + floor(hash11(j * 1.3 + seed) * 3.0)) / 3.0) : i;
    float rid = seed * 913.0 + roomI * 17.31 + j * 5.77 + faceId * 3.0;
    float fid = seed * 37.0 + j * 2.13;
    bool sweep = (uWedge == 14 || uWedge == 19) && usage == 0;
    float lp = usage == 0 ? officeF : usage == 1 ? resiF : mix(resiF, officeF, 0.4);
    float order = usage == 0 ? hash11(fid) * 0.72 + hash11(rid) * 0.28 : hash11(rid);
    if (sweep) order = SAT(j / nFloors) * 0.68 + hash11(fid) * 0.2 + hash11(rid) * 0.12;
    float lit = step(order, lp);
    vec3 lamp = lampColor(hash11(rid * 1.91 + (usage == 0 ? seed : 0.0)), usage);
    if (usage == 0) lamp = lampColor(hash11(seed * 7.7 + floor(j / 6.0) * 0.1), 0);
    // every office block keeps its own lamps: warmer or cooler, dimmer or brighter than its neighbour
    if (usage == 0) {
      float own = hash11(seed * 23.0 + 0.17);
      if (own > 0.5) lamp = mix(lamp, vec3(1.0, 0.72, 0.42), (own - 0.5) * 1.8);
      lamp *= 0.34 + 0.76 * hash11(seed * 41.0 + 0.4) * hash11(seed * 41.0 + 0.4) + 0.12;
      if (uWedge == 15) lamp *= 0.62;   // the show is the thing: offices step back
    }
    float bright = (usage == 0 ? 0.85 : 0.95) * (0.65 + 0.7 * hash11(rid * 4.3));

    vec2 fc = vec2(fwm.x / bayW, fwm.y / floorH);
    float lodB = smoothstep(0.22, 0.6, fc.x);
    float lodF = smoothstep(0.2, 0.55, fc.y);

    float glass = 0.0;
    float frame = 0.0;
    float areaFrac = 0.8;
    vec3 glassTint = mix(vec3(0.03, 0.07, 0.1), vec3(0.04, 0.09, 0.07), tint);
    if (tint > 1.5) glassTint = vec3(0.11, 0.075, 0.025);
    if (tint > 2.5) glassTint = vec3(0.08, 0.1, 0.12);

    if (style == 0 || style == 9) { // curtain wall
      float mull = 1.0 - box2(vec2(cu, cv), vec2(0.5, 0.5), vec2(0.5 - 0.035 / bayW, 0.5 - 0.03 / floorH), fc);
      float spandrel = 1.0 - smoothstep(0.2 - fc.y, 0.2 + fc.y, cv);
      glass = (1.0 - mull) * (1.0 - spandrel);
      frame = mull;
      areaFrac = 0.74;
      albedo = mix(glassTint * 1.25, vec3(0.32, 0.34, 0.36), mull);
      albedo = mix(albedo, glassTint * 1.8 + 0.015, spandrel * (1.0 - mull));
      rough = mix(0.05, 0.35, mull);
      metal = mix(0.0, 0.7, mull);
      mclass = mull > 0.5 ? 6 : 3;
    } else if (style == 1) { // ribbon windows between white or stone bands
      float band = 1.0 - smoothstep(0.34 - fc.y, 0.34 + fc.y, cv);
      float mull = 1.0 - smoothstep(0.025, 0.045 + fc.x, abs(fract(cu + 0.5) - 0.5));
      glass = (1.0 - band) * (1.0 - mull);
      frame = mull * (1.0 - band);
      areaFrac = 0.62;
      albedo = mix(glassTint, wallCol * (0.8 + 0.4 * nz.r) * (1.0 - 0.3 * streak), band);
      albedo = mix(albedo, vec3(0.12), frame);
      rough = mix(0.06, 0.7, band);
      mclass = glass > 0.5 ? 3 : 0;
    } else if (style == 2 || style == 3 || style == 8) { // punched windows in tile or render
      float ww = winW, wh = winH;
      vec2 c = vec2(cu - 0.5, cv - 0.56);
      float win;
      if (style == 8) { // arched colonial windows
        vec2 q = vec2(c.x * bayW, c.y * floorH);
        float hw = ww * bayW * 0.5, hh = wh * floorH * 0.5;
        float rect = box2(q, vec2(0.0, -hw * 0.3), vec2(hw, hh - hw * 0.3), fwm);
        float arc = 1.0 - smoothstep(hw - px, hw + px, length(q - vec2(0.0, hh - hw * 0.6)));
        win = max(rect, arc * step(hh - hw * 0.6, q.y));
      } else if (style == 3) {
        win = max(box2(c, vec2(-0.2, 0.0), vec2(ww * 0.28, wh * 0.5), fc), box2(c, vec2(0.2, 0.0), vec2(ww * 0.28, wh * 0.5), fc));
      } else win = box2(c, vec2(0.0), vec2(ww * 0.5, wh * 0.5), fc);
      areaFrac = ww * wh;
      vec2 inner = vec2(0.055 / bayW, 0.055 / floorH);
      float pane = style == 3
        ? max(box2(c, vec2(-0.2, 0.0), vec2(ww * 0.28, wh * 0.5) - inner, fc), box2(c, vec2(0.2, 0.0), vec2(ww * 0.28, wh * 0.5) - inner, fc))
        : style == 8 ? win : box2(c, vec2(0.0), vec2(ww * 0.5, wh * 0.5) - inner, fc);
      float mid = 1.0 - smoothstep(0.012, 0.03 + fc.x, abs(c.x - (style == 3 ? 0.2 * sign(c.x) : 0.0)));
      pane *= 1.0 - mid * (style == 8 ? 0.0 : 1.0);
      frame = SAT(win - pane);
      glass = pane;
      // wall finish: mosaic tile in faded pastels, or painted render
      vec3 wc = wallCol;
      float tile = 0.1;
      vec2 q = vec2(u, v) / tile;
      vec2 fq = fwm / tile;
      float vk = 1.0 - smoothstep(0.3, 0.9, max(fq.x, fq.y));
      float grout = max(1.0 - smoothstep(0.06 - fq.x, 0.06 + fq.x, abs(fract(q.x) - 0.5) - 0.0), 0.0);
      grout = max((1.0 - smoothstep(0.0, 0.1 + fq.x, fract(q.x))), (1.0 - smoothstep(0.0, 0.1 + fq.y, fract(q.y)))) * vk;
      wc *= 1.0 + (hash12(floor(q)) - 0.5) * 0.24 * vk;
      wc = mix(wc, vec3(0.25, 0.24, 0.22), grout * 0.6 * step(extraFlag, 0.5));
      wc *= 0.82 + 0.36 * nz.r;
      wc *= 1.0 - 0.38 * streak;
      // floor ledge
      float ledge = 1.0 - smoothstep(0.045 - fc.y, 0.045 + fc.y, cv);
      wc = mix(wc, wc * 1.35 + 0.02, ledge);
      wc *= 1.0 - 0.35 * (1.0 - smoothstep(0.045, 0.14, cv)) * (1.0 - ledge); // shadow under ledge
      // sill and head shadow
      float sill = box2(c, vec2(0.0, -wh * 0.5 - 0.035), vec2(ww * 0.55, 0.028), fc);
      wc = mix(wc, vec3(0.45, 0.43, 0.4), sill);
      albedo = mix(wc, vec3(0.4, 0.42, 0.43), frame);
      albedo = mix(albedo, glassTint * 0.5, glass);
      // air conditioner under some windows, with its drip stain
      float acr = hash11(i * 3.17 + j * 7.9 + seed * 11.0 + faceId);
      if (acr < 0.42 && style != 8) {
        vec2 ac = vec2((cu - 0.5) * bayW - (acr < 0.21 ? -0.3 : 0.3), cv * floorH - 0.36);
        float bx = box2(ac, vec2(0.0), vec2(0.34, 0.2), fwm);
        if (bx > 0.01) {
          vec3 unit = vec3(0.5, 0.5, 0.47) * (0.7 + 0.5 * hash11(acr * 77.0));
          float fan = 1.0 - smoothstep(0.14, 0.16, length(ac - vec2(-0.09, 0.0)));
          unit *= 1.0 - 0.55 * fan * (0.6 + 0.4 * step(0.5, fract(ac.y * 28.0)));
          albedo = mix(albedo, unit, bx);
          glass *= 1.0 - bx; frame *= 1.0 - bx;
        }
        float drip = box2(ac, vec2(0.12, -0.75), vec2(0.07, 0.55), vec2(0.06));
        albedo *= 1.0 - 0.3 * drip * (1.0 - bx) * (1.0 - glass);
      }
      rough = glass > 0.5 ? 0.07 : 0.72;
      mclass = glass > 0.5 ? 3 : 0;
    } else if (style == 4) { // round portholes
      vec2 q = vec2((cu - 0.5) * bayW, (cv - 0.52) * floorH);
      float r = min(bayW, floorH) * 0.34;
      float d = length(q);
      glass = 1.0 - smoothstep(r - px, r + px, d);
      frame = (1.0 - smoothstep(r + 0.1 - px, r + 0.1 + px, d)) - glass;
      areaFrac = 0.36;
      albedo = mix(wallCol * (0.85 + 0.3 * nz.r), vec3(0.18, 0.19, 0.2), frame);
      albedo = mix(albedo, glassTint, glass);
      metal = glass > 0.5 ? 0.0 : 0.5; rough = glass > 0.5 ? 0.05 : 0.4;
      mclass = glass > 0.5 ? 3 : 6;
    } else if (style == 6) { // podium: stone with tall display glazing
      float w = box2(vec2(cu, cv), vec2(0.5, 0.5), vec2(0.4, 0.34), fc);
      glass = w * step(j, 2.5);
      areaFrac = 0.5;
      vec3 st = wallCol * (0.8 + 0.4 * nz.r);
      st *= 1.0 - 0.25 * (1.0 - smoothstep(0.02, 0.06 + fc.y, abs(fract(cv * 3.0) - 0.5)));
      albedo = mix(st, glassTint, glass);
      rough = glass > 0.5 ? 0.07 : 0.65;
      mclass = glass > 0.5 ? 3 : 0;
    }

    if (style == 9) { // the great diagonal braces
      float s = wallLen;
      float a = abs(fract((u / s + v / (s * 1.0)) * 0.5) - 0.5) * 2.0 * s * 0.7;
      float b = abs(fract((u / s - v / (s * 1.0)) * 0.5) - 0.5) * 2.0 * s * 0.7;
      float br = 1.0 - smoothstep(0.7, 0.7 + px * 1.5, min(a, b));
      br = max(br, 1.0 - smoothstep(0.5, 0.5 + px * 1.5, min(u, wallLen - u)));
      albedo = mix(albedo, vec3(0.62, 0.64, 0.66), br);
      glass *= 1.0 - br;
      metal = mix(metal, 0.6, br); rough = mix(rough, 0.3, br);
      if (br > 0.5) mclass = 6;
      emissive += vec3(0.55, 0.78, 1.0) * br * 1.6 * emisK * (1.0 - dayness) * WD(7, uWedge).w;
    }

    // rooms behind the glass
    if (glass > 0.003) {
      float rwm = bayW * (usage == 0 ? 3.0 : 1.0);
      float rx = usage == 0 ? mod(u + floor(hash11(j * 1.3 + seed) * 3.0) * bayW, rwm) : cu * bayW;
      float detail = 1.0 - max(lodB, lodF);
      vec3 inside;
      if (detail > 0.01) {
        inside = room(vec2(rx, cv * floorH), vec3(rwm, floorH, usage == 0 ? 7.0 : 4.2), rd, rid, lit, lamp, usage, amb);
        // curtains and blinds
        float cr = hash11(rid * 6.1);
        if (usage != 0 && cr < 0.55) {
          float side = cr < 0.28 ? step(cu, 0.5 - winW * 0.5 + winW * (0.2 + cr)) : step(0.5 + winW * 0.5 - winW * (cr - 0.15), cu);
          vec3 cc = hash32(vec2(rid, 12.0)) * 0.5 + 0.25;
          inside = mix(inside, cc * (0.85 + 0.15 * sin(cu * bayW * 40.0)) * mix(vec3(amb), lamp * 0.8, lit), side);
        } else if (usage == 0 && cr < 0.3) {
          float blind = step(1.0 - 0.7 * hash11(rid * 8.0), cv);
          inside = mix(inside, vec3(0.5, 0.5, 0.48) * (0.8 + 0.2 * step(0.5, fract(cv * floorH * 14.0))) * mix(vec3(amb), lamp, lit), blind);
        }
      } else inside = vec3(0.0);
      vec3 flatCol = vec3(0.55, 0.52, 0.48) * mix(vec3(amb), lamp, lit);
      inside = mix(flatCol, inside, detail);
      float k = lit > 0.5 ? bright * emisK : 0.5;
      // by day the pane mirrors the sky and the rooms behind it sink into shade, nearly colourless
      float lum = dot(inside, vec3(0.3, 0.55, 0.15));
      inside = mix(inside, lum * vec3(0.88, 0.98, 1.1), SAT(dayness * (0.82 - 0.42 * lit)));
      emissive += inside * k * glass * 1.05 * (1.0 - dayness * (usage == 0 ? 0.62 : 0.6));
    }

    // far away: average over the window grid so towers shimmer instead of aliasing
    if (lodB > 0.0 || lodF > 0.0) {
      float lod = max(lodB, lodF);
      float litAvg;
      if (lodF < 0.99) {
        // floors still read: per floor brightness
        float o2 = hash11(fid) * 0.72 + hash11(seed * 913.0 + floor(u / (bayW * 7.0)) * 3.3 + j) * 0.28;
        if (usage != 0) o2 = hash11(seed * 913.0 + floor(u / (bayW * 2.0)) * 17.31 + j * 5.77);
        if (sweep) o2 = SAT(j / nFloors) * 0.68 + hash11(fid) * 0.32;
        litAvg = step(o2, lp);
        litAvg = mix(litAvg, lp, lodF);
      } else litAvg = lp;
      vec3 lampAvg = usage == 0 ? lamp : vec3(0.97, 0.76, 0.52);
      vec3 farE = lampAvg * (litAvg * 0.62 * emisK + (1.0 - litAvg) * 0.02 * (0.3 + dayness)) * areaFrac * 0.8;
      // from far off at night a block is a dark mass pricked with separate lights, not a glowing slab
      float away = (1.0 - dayness) * smoothstep(260.0, 1100.0, vViewDist);
      if (away > 0.001) {
        float lv = max(0.0, log2(px * 2.4 / bayW));
        vec3 pricks = vec3(0.0);
        for (int m = 0; m < 2; m++) {
          float level = floor(lv) + float(m);
          vec2 cell = floor(vec2(u, vv) / (vec2(bayW, floorH) * exp2(level)));
          vec2 h = hash32(cell + vec2(seed * 913.0 + faceId * 3.0, level * 71.0 + seed * 57.0)).xy;
          vec3 tone = h.y < 0.64 ? vec3(1.0, 0.66, 0.33) : h.y < 0.86 ? vec3(1.0, 0.9, 0.74) : vec3(0.58, 0.8, 1.0);
          float share = SAT(lp) * 0.34;
          pricks += tone * step(h.x, share) * (0.5 + 1.5 * fract(h.x / max(share, 1e-3) * 7.3)) * (m == 0 ? 1.0 - fract(lv) : fract(lv));
        }
        farE = mix(farE, pricks * emisK * 1.9 * areaFrac + lampAvg * lp * 0.045 * emisK, away);
      }
      if (style == 9) farE += vec3(0.55, 0.78, 1.0) * 0.06 * emisK * (1.0 - dayness) * WD(7, uWedge).w;
      emissive = mix(emissive, farE, lod);
      vec3 farA = (style == 0 || style == 9) ? glassTint * 1.4 + 0.03 : mix(wallCol * (0.75 + 0.3 * nz.r), glassTint, areaFrac);
      albedo = mix(albedo, farA, lod);
      if (areaFrac > 0.55) { rough = mix(rough, 0.1, lod); mclass = 3; metal = mix(metal, 0.0, lod); }
      else { rough = mix(rough, 0.6, lod); if (lod > 0.5) { mclass = 0; metal = 0.0; } }
    }
    // mirror-glass towers vary pane by pane
    if (mclass == 3 && (style == 0 || style == 9)) {
      vec3 jt = hash32(vec2(i * 1.7 + seed * 31.0, j * 2.9 + faceId)) - 0.5;
      N = normalize(N + (T * jt.x + vec3(0, jt.y, 0)) * 0.018 * (1.0 - max(lodB, lodF)));
    }
  }

  // 8 p.m.: the towers play the light show on their own skins, in time with the music's beat
  if (uWedge == 15 && usage == 0 && bh > 55.0) {
    float on = (1.0 - dayness) * WD(7, uWedge).w;
    float beat = (uTime - 62.25) / 0.9375;
    float h0 = hash11(seed * 61.0 + 2.0);
    float ci = floor(fract(h0 * 3.7 + floor(beat / 2.0) * 0.2) * 5.0);
    vec3 cc = ci < 0.5 ? vec3(0.05, 0.7, 1.0) : ci < 1.5 ? vec3(1.0, 0.1, 0.55) : ci < 2.5 ? vec3(1.0, 0.55, 0.08) : ci < 3.5 ? vec3(0.1, 1.0, 0.45) : vec3(0.45, 0.2, 1.0);
    float w = max(0.45, px * 0.8), thin = 0.45 / w;
    float edge = (1.0 - smoothstep(w, w + px, min(u, wallLen - u))) * (0.35 + 0.65 * thin);
    float pulse = 0.72 + 0.28 * cos(TAU * beat);
    float L;
    if (h0 < 0.4) {          // uprights with a wave climbing them
      L = edge * (0.45 + 0.55 * smoothstep(0.35, 1.0, sin(v * 0.07 - beat * PI + h0 * 40.0)));
    } else if (h0 < 0.72) {  // bands of floors rising on the beat
      float f = fract(v / (floorH * 7.0) - beat * 0.25);
      float bw = max(0.04, px / (floorH * 7.0));
      L = (1.0 - smoothstep(bw, bw * 1.6, abs(f - 0.5))) * 0.8 + edge * 0.25;
    } else {                 // a lit crown and a slow wash
      L = step(bh - 7.0, v) * 0.9 + 0.16 * SAT(v / bh) * (0.5 + 0.5 * sin(v * 0.03 + u * 0.05 - beat * 1.3));
    }
    emissive += cc * L * pulse * 2.6 * emisK * on;
  }

  // crown lights on some towers
  if (extraFlag > 1.5 && v > bh - 2.4) {
    vec3 cc = extraFlag > 3.5 ? vec3(1.0, 0.35, 0.25) : extraFlag > 2.5 ? vec3(0.25, 0.75, 1.0) : vec3(1.0, 0.8, 0.45);
    emissive += cc * 2.2 * emisK * (1.0 - dayness) * max(WD(7, uWedge).w, 0.25);
  }
  if (wet > 0.01) { albedo *= 1.0 - 0.2 * wet; rough *= 1.0 - 0.35 * wet; }

  writeG(albedo, rough, N, metal, uWedge, mclass, emissive, extra);
}
`;
