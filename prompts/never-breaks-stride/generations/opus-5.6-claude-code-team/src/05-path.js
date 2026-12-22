// PATH — owned by agent MOTION. Timeline, desk-space track, leaps, shared desk camera.
(() => { const {clock,M}=RUN;
RUN.TL=[ // scene windows (seconds). Scenes must also render sanely 1 s outside their window (beach: from -8).
 {scene:'beach',t0:0,t1:18},{scene:'desk',t0:18,t1:46},{scene:'craft',t0:46,t1:62},{scene:'digital',t0:62,t1:80},{scene:'burst',t0:80,t1:90}];
// sub-beats: chapter label + key numbers for the UI
RUN.BEATS=[['real',0],['pencil',18],['ink',25],['comic',30],['anime',35],['leap',41],['origami',46],['oil',53.5],['pixel',63.5],['voxel',69],['neon',74.5],['burst',80]];
RUN.PAGES=[{style:'pencil',t0:18,t1:25},{style:'ink',t0:25,t1:30},{style:'comic',t0:30,t1:35},{style:'anime',t0:35,t1:40.3},{style:'blank',t0:40.3,t1:46}];
// DESK SPACE: 1 unit = 1 horse-metre, desk top y=0, page centred on origin, 9 wide (x) x 6.1875 deep (z), image-up = -z. Horse always runs +x on z=1.15.
const EDGE_T=42.4, d0=clock.dist(EDGE_T);
RUN.deskX=t=>4.0+clock.dist(t)-d0;                 // horse root x, valid t>=40.8; true ground speed, feet never slip
RUN.DESK={pageW:9,pageH:6.1875,trackZ:1.15,paintX:RUN.deskX(53.5),monitorX:RUN.deskX(63.2),monitorW:14,monitorH:7.875,monitorY0:.35};
const bump=(a,b,t)=>t<=a||t>=b?0:Math.sin(Math.PI*(t-a)/(b-a)),soft=(a,b,t)=>Math.pow(bump(a,b,t),1.35);   // soft: no velocity kick at take-off and landing
RUN.leap=t=>Math.max(bump(15.2,17.6,t),bump(42.0,44.4,t),bump(62.5,64.2,t),bump(80,83,t)); // 0..1 leap-pose blend
RUN.lift=t=>.95*soft(15.4,17.5,t)+1.15*soft(42.1,44.3,t)+1.0*soft(62.5,64.4,t);              // extra root height
RUN.horseModel=t=>M.trans(RUN.deskX(t),RUN.lift(t),1.15);
// ---- shared desk camera, t 40..64 -------------------------------------------------------------------------------
// A crane that orbits the running horse: [azimuth deg (0 = from its right side, + = from in front, -90 = from behind), distance, eye height, target dx, target y, fov].
// Natural cubic spline, so velocity AND acceleration are continuous. t<=40.3 is exactly the top-down page; t>=64 is exactly the monitor, edge to edge.
const K=[
 [40.0,[4,  5.2,6.0,  .0, .75, 31]],
 [41.3,[14, 5.4,4.9,  .1, .70, 31]],
 [42.4,[38, 6.3,2.0,  .3,1.15, 34]],   // the page edge, seen from ahead and above
 [43.3,[43, 6.5,.78,  .2,1.72, 37]],   // it sails over us
 [44.3,[14, 4.7,.42,  .15,1.20, 40]],   // landing
 [45.3,[-22,4.2,.30,  .12,1.02, 41]],   // dive beside the hooves
 [46.6,[-34,5.2,.98,  .25,1.02, 38]],
 [48.6,[2,  6.1,1.85, .2,1.05, 33]],   // folding: one long orbit from behind to in front
 [50.6,[42, 5.7,2.35, .1,1.05, 33]],
 [52.2,[55, 4.9,1.35, .15,1.12, 35]],  // close on the folded paper
 [53.5,[48, 4.7,.34,  .2,1.30, 42]],   // the paint, from just above the table
 [55.2,[24, 6.7,.95,  .2,1.30, 37]],
 [57.6,[-4, 8.4,1.65, .2,1.20, 31]],   // the oil painting: wide, slow
 [59.6,[-32,7.0,1.75, .5,1.22, 35]],
 [61.0,[-60,5.7,1.35,1.2,1.38, 41]],   // run-up low behind the horse, the screen ahead like a gate
 [62.4,[-82,5.9,1.45,2.6,1.70, 47]],
 [64.0,[-90,6.6,2.60,4.5,2.60, 50]]];
const spl=(()=>{const n=K.length,x=K.map(k=>k[0]),D=K[0][1].length,h=[];for(let i=0;i<n-1;i++)h[i]=x[i+1]-x[i];const m=[];
  for(let j=0;j<D;j++){const y=K.map(k=>k[1][j]),a=new Array(n).fill(0),c=new Array(n).fill(0),d=new Array(n).fill(0);
    for(let i=1;i<n-1;i++){const lo=h[i-1],b=2*(h[i-1]+h[i]),u=h[i],r=6*((y[i+1]-y[i])/h[i]-(y[i]-y[i-1])/h[i-1]);const w=b-lo*c[i-1];c[i]=u/w;d[i]=(r-lo*d[i-1])/w}
    for(let i=n-2;i>0;i--)a[i]=d[i]-c[i]*a[i+1];m[j]=a}
  return t=>{t=Math.min(x[n-1],Math.max(x[0],t));let i=0;while(i<n-2&&t>x[i+1])i++;const H=h[i],A=(x[i+1]-t)/H,B=1-A;return m.map((s,j)=>A*K[i][1][j]+B*K[i+1][1][j]+((A*A*A-A)*s[i]+(B*B*B-B)*s[i+1])*H*H/6)}})();
const s5=(a,b,t)=>{const x=RUN.clamp((t-a)/(b-a));return x*x*x*(x*(x*6-15)+10)};
const MF=54,DM=RUN.DESK,MD=DM.monitorH/2/Math.tan(MF*Math.PI/360),MY=DM.monitorY0+DM.monitorH/2;
RUN.deskCam=t=>{const P=[0,0,0],e0=[0,10.96,.01];if(t<=40.3)return{eye:e0,target:P,up:[0,0,-1],fov:26,near:.05,far:300};
  const k=spl(t),x=RUN.deskX(t),a=k[0]*Math.PI/180,n=(f,s)=>Math.sin(t*f+s)*.6+Math.sin(t*f*1.73+s*2.1)*.4,w=s5(41.5,43.5,t)*(1-s5(61.8,63.2,t));   // a breath of hand-held weight
  let eye=[x+k[3]*.35+Math.sin(a)*k[1]+n(1.9,0)*.035*w,k[2]+n(2.3,2)*.022*w,1.15+Math.cos(a)*k[1]+n(1.6,4)*.03*w],tg=[x+k[3]+n(1.7,1)*.025*w,k[4]+n(2.1,3)*.02*w,1.15],fov=k[5],up=[0,1,0];
  const s0=s5(40.3,42.5,t),s1=s5(61.9,64,t);
  if(s0<1){eye=RUN.V.mix(e0,eye,s0);tg=RUN.V.mix(P,tg,s0);fov=RUN.lerp(26,fov,s0);up=RUN.V.norm(RUN.V.mix([0,0,-1],[0,1,0],s5(40.3,41.5,t)))}
  if(s1>0){const y1=s5(62.4,64,t);eye=RUN.V.mix(eye,[DM.monitorX-MD,MY,DM.trackZ],s1);tg=RUN.V.mix(tg,[DM.monitorX,MY,DM.trackZ],s1);eye[1]=RUN.lerp(k[2],MY,y1);tg[1]=RUN.lerp(k[4],MY,y1);fov=RUN.lerp(fov,MF,s1)}   // it rises to the screen only once the horse has jumped
  return{eye,target:tg,up,fov,near:.05,far:300}};
})();
