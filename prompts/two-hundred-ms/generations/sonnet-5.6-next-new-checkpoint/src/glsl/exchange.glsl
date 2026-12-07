// The operator's switching room. Units metres; the aisle runs along -z.
uniform float uPulse;   // z of our light on the overhead tray
const vec3 AMB = vec3(1.0, 0.50, 0.13);
const float HALF = 0.62;    // half width of the aisle
const float RH = 2.2;

struct H { float t; vec3 n; int m; };

void boxH(inout H h, vec3 ro, vec3 inv, vec3 mn, vec3 mx, int m) {
  vec2 a = iBox(ro, inv, mn, mx);
  if (a.x < a.y && a.x > 0.0 && a.x < h.t) { h.t = a.x; h.n = boxNormal(ro + a.x / inv, mn, mx); h.m = m; }
}

// a cable lying along the aisle
void cableH(inout H h, vec3 ro, vec3 rd, vec2 c, float r) {
  vec2 o = ro.xy - c;
  float a = dot(rd.xy, rd.xy), b = dot(o, rd.xy), k = b * b - a * (dot(o, o) - r * r);
  if (k <= 0.0 || a < 1e-9) return;
  float t = (-b - sqrt(k)) / a;
  float z = ro.z + rd.z * t;
  if (t > 0.0 && t < h.t && z > -11.0 && z < 1.6) { h.t = t; h.n = vec3((o + rd.xy * t) / r, 0.0); h.m = 6; }
}

H trace(vec3 ro, vec3 rd) {
  H h; h.t = 30.0; h.m = -1; h.n = vec3(0.0, 1.0, 0.0);
  vec3 inv = 1.0 / (rd + vec3(1e-7) * step(abs(rd), vec3(1e-7)));
  if (rd.y < 0.0) { float t = -ro.y / rd.y; if (t > 0.0 && t < h.t) { h.t = t; h.m = 0; } }
  if (rd.y > 0.0) { float t = (3.2 - ro.y) / rd.y; if (t > 0.0 && t < h.t) { h.t = t; h.m = 1; h.n = vec3(0.0, -1.0, 0.0); } }
  // racks, one cabinet at a time along the aisle
  float zc = floor(ro.z / 0.62);
  for (int side = uZero; side < 2; side++) {
    float x0 = side == 0 ? -HALF - 0.8 : HALF, x1 = side == 0 ? -HALF : HALF + 0.8;
    boxH(h, ro, inv, vec3(x0, 0.0, -11.0), vec3(x1, RH, 1.6), 2);
  }
  // cable ladder overhead: two stringers and rungs
  boxH(h, ro, inv, vec3(-0.33, 2.44, -11.0), vec3(-0.30, 2.50, 2.0), 3);
  boxH(h, ro, inv, vec3(0.30, 2.44, -11.0), vec3(0.33, 2.50, 2.0), 3);
  if (rd.y > 0.0) {
    float t = (2.455 - ro.y) / rd.y;
    vec3 p = ro + rd * t;
    if (t > 0.0 && t < h.t && abs(p.x) < 0.3 && abs(fract(p.z / 0.25) - 0.5) < 0.06) { h.t = t; h.m = 3; h.n = vec3(0.0, -1.0, 0.0); }
  }
  // fibre raceway (yellow) riding on the ladder
  boxH(h, ro, inv, vec3(-0.12, 2.46, -11.0), vec3(0.12, 2.475, 2.0), 4);
  boxH(h, ro, inv, vec3(-0.135, 2.475, -11.0), vec3(-0.12, 2.55, 2.0), 4);
  boxH(h, ro, inv, vec3(0.12, 2.475, -11.0), vec3(0.135, 2.55, 2.0), 4);
  // its snap-on couplers, and the threaded rods that hang the ladder from the slab
  for (int i = uZero; i < 6; i++) {
    float z = -0.55 - 1.83 * float(i);
    boxH(h, ro, inv, vec3(-0.146, 2.455, z - 0.045), vec3(-0.12, 2.562, z + 0.045), 7);
    boxH(h, ro, inv, vec3(0.12, 2.455, z - 0.045), vec3(0.146, 2.562, z + 0.045), 7);
    float zr = 0.2 - 1.5 * float(i);
    boxH(h, ro, inv, vec3(-0.352, 2.42, zr - 0.006), vec3(-0.34, 3.2, zr + 0.006), 3);
    boxH(h, ro, inv, vec3(0.34, 2.42, zr - 0.006), vec3(0.352, 3.2, zr + 0.006), 3);
    boxH(h, ro, inv, vec3(-0.36, 2.425, zr - 0.02), vec3(0.36, 2.44, zr + 0.02), 3);
  }
  // power and copper bundles laid along the cabinet tops
  for (int i = uZero; i < 6; i++) {
    float side = i < 3 ? -1.0 : 1.0;
    int k = i - (i / 3) * 3;
    vec2 c = vec2(side * (HALF + (k == 0 ? 0.10 : k == 1 ? 0.152 : 0.128)), RH + (k == 2 ? 0.068 : 0.026));
    cableH(h, ro, rd, c, 0.026);
  }
  // far wall with the duct entry
  if (rd.z < 0.0) { float t = (-11.0 - ro.z) / rd.z; if (t > 0.0 && t < h.t) { h.t = t; h.m = 5; h.n = vec3(0.0, 0.0, 1.0); } }
  return h;
}

vec3 ledColor(float h) { return h < 0.62 ? vec3(0.08, 1.0, 0.25) : (h < 0.9 ? vec3(1.0, 0.55, 0.05) : vec3(0.15, 0.4, 1.0)); }

vec3 lightRoom(vec3 p, vec3 n, vec3 V, vec3 alb, float rough, vec3 F0, float metal) {
  vec3 col = vec3(0.0);
  // linear luminaires along the ceiling, every 2.4 m
  float zb = floor(p.z / 2.4) * 2.4 + 1.2;
  for (int i = uZero; i < 3; i++) {
    float z = zb + float(i - 1) * 2.4;
    vec3 lp = vec3(0.0, 3.1, clamp(p.z, z - 0.6, z + 0.6));
    vec3 L = lp - p; float d = length(L); L /= d;
    col += brdf(n, V, L, alb, max(rough, 0.2), F0, metal, vec3(0.8, 0.88, 1.0) * 1.5 * saturate(L.y + 0.25) / (d * d + 0.8));
  }
  col += alb * vec3(0.022, 0.026, 0.034);
  return col;
}

vec3 shade(H h, vec3 ro, vec3 rd, out float refl) {
  vec3 p = ro + rd * h.t;
  vec3 n = h.n, V = -rd;
  vec3 alb = vec3(0.1), F0 = vec3(0.04), emis = vec3(0.0); float rough = 0.5, metal = 0.0;
  float foot = pxAt(h.t);
  refl = 0.0;
  if (h.m == 0) {
    vec2 g = p.xz / 0.6;
    float joint = smoothstep(0.494 - foot, 0.499, max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)));
    alb = vec3(0.17, 0.18, 0.19) * (0.85 + 0.3 * hash12(floor(g))) * (1.0 - 0.7 * joint) * (0.9 + 0.2 * fbm(p.xz * 23.0, 3));
    // perforated tiles in the middle of the aisle
    if (abs(p.x) < 0.3) { vec2 q = p.xz / 0.032; alb *= 1.0 - 0.8 * smoothstep(0.36, 0.28, length(fract(q) - 0.5)) * smoothstep(0.02, 0.006, foot); }
    rough = 0.16; refl = 0.09;
  } else if (h.m == 1) {
    alb = vec3(0.12); rough = 0.8;
    if (abs(p.x) < 0.09 && abs(fract(p.z / 2.4) - 0.5) < 0.26) emis = vec3(0.75, 0.85, 1.0) * 3.0;
  } else if (h.m == 2) {
    if (abs(n.x) > 0.5) {
      // equipment front: shelves of 1U..4U gear, patch panels, vents and status lamps
      float z = p.z, y = p.y;
      float cab = floor(z / 0.6), zl = fract(z / 0.6) * 0.6;
      float uh = 0.0889;
      float unit = floor(y / uh), yl = y - unit * uh;
      vec3 s = hash32(vec2(cab * 3.0 + (p.x > 0.0 ? 91.0 : 0.0), floor(unit / 2.0)));
      float rail = step(zl, 0.045) + step(0.555, zl);
      alb = vec3(0.028, 0.03, 0.034); rough = 0.34; F0 = vec3(0.2); metal = 0.4;
      if (rail > 0.0) {
        alb = vec3(0.1, 0.105, 0.115); metal = 0.7;
        if (length(vec2(min(zl, 0.6 - zl) - 0.022, yl - uh * 0.5)) < 0.006) alb = vec3(0.01);
      } else if (y > 0.12 && y < 2.08) {
        float seam = smoothstep(0.0035 + foot, 0.0, min(yl, uh - yl));
        alb *= 1.0 - 0.8 * seam;
        if (s.x < 0.34) {
          // fibre patch panel: rows of blue and green adapters
          vec2 g = vec2((zl - 0.06) / 0.0165, yl / (uh * 0.5));
          vec2 f = (fract(g) - 0.5) * vec2(0.0165, uh * 0.5);
          if (zl > 0.06 && zl < 0.54 && sdRRect(f, vec2(0.0062, 0.0105), 0.0012) < 0.0) {
            alb = hash12(floor(g) + cab) < 0.8 ? vec3(0.015, 0.12, 0.5) : vec3(0.03, 0.34, 0.14); metal = 0.0; F0 = vec3(0.04);
            if (sdRRect(f, vec2(0.0025, 0.004), 0.0008) < 0.0) alb = vec3(0.004);
            if (hash12(floor(g) + 17.0 + unit) > 0.35 && length(f) < 0.0046) { alb = vec3(0.7, 0.52, 0.03); }
          }
        } else if (s.x < 0.7) {
          // line cards with cages and lamps
          vec2 g = vec2((zl - 0.06) / 0.04, yl / uh);
          vec2 f = (fract(g) - 0.5) * vec2(0.04, uh);
          if (zl > 0.06 && zl < 0.54) {
            if (sdRRect(f - vec2(0.0, -0.012), vec2(0.016, 0.014), 0.002) < 0.0) { alb = vec3(0.012); F0 = vec3(0.3); metal = 0.6; }
            vec2 lf = f - vec2(-0.008, 0.021);
            float blink = step(0.35, hash12(vec2(floor(g.x) + cab * 31.0 + unit * 7.0, floor(uTime * 2.4 + hash12(floor(g)) * 7.0))));
            for (int k = uZero; k < 2; k++) {
              float d = length(lf - vec2(float(k) * 0.011, 0.0));
              float on = k == 0 ? 1.0 : blink;
              emis += ledColor(hash12(floor(g) + unit + float(k) * 3.0)) * on * (smoothstep(0.0028 + foot * 0.6, 0.0012, d) * 5.0 + 0.00002 / (d * d + 0.00002) * 0.1) * min(1.0, 0.006 / (foot + 1e-5));
            }
          }
        } else if (s.x < 0.88) {
          vec2 q = vec2(zl, y) / 0.0075;
          q.x += 0.5 * mod(floor(q.y), 2.0);
          alb *= 1.0 - 0.9 * smoothstep(0.42, 0.28, length(fract(q) - 0.5)) * smoothstep(0.008, 0.002, foot) * step(0.07, zl) * step(zl, 0.53);
          metal = 0.9; F0 = vec3(0.3);
        } else {
          alb = vec3(0.14, 0.15, 0.16); metal = 0.8; F0 = vec3(0.4); rough = 0.28;
          if (abs(zl - 0.1) < 0.02 && abs(yl - uh * 0.5) < 0.012) emis = vec3(0.1, 0.45, 0.6) * 0.7;
        }
      }
    } else if (n.y > 0.5) {
      // cabinet roofs: powder-coated steel, vent fields, brush-sealed cable slots, a film of dust
      float zl = fract(p.z / 0.6) * 0.6, xl = abs(p.x) - HALF;
      alb = vec3(0.024, 0.026, 0.029) * (0.85 + 0.3 * vnoise(p.xz * 31.0)); rough = 0.52; F0 = vec3(0.05);
      float seam = smoothstep(0.004 + foot, 0.0, min(zl, 0.6 - zl));
      alb *= 1.0 - 0.9 * seam;
      if (xl > 0.28 && xl < 0.66 && zl > 0.08 && zl < 0.52) {
        vec2 q = vec2(xl, zl) / 0.014; q.x += 0.5 * mod(floor(q.y), 2.0);
        alb *= 1.0 - 0.92 * smoothstep(0.42, 0.3, length(fract(q) - 0.5)) * smoothstep(0.012, 0.004, foot);
        alb *= 1.0 - 0.3 * smoothstep(0.004, 0.012, foot);
      }
      if (xl > 0.21 && xl < 0.255 && zl > 0.07 && zl < 0.53) { alb = vec3(0.006) + 0.03 * vnoise(vec2(p.x * 40.0, p.z * 900.0)) * smoothstep(0.004, 0.001, foot); rough = 0.9; }
      if (length(vec2(min(xl - 0.03, 0.76 - xl), min(zl, 0.6 - zl) - 0.03)) < 0.007) { alb = vec3(0.2); metal = 0.9; F0 = vec3(0.45); }
      if (abs(xl - 0.06) < 0.017 && abs(zl - 0.3) < 0.055) { alb = vec3(0.42, 0.41, 0.37) * (0.75 + 0.25 * step(0.5, fract(p.z * 190.0)) * smoothstep(0.004, 0.001, foot)); rough = 0.6; }
      alb += vec3(0.014, 0.013, 0.012) * smoothstep(0.45, 0.8, fbm(p.xz * 6.0, 3));
    } else { alb = vec3(0.02); rough = 0.3; }
  } else if (h.m == 3) {
    F0 = vec3(0.4, 0.41, 0.43); metal = 1.0; rough = 0.42; alb = vec3(0.0);
  } else if (h.m == 6) {
    // sheathed bundles: grooves between the cables inside, tied every 40 cm
    float ang = atan(n.y, n.x);
    float groove = smoothstep(0.55, 0.98, abs(sin(ang * 4.0 + 0.6 * sin(p.z * 3.1 + p.x * 20.0))));
    float pick = hash12(vec2(floor(ang * 1.2732 + 0.3), floor(p.x * 19.0)));
    alb = (pick < 0.5 ? vec3(0.012, 0.013, 0.015) : pick < 0.78 ? vec3(0.07, 0.075, 0.085) : vec3(0.015, 0.05, 0.13)) * (1.0 - 0.7 * groove);
    rough = 0.42; F0 = vec3(0.04);
    float tie = smoothstep(0.006 + foot, 0.004, abs(fract(p.z / 0.4) - 0.5) * 0.4);
    alb = mix(alb, vec3(0.3, 0.3, 0.29), tie);
  } else if (h.m == 7) {
    alb = vec3(0.42, 0.285, 0.015) * (0.9 + 0.2 * vnoise(p.yz * 60.0)); rough = 0.48;
    float screw = length(vec2(p.z + 0.55 + 1.83 * floor((-0.55 - p.z) / 1.83 + 0.5), p.y - 2.51));
    if (abs(n.x) > 0.5) alb *= 1.0 - 0.6 * smoothstep(0.008 + foot, 0.005, screw);
  } else if (h.m == 4) {
    // moulded PVC: stiffening ribs, years of dust, scuffs from every cable ever pulled through
    alb = vec3(0.55, 0.375, 0.022); rough = 0.44;
    alb *= 0.82 + 0.36 * fbm(vec2(p.z * 7.0, p.y * 60.0 + p.x * 40.0), 4);
    rough += 0.2 * vnoise(vec2(p.z * 2.3, p.y * 31.0 + p.x * 17.0));
    if (abs(n.x) > 0.5) {
      float rib = abs(p.y - 2.498) < abs(p.y - 2.531) ? p.y - 2.498 : p.y - 2.531;
      alb *= 1.0 - 0.45 * smoothstep(0.0035 + foot, 0.001, abs(rib));
      n = normalize(n + vec3(0.0, clamp(rib / 0.004, -1.0, 1.0) * smoothstep(0.007, 0.004, abs(rib)) * 0.8, 0.0));
    }
    if (n.y > 0.5 && abs(p.x) < 0.12) {
      // the fibres lying in it: a loose bed of 3 mm jackets, mostly yellow, some aqua
      float x = p.x + 0.006 * sin(p.z * 2.3 + floor(p.x / 0.021) * 2.1) + 0.003 * sin(p.z * 7.7 + p.x * 90.0);
      float cell = floor(x / 0.0095), f = fract(x / 0.0095) * 2.0 - 1.0;
      float pick = hash12(vec2(cell, 5.0));
      vec3 jacket = pick < 0.72 ? vec3(0.62, 0.43, 0.02) : pick < 0.88 ? vec3(0.02, 0.3, 0.36) : vec3(0.08, 0.085, 0.09);
      float near = smoothstep(0.012, 0.003, foot);
      alb = mix(vec3(0.3, 0.2, 0.015), jacket * (0.35 + 0.65 * sqrt(max(0.0, 1.0 - f * f))), near);
      n = normalize(n + vec3(f * 0.9 * near, 0.0, 0.0));
      rough = 0.34;
      alb *= 0.6 + 0.4 * smoothstep(0.12, 0.085, abs(p.x));
    }
    // our cable lies in the raceway and glows as the light passes
    float behind = p.z - uPulse;
    if (behind > 0.0 && abs(p.x) < 0.03) emis += AMB * exp(-behind / 1.1) * (0.4 + 0.6 * hash12(vec2(floor(behind / 0.07), 1.0))) * 3.5;
  } else {
    alb = vec3(0.16, 0.16, 0.17) * (0.8 + 0.4 * fbm(p.xy * 3.0, 4));
    if (length(p.xy - vec2(0.0, 2.5)) < 0.12) alb = vec3(0.01);
    if (abs(p.x - 0.0) < 0.5 && p.y < 2.1 && abs(abs(p.x) - 0.5) > 0.03 && p.y < 2.06) alb = vec3(0.1, 0.13, 0.16);
  }
  vec3 col = lightRoom(p, n, V, alb, rough, F0, metal);
  col += envBRDF(mix(F0, F0, metal), rough, saturate(dot(n, V))) * vec3(0.05, 0.06, 0.08);
  // our light spills on everything near it
  vec3 lp = vec3(0.0, 2.5, uPulse);
  vec3 L = lp - p; float d = length(L); L /= d;
  col += brdf(n, V, L, alb, rough, F0, metal, AMB * 0.35 / (d * d + 0.15));
  return col + emis;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  H h = trace(ro, rd);
  vec3 col = vec3(0.01, 0.012, 0.016);
  float refl;
  if (h.m >= 0) {
    col = shade(h, ro, rd, refl);
    if (refl > 0.0) {
      vec3 p = ro + rd * h.t;
      vec3 rr = reflect(rd, normalize(vec3((hash12(gl_FragCoord.xy + uJitter) - 0.5) * 0.08, 1.0, (hash12(gl_FragCoord.yx - uJitter) - 0.5) * 0.08)));
      H g = trace(p + vec3(0.0, 0.002, 0.0), rr);
      float r2;
      if (g.m >= 0) col += shade(g, p, rr, r2) * refl * (1.0 + 4.0 * pow(1.0 - saturate(-rd.y), 5.0));
    }
  }
  col = mix(col, vec3(0.018, 0.022, 0.03), 1.0 - exp(-h.t * 0.05));
  return vec4(col, h.t);
}
