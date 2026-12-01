// Frames 304-345: VHS "<< REW". The earlier shots are re-rendered at the rewound source frame and
// run through a tape-damage shader (scrolling tracking bars, chroma tearing, line jitter, noise).
import * as THREE from 'three';
import { NOISE } from '../core/glsl.js';
import { DATA } from '../core/data.js';
import { drawTraced } from '../text/traced.js';
import toppings, { renderLettuce } from './toppings.js';
import mayo from './mayo.js';
import { track } from '../core/util.js';
import { wipeRewindToWrap } from '../fx/wipes.js';

const SRC = { 304: 303, 305: 302, 306: 302, 307: 302, 308: 301, 309: 300, 310: 299, 311: 298, 312: 297, 313: 296, 314: 295, 315: 294, 316: 293, 317: 292, 318: 290, 319: 289, 320: 287, 321: 286, 322: 284, 323: 282, 324: 280, 325: 279, 326: 277, 327: 275, 328: 273, 329: 272, 330: 270, 331: 269, 332: 267, 333: 265, 334: 264, 335: 262, 336: 260, 337: 258, 338: 257, 339: 255, 340: 253, 341: 251, 342: 249, 343: 247, 344: 247, 345: 247 };

const VHS = /* glsl */`
${NOISE}
uniform vec4 uBars[5]; uniform vec2 uBarY[5]; uniform float uFrame, uAmt;
void main(){
  vec2 px = vec2(gl_FragCoord.x, 1080.0 - gl_FragCoord.y);
  float line = floor(px.y/4.0);
  float jit = (h12(vec2(line, uFrame)) - 0.5)*2.4;
  float inBar = 0.0, barA = 0.0;
  for(int i=0;i<5;i++){
    vec4 b = uBars[i]; if(b.y <= b.x) continue;
    float wob = (h12(vec2(floor(px.y/3.0), uFrame*3.0+float(i))) - 0.5)*220.0;
    float inY = smoothstep(b.x-3.0, b.x+2.0, px.y) * (1.0 - smoothstep(b.y-2.0, b.y+3.0, px.y));
    float inX = smoothstep(b.z-120.0, b.z+40.0, px.x + wob) * (1.0 - smoothstep(b.w-40.0, b.w+120.0, px.x + wob));
    float v = inY*inX;
    if(v > inBar){ inBar = v; barA = uBarY[i].x; }
    jit += inY*(h12(vec2(line, uFrame+float(i)*7.0))-0.5)*16.0;
  }
  vec2 uv = vec2(gl_FragCoord.x + jit, gl_FragCoord.y)/uRes;
  // chroma tearing: strongest in the lower part of the picture and around bright detail
  float low = smoothstep(700.0, 900.0, px.y);
  float patchN = smoothstep(0.15, 0.55, fbm2o(vec3(px*vec2(0.008,0.022), uFrame*0.7)));
  float ca = (2.0 + 15.0*patchN*(0.3+low))*uAmt;
  vec3 col;
  col.r = texture(t, uv + vec2(ca, 0.0)/uRes).r;
  col.g = texture(t, uv).g;
  col.b = texture(t, uv - vec2(ca, 1.0)/uRes).b;
  // grey tracking bars
  if(inBar > 0.0){
    float n = h12(vec2(floor(px.x/3.0), floor(px.y/2.0)) + uFrame*13.0);
    vec3 grey = vec3(0.43,0.43,0.44) + (n-0.5)*0.2;
    float body = 0.55 + 0.3*fbm2o(vec3(px.x*0.004, px.y*0.09, uFrame));
    col = mix(col, grey, clamp(inBar*body*barA, 0.0, 0.85));
  }
  col += (h12(px*0.5 + uFrame*31.0) - 0.5)*0.055;
  col = mix(vec3(dot(col, vec3(0.3,0.6,0.1))), col, 0.93);
  outColor = vec4(clamp(col,0.0,1.0),1.0);
}`;

export function rewOverlay(g, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(5, 4); drawTraced(g, 'rew', { fill: '#141210' }); g.translate(-5, -4);
  drawTraced(g, 'rew', { fill: '#f2f0e8' });
  g.restore();
}

export default {
  id: 'rewind',
  async render(f, E, g) {
    const src = SRC[f];
    if (src >= 258 && src <= 271) mayo.render(src, E, g);
    else if (src <= 257) renderLettuce(src, E, g);   // the tape replays the footage without the later wipe graphic
    else toppings.render(src, E, g);
    const rec = DATA.rew[String(Math.min(f, 345))];
    const bars = (rec ? rec.bars : []).slice(0, 5);
    const uBars = [], uBarY = [];
    for (let i = 0; i < 5; i++) {
      const b = bars[i];
      uBars.push(b ? new THREE.Vector4(b[0], b[1], b[2], b[3]) : new THREE.Vector4(0, 0, 0, 0));
      uBarY.push(new THREE.Vector2(b ? Math.min(1, 0.55 + b[4]) : 0, 0));
    }
    E.fxPass(g, E.stage, VHS, { uBars, uBarY, uFrame: f, uAmt: track([[304, 0.8], [337, 0.9], [345, 1.15]], f) }, 'vhs');
    rewOverlay(g, f === 304 ? 0.95 : 1);
    if (f >= 337) wipeRewindToWrap(g, f);
  },
};
