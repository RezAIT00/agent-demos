[ex,ez,hx,hz,pl,tip]=[-562.7393160574138,1598.8700218964368,1474.272737861611,-668.854159314651,3614.7934928536415,607.1668759968597];
const presses=[[3700,1,1],[4800,1,0],[5355,1,1],[5500,1,0],[10120,1,1],[10300,1,0]];
function input(a,i){for(let [k,j,v] of presses)if(i===k)a.keys[j]=!!v}
const end=2399/60,lo=.142,hi=5.3395,knots=[[0,lo],[.48,lo+.48/22.36],[1.98,.278],[3.76,.456],[5,.577],[6.4,.706],[7.76,.844],[9,1.017],[10.45,1.201],[11.34,1.2865],[12.26,1.3465],[13.18,1.4155],[14.10,1.4885],[15.02,1.5645],[16.55,1.8345],[18.28,2.135],[19.28,2.297],[20.05,2.332],[21.95,2.69],[22.6,2.781],[25.6,2.9875],[27.0,3.1375],[28.35,3.308],[29.85,3.526],[31.25,3.812],[32.6,4.1],[34.35,4.47],[35.39,4.7075],[36.12,4.846],[38.04,4.96],[38.54,5.06],[39.6,5.32235],[end,hi]];
function lin(t){let k=1;while(k<knots.length-1&&knots[k][0]<t)k++;
 let [l,x]=knots[k-1],[r,y]=knots[k];return mix(x,y,(t-l)/(r-l))}
function game(t){let v=0;for(let j=-12;j<=12;j++)v+=lin(t+j*.014)*(13-abs(j));return v/169}
function film(g){let l=0,r=end;for(let j=0;j<36;j++){let m=(l+r)/2;if(game(m)<g)l=m;else r=m}return (l+r)/2}
const sim=init(),trace=[];
function snapshot(a){return {balls:a.balls.map(({x,y,z,v,w,ax,az,alive,fire,tower})=>({x,y,z,v,w,ax,az,alive,fire,tower})),q:[...a.flips],bank:[...a.bank],t:a.t}}
for(let i=0;i<10720;i++){trace.push(snapshot(sim));input(sim,i);tick(sim)}
function pose(t){let u=game(cl(t,0,end))/dt,k=floor(u),a=trace[k],b=trace[k+1];return {...a,balls:a.balls.map((h,i)=>{let f={...h};for(let n of ['x','y','z','ax','az'])f[n]=mix(h[n],b.balls[i][n],u-k);return f})}}
const changes=[[0,50,4],[.456,45,3],[.706,47,3],[1.02,43,4],[1.286,50,4],[1.83,43,4],[2.13,45,4],[2.68,47,3],[2.985,52,4],[3.29,47,4],[3.53,49,3],[3.8,45,4],[4.10,52,4],[4.47,47,4],[4.84,45,4],[5.15,45,4]];
function chord(t){return changes.findLast(c=>c[0]<=t)||changes[0]}
function tune(id,t){let [,r,m]=chord(t),i=+id.slice(-1);
 return r+ (id.startsWith('crown')?[12,19,12+m][i]:id.startsWith('spire')?[12,12+m,19,21,24][i]:id.startsWith('arch')?[12,12+m,19][i]:id.startsWith('gate')?0:id=='sling'?7:id=='highway'?12:id=='stadium'?24:id=='duet'?19:id=='turbine'?19:id=='hangar'?7:id=='launch'?12:id=='orbit'?7:12+m)}
const hits=sim.events.filter(h=>h.t>=lo&&h.t<hi).map(h=>({...h,film:film(h.t),frame:Math.round(film(h.t)*60),note:tune(h.id,h.t)}));

