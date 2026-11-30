/* A small cel-painting toolkit shared by the offline player and the renderer. */
(function (F) {
  let ctx, makeCanvas, Path;
  const paths = new Map(), plates = new Map();
  function setup(context, factory, pathClass) { ctx=context; makeCanvas=factory; Path=pathClass; }
  const g=()=>ctx;
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  const mix=(a,b,f)=>a+(b-a)*f;
  const smooth=(a,b,n)=>{const p=clamp((n-a)/(b-a));return p*p*(3-2*p);};
  const ease=(a,b,n)=>1-Math.pow(1-clamp((n-a)/(b-a)),3);
  const hash=n=>{let i=Math.imul(n|0,1597334677);i^=i>>>16;i=Math.imul(i,0x85ebca6b);return ((i^(i>>>13))>>>0)/4294967296;};
  const rand=(n,a,b)=>mix(a,b,hash(n));
  function path(d) { if(!paths.has(d))paths.set(d,new Path(d));return paths.get(d); }
  function draw(d,fill,stroke=null,w=1){const p=typeof d==='string'?path(d):d;if(fill){ctx.fillStyle=fill;ctx.fill(p);}if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke(p);}}
  function line(d,col,w=1){draw(d,null,col,w);}
  function poly(pts,col,edge=null,w=1){ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);ctx.closePath();if(col){ctx.fillStyle=col;ctx.fill();}if(edge){ctx.strokeStyle=edge;ctx.lineWidth=w;ctx.stroke();}}
  function seg(x,y,u,v,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();}
  function ellipse(x,y,rx,ry,color,stroke=null,w=1,rot=0){if(rx<=0||ry<=0)return;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2);if(color){ctx.fillStyle=color;ctx.fill();}if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();}}
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  function grad(x,y,u,v,stops){const b=ctx.createLinearGradient(x,y,u,v);for(const [at,c] of stops)b.addColorStop(at,c);return b;}
  function radial(x,y,r,stops){const b=ctx.createRadialGradient(x,y,0,x,y,r);for(const [at,c] of stops)b.addColorStop(at,c);return b;}
  function save(fn){ctx.save();try{fn();}finally{ctx.restore();}}
  function at(x,y,sx,sy,angle,fn){save(()=>{ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy);fn();});}
  function clip(d,fn){save(()=>{ctx.clip(typeof d==='string'?path(d):d);fn();});}
  function alpha(a,fn){if(a<=0)return;save(()=>{ctx.globalAlpha*=clamp(a);fn();});}
  function plate(key,w,h,fn){if(!plates.has(key)){const sheet=makeCanvas(w,h),prior=ctx;ctx=sheet.getContext('2d');ctx.lineJoin='round';ctx.lineCap='round';fn();ctx=prior;plates.set(key,sheet);}return plates.get(key);}
  function cel(t,rate=15){return Math.floor((t+.000001)*rate)/rate;}
  function curve(points,t){if(t<=points[0][0])return points[0][1];for(let i=1;i<points.length;i++){if(t<=points[i][0])return mix(points[i-1][1],points[i][1],smooth(points[i-1][0],points[i][0],t));}return points.at(-1)[1];}
  function inkLine(x,y,u,v,width,c,bend=0){const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,a=.48;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*a+nx*(width+bend),y+dy*a+ny*(width+bend),u,v);ctx.quadraticCurveTo(x+dx*a+nx*(bend-width*.55),y+dy*a+ny*(bend-width*.55),x,y);ctx.fill();}
  Object.assign(F,{setup,g,clamp,mix,smooth,ease,hash,rand,path,draw,line,poly,seg,ellipse,rect,grad,radial,save,at,clip,alpha,plate,cel,curve,inkLine,TAU:Math.PI*2});
})(globalThis.Film ||= {});