// Photometry. All sensor reads use the final 8-bit buffer. Calibration is a separate authoring step,
// never called by the finished film. It sets the transmission of actual threads, never the child image.
const lut=Float64Array.from({length:256},(_,j)=>{let x=j/255;return x<=.04045?x/12.92:pow((x+.055)/1.055,2.4)});
const encode=x=>255*(x<=.0031308?12.92*x:1.055*pow(x,1/2.4)-.055);
function take(){let a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
function delta(a,b){let s=0;for(let k=0;k<a.length;k++)s+=abs(a[k]-b[k]);return s/(W*H*3)}
function capture(t){renderAt(t);return take()}
function atPixel(p,i,x=0,y=0){
 let [cx,cy]=pixels[i];let j=(cx+x+W*(H-1-cy+y))*4;return Array.from(p.slice(j,j+3))
}
function integrate(a,r=1,dx=0,dy=0,margin=0){
 let tot=[0,0,0],n=0;
 let loX=max(0,Math.round((W-H*r)*.5+H*r*dx)+margin),hiX=min(W,Math.round((W+H*r)*.5+H*r*dx)-margin);
 let loY=max(0,Math.round((H-H*r)*.5+H*r*dy)+margin),hiY=min(H,Math.round((H+H*r)*.5+H*r*dy)-margin);
 for(let y=loY;y<hiY;y++)for(let x=loX;x<hiX;x++){
 let p=(y*W+x)*4;tot[0]+=lut[a[p]];tot[1]+=lut[a[p+1]];tot[2]+=lut[a[p+2]];n++
 }return tot.map(t=>t/n)
}
function unmap(c){let a=2.51-2.43*c,b=.03-.59*c;return (sqrt(b*b+.56*a*c)-b)/(2*a)}
window.calibrate=function(){
 if(W!==1080||H!==1350)throw Error("Use native gate");
 let h=target(9,9,false,true),a=new Uint16Array(81*4),material=make(quad,`varying vec2 tx;uniform sampler2D atlasImg;
 void main(){gl_FragColor=textureLod(atlasImg,tx,float(${Math.log2(tileSide)}));}`,{atlasImg:u(atlas.texture)});
 const guides=durations.slice(0,6).map((t,i)=>integrate(capture(t)));
 let solutions=[];
 for(let i=0;i<6;i++){
 let goal=[],gains=paintSamples[i].image.data;
 const pitch=118/1350,exposure=durations[i+1]+Math.log(pitch)/slope(i)-(i===5?1/60:0);
 let master=capture(exposure);
 show(material,h);renderer.readRenderTargetPixels(h,0,0,9,9,a);
 let t=durations[i],j=(i+1)%6;
 for(let k=0;k<81;k++)for(let m=0;m<3;m++){
 let linear=k===40?guides[j][m]:integrate(master,pitch,k%9-4,floor(k/9)-4)[m];
 goal.push(linear);gains[4*k+m]=unmap(linear)/palette[i][6];
 }
 paintSamples[i].needsUpdate=true;
 let before,after,progress=[],best=1e8,bestThread=gains.slice(),score=new Float64Array(81*4).fill(1e8);
 for(let rep=0;rep<12;rep++){
 let p=capture(t),m=integrate(capture(durations[j])),err=0,peak=0,v=atPixel(p,i);
 if(!rep)before=v;
 let pri=gains.slice(),bad=0;
 for(let k=0;k<81;k++){
 let rgb=atPixel(p,i,k%9-4,floor(k/9)-4);
 for(let b=0;b<3;b++){
 let observed=lut[rgb[b]],target=k===40?m[b]:goal[3*k+b];
 if(k===40)peak=max(peak,abs(encode(target)-rgb[b]));
 err+=abs(target-observed);
 let off=k*4+b,loss=abs(encode(target)-rgb[b]);
 if(loss<score[off]){score[off]=loss;bestThread[off]=pri[off]}
 if(loss>.502){
  bad++;gains[off]=min(2,max(.0001,gains[off]+(unmap(target)-unmap(observed))*(rep%2?.659:.945)/palette[i][6]))
 }
 }}
 progress.push([v,m.map(encode),peak,err/243]);let cost=peak+err*.001;
 if(cost<best){best=cost;after=v}
 paintSamples[i].needsUpdate=true;
 if((!bad&&rep>0)||rep>=7&&peak<.501)break;
 }
 gains.set(bestThread);paintSamples[i].needsUpdate=true;
 console.log("fit",i,JSON.stringify({before,after,pixel:pixels[i],best}));
 solutions.push({progress,pigments:Array.from(gains).filter((_,k)=>k%4!==3).map(x=>+x.toFixed(8))});
 }
 return solutions
}
window.audit=async function(){
 const parents=durations.slice(0,6).map(t=>capture(t));
 let loop=delta(parents[0],capture(40)),last=delta(parents[0],capture(2399/60)),p=capture(14.125);capture(36.4);
 let repeat=delta(p,capture(14.125)),hands=[],random=[];
 function row(i,t,hand=false,dx=0,dy=0){
 let sec=durations[i+1],r=coverage(i,sec-t),color=atPixel(parents[i],i,dx,dy);
 let pic=capture(t),child=integrate(pic,r,dx,dy,0);
 let transmitted=null;
 if(hand){draw(t,layers[0],i);finish(t);transmitted=integrate(take()).map(encode)}
 let err=child.map((v,k)=>abs(encode(v)-color[k])),linearErrors=child.map((v,k)=>255*abs(v-lut[color[k]]));
 return {i,t,refTime:durations[i],pixel:pixels[i].map((v,k)=>k?v-dy:v+dx),scale:r,parent:color,child:child.map(encode),transmitted,err,linearErrors,worst:max(...err),worstLinear:max(...linearErrors)}
 }
 for(let i=0;i<6;i++)hands.push(row(i,durations[i+1],true));
 let k=85471;const rand=()=>((k=Math.imul(1664525,k)+1013904223>>>0)/4294967296);
 for(let j=0;j<10;j++){let i=j<6?j:floor(rand()*6),r=2*(108+floor(rand()*397))/1350;random.push(row(i,durations[i+1]+Math.log(r)/slope(i)-(i===5?1/60:0)))}
 let satellites=[];
 for(let i=0;i<6;i++){
 let r=118/1350,t=durations[i+1]+Math.log(r)/slope(i)-(i===5?1/60:0),a=capture(t);
 for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
 if(!dx&&!dy)continue;
 let src=atPixel(parents[i],i,dx,dy),child=integrate(a,r,dx,dy,0).map(encode);satellites.push({i,dx,dy,src,child,error:max(...child.map((v,k)=>abs(v-src[k])))})
 }}
 return {gpu,loop,last,repeat,hands,random,satellites}
}
