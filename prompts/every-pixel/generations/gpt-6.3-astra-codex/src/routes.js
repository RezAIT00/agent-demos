// These six positions are the stitched centres of a kite, parasol, lateen, travelling shade, indigo saddle blanket and sky lantern.
const P=[[1.19,3.04,-7.4],[.83,1.71,-5.43],[.91,2.43,-3.4],[.91,1.42,-3.72],[.7,1.52,-3.22],[.62,2.29,-3.71]];
const durations=[0,6,12.8,19.6,26.4,33.2,40];
const palette=[
 [0x0751a4,0xffbd7c,0xffc472,0xc9dcf3,0x015474,.00171,.723,.306,.093,-.97,5.31,.779,-13.4],
 [0x324a73,0xf4ad93,0xffb05b,0xc5d6ed,0x1d493e,.026,.82,-.36,.98,-.35,4.48,.68,-10],
 [0x0068ad,0xc7eef5,0xfff3cf,0xa9d9fa,0x007b8c,.007,.69,-.61,.94,-.37,3.46,.49,-.52],
 [0x2d6942,0xb9e3df,0xffebb8,0x9fdac9,0x02554a,.012,.81,-.48,1.24,.238,3.59,.933,-.208],
 [0x467daf,0xffd597,0xffb361,0xa1bbfc,0x5d7851,.006,.74,-.71,.31,-.62,5.19,.74,-4],
 [0x171e4d,0x563e91,0x626fc5,0x947ef3,0x281c57,.016,.946,-.68,.71,-.64,.68,.36,-10]];
const fovs=[50,51,61,60,55,54],moves=[
[[0,-.12,1.53,2.69, .03,1.21,-1.44],[.53,.03,1.62,2.15, .14,1.42,-1.95],[1.23,.42,1.95,1.25, .42,1.98,-2.8],[1.96,.73,2.41,.24, .96,2.71,-5.67],[2.65,1.111,2.968,-2.16, 1.19,3.04,-7.4]],
[[0,-1.04,1.47,3.84, -.18,1.59,-1.08],[1.24,-.23,1.31,2.65, -.49,1.41,-.17],[2.36,.254,1.36,1.43, -.31,1.32,-.86],[3.46,.31,1.64,-.69, .47,1.67,-3.71],[4.12,.82,1.73,-2.28, .83,1.71,-5.43]],
[[0,-5.96,19.21,10.86, 2.36,1.46,-4.64],[.76,-3.91,9.43,6.94, .76,.8,-1.87],[1.65,-1.75,3.54,3.91, .31,1.06,-.79],[2.68,-.21,1.68,2.02, -.38,1.29,-.69],[3.53,.51,1.5,.52, .43,1.72,-2.41],[4.16,.87,2.38,-.93, .91,2.43,-3.4]],
[[0,2.82,7.53,8.49, -1.36,4.76,-8.41],[.82,1.27,4.79,5.24, -1.62,2.87,-6.72],[1.84,-.83,1.91,3.28, -.54,1.13,-2.27],[2.77,-.814,1.539,1.92, -.19,1.02,-.73],[3.66,.054,1.65,.19, .57,1.46,-2.83],[4.19,.89,1.46,-1.08, .91,1.42,-3.72]],
[[0,4.7,8.51,9.63, -.95,.39,-5.91],[.74,2.33,5.28,6.51, -.35,1.21,-3.09],[1.62,.84,2.91,3.89, -.44,1.68,-.61],[2.45,.22,1.73,2.53, -.26,1.58,-.61],[3.53,.31,1.848,.62, .25,1.59,-2.57],[4.18,.68,1.53,-.73, .7,1.52,-3.22]],
[[0,-3.11,3.43,5.63, .37,2.78,-4.21],[1.03,-1.67,2.42,3.45, -.04,1.72,-1.59],[2.3,-.11,1.41,2.25, -.49,1.41,-.61],[3.26,.21,1.61,.85, .04,1.74,-2.1],[4.19,.61,2.27,-1.17, .62,2.29,-3.71]]
];
const cells=[],pixels=[],frameQuaternion=[],slips=[];
function axisPos(i){
 const f=fovs[i],m=moves[i][0],e=V(...m.slice(1,4)),p=V(...P[i]);
 cam.aspect=.8;cam.position.copy(e);cam.lookAt(...m.slice(4));cam.fov=f;cam.updateMatrixWorld();cam.updateProjectionMatrix();
 let t=p.clone().project(cam),x=(t.x*.5+.5)*1080,y=(t.y*.5+.5)*1350;
 let d=-p.clone().applyMatrix4(cam.matrixWorldInverse).z;
 cells.push(2*d*Math.tan(f*PI/360)/1350);pixels.push([floor(x),1349-floor(y)]);
 slips.push([(x%1-.5)*2/1080,(y%1-.5)*2/1350]);frameQuaternion.push(cam.quaternion.clone());
}
for(let i=0;i<6;i++)axisPos(i);
function travel(i,q){
 let m=moves[i],k=m.findIndex(([t])=>t>q);
 if(k<0)return m.at(-1).slice(1);if(k===0)return m[0].slice(1);
 let [a,b,c,d]=[m[max(k-2,0)],m[k-1],m[k],m[min(k+1,m.length-1)]],u=(q-b[0])/(c[0]-b[0]);
 return b.slice(1).map((v,j)=>{let r=j+1;return mix(v,c[r],s(u))+(c[0]-b[0])*u*(1-u)*((1-u)*(c[r]-a[r])/(c[0]-a[0])-u*(d[r]-b[r])/(d[0]-b[0]))})
}
const zoomStart=[2.53,4.02,4.09,4.1,4.07,4.05],baseDistance=[5.34,3.31,2.67,2.77,2.61,2.74];
function zoomTime(i,end){if(i===5)end=max(0,end-1/60);return end<.14?end*s(end/.14):end}
function slope(i){return Math.log(baseDistance[i]*2*Math.tan(fovs[i]*PI/360)/cells[i])/(durations[i+1]-durations[i]-zoomStart[i])}
function coverage(i,end){return exp(-zoomTime(i,end)*slope(i))}
const stamp=[0x95100e,0x275e6e,0x4d9453,0xdf8534,0x33275d,0xfbb057];
const prototypes=[0xcd2411,0x187289,0x516b37,0xd98931,0x3c2a66,0xe9ab69];
