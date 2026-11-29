const DEG=Math.PI/180, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const BODY_L=2000, HEAD_X=1000, RMAX=150;
function bodyR(u){u=clamp(u,0,1);const a=Math.min(u/0.30,1);const f1=Math.sqrt(Math.max(0,1-Math.pow(1-a,2.4)));let f2=1;if(u>0.30){const b=(u-0.30)/0.70;f2=Math.pow(Math.max(0,1-b*b),1.25);}return RMAX*f1*f2+0.6;}
function bodyDims(u){const r=bodyR(u);const throat=Math.exp(-Math.pow((u-0.22)/0.16,2));return{hTop:r*(0.86+0.06*u),hBot:r*(0.98+0.13*throat),w:r*(1.10-0.16*u),yc:6*Math.sin(Math.PI*u)-10*Math.exp(-u*12)};}
const SE_N=2.35; const sePow=c=>Math.sign(c)*Math.pow(Math.abs(c),2/SE_N);
function sp(u,phi){const d=bodyDims(u);const c=Math.cos(phi),s=Math.sin(phi);return [HEAD_X-u*BODY_L, d.yc+(c>0?d.hTop:d.hBot)*sePow(c), d.w*sePow(s)];}
console.log('eye', sp(0.142,-101*DEG), 'port', sp(0.2, 90*DEG));
for (const u of [0,0.01,0.03,0.06,0.1,0.142,0.2,0.3]) console.log(u, bodyR(u).toFixed(1));
