const widths=[[ -342,0],[-340,55],[-329,107],[-306,157],[-270,195],[-230,214],[-185,220],[-146,214],[-110,198],[-82,175],[-68,160],[-60,161],[-56,169],[-54,157],[-48,142],[-32,126],[-10,117],[19,114],[49,116],[75,122],[91,132],[104,148],[109,160],[112,149],[122,143],[145,154],[181,165],[217,170],[253,169],[284,160],[313,146],[343,118],[365,76],[377,0]].map(([y,x])=>[y+36*(y+342)/719,x]);
function breadth(y){
 let i=clamp(widths.findIndex(v=>v[0]>=y),1,widths.length-1),[a,w]=widths[i-1],[b,r]=widths[i],t=clamp((y-a)/(b-a));
 if(i==1)return r*sqrt(t);if(i==widths.length-1)return w*sqrt(1-t);
 let A=widths[i-2],B=widths[i+1];
 return mix(w,r,t*t*(3-2*t))+(b-a)*t*(1-t)*((1-t)*(r-A[1])/(b-A[0])-t*(B[1]-w)/(B[0]-a))
}
// Carve the arch over a faired width, with a smooth transition onto the narrow corner lips.
const fair=new Float32Array(782);
for(let j=0;j<fair.length;j++){
 let y=j-350,s=0,w=0;
 for(let i=-54;i<=54;i+=2){let k=exp(-.5*(i/17)**2);s+=k*breadth(clamp(i+y,-342,413));w+=k}fair[j]=s/w
}
function arch(x,y){
 let v=clamp(y+350,0,779),j=floor(v),b=mix(fair[j],fair[j+1],v-j);
 let k=smooth(49,95,abs(y-20))*(1-smooth(142,220,abs(y-20)));
 let width=mix(breadth(y),b,k);
 let u=abs(x)/max(1,width),edge=smooth(.95,.74,u);
 return 60+max(0,1-u*u)**1.57*max(0,1-((y-35)/378)**2)**.94*25*(.64+.36*edge)
}
const center=y=>68-.31*y+3.65*sin(y*.081);
function hole(side){
 let s=new T.Shape();s.moveTo(56.5,38);s.bezierCurveTo(63,49,52,57,44,51);s.bezierCurveTo(35,44,45,34,51,40);s.bezierCurveTo(54,44,48,47,47,44);s.bezierCurveTo(51,50,58,46,54,41);
 s.bezierCurveTo(50,26,63,17,63.7,3);s.lineTo(58.1,-1);s.lineTo(64,-.4);s.bezierCurveTo(65,-16,68,-37,83,-43);
 s.bezierCurveTo(92,-48,87,-54,80,-49);s.bezierCurveTo(87,-46,79,-39,74,-44);s.bezierCurveTo(67,-52,80,-61,89,-54);s.bezierCurveTo(101,-44,85,-39,82,-34);s.bezierCurveTo(74,-24,73,-14,72,-3);s.lineTo(79,.6);s.lineTo(71.5,1.2);s.bezierCurveTo(71,16,60,25,56.5,38);
 let pts=s.getPoints(16).slice(0,-1);for(let p of pts)p.x*=side;return pts
}
const outline=[];for(let j=-342;j<=413;j+=1)outline.push([breadth(j),j]);for(let j=412;j>-342;j--)outline.push([-breadth(j),j]);
const spruce=0xd99a5b, maple=0xb56a37,red=0x922c0b,ebony=0x130f17,brown=0x51281c,gilt=0xeeb76b;
function plate(sign,outer){
 let a=[],ind=[],c=outer?(sign==1?red:0x772108):(sign==1?spruce:maple),tag=outer?(sign==1?10:11):(sign==1?1:3);
 function patch(poly,holes=[]){
 let off=a.length/3,ar=T.ShapeUtils.triangulateShape(poly,holes);
 for(let p of poly.concat(...holes))a.push(p.x,p.y,sign*(arch(p.x,p.y)+(outer?4.6:0)));
 for(let f of ar){
 let o=a.length/3,vs=f.map(i=>a.slice(3*(i+off),3*(i+off)+2)),n=8;
 for(let j=0;j<=n;j++)for(let i=0;i<=n-j;i++){
 let [x,y]=vs[0].map((v,k)=>v*(1-(i+j)/n)+vs[1][k]*i/n+vs[2][k]*j/n);
 let r=a.length/3;
 a.push(x,y,sign*(arch(x,y)+(outer?4.6:0)));
 if(j>0){let p=r-(n+2-j);ind.push(p,p+1,r);if(i)ind.push(p,r,r-1)}
 }
 }
 }
 let cuts=[-342,-341,-340];for(let j=-337;j<412;j+=3)cuts.push(j);cuts.push(412,413);
 let nx=80;
 // grid with two inlaid panels for the pierced sections
 function row(y){let b=breadth(y);
 if(y>=-64&&y<=62&&sign>0)return Array.from({length:81},(_,i)=>{let j=abs(i-40);return new T.Vector2(Math.sign(i-40)*(j<=12?j*3:j<=32?36+(j-12)*3.3:102+(b-102)*(j-32)/8),y)});
 return Array.from({length:81},(_,i)=>new T.Vector2((i/40-1)*b,y))}
 for(let i=0;i<cuts.length;i++)for(let p of row(cuts[i]))a.push(p.x,p.y,sign*(arch(p.x,p.y)+(outer?4.6:0)));
 for(let j=1;j<cuts.length;j++)for(let i=0;i<nx;i++){
 if(sign>0&&cuts[j-1]>=-64&&cuts[j]<=62&&((i>=8&&i<28)||(i>=52&&i<72)))continue;
 let u=(j-1)*81+i;ind.push(u,u+1,u+82,u,u+82,u+81)
 }
 if(sign>0)for(let side of [-1,1]){
 let border=[],ys=cuts.filter(y=>y>=-64&&y<=62),i=side<0?8:52;
 border.push(...row(ys[0]).slice(i,i+21));for(let y of ys.slice(1,-1))border.push(row(y)[i+20]);
 border.push(...row(ys.at(-1)).slice(i,i+21).reverse());for(let y of ys.slice(1,-1).reverse())border.push(row(y)[i]);
 patch(border,[hole(side)])
 }
 let geo=geom(a,ind),norm=geo.attributes.normal;
 for(let j=0;j<a.length/3;j++){let x=a[j*3],y=a[j*3+1],q=V(arch(x-.1,y)-arch(x+.1,y),arch(x,y-.1)-arch(x,y+.1),.2*sign).normalize();norm.setXYZ(j,...q.toArray())}
 add(plates,geo,c,tag)
}
for(let s of [-1,1]){
 plate(s,false);plate(s,true);
 let pts=hole(s);add(plates,grid(pts.length,3,(u,v)=>{let {x,y}=pts[Math.round(u*pts.length)%pts.length];return [x,y,arch(x,y)+4.6*v]}),0xbe7139,2);
 tube(plates,pts.map(({x,y})=>[x,y,arch(x,y)+4.6]),.24,0xe4994d,10,246,7,true);
 tube(plates,pts.map(({x,y})=>[x,y,arch(x,y)]),.28,0x703819,2,245,7,true);
 for(let o of [0,1]){
 let scale=o?.977:.981;
 tube(walls,outline.filter((a,i)=>i%3===0).map(([x,y])=>[x*scale,(y-35)*scale+35,s*64.8]),.55,o?0x301520:0x231216,12,1110,6,true)}
 tube(walls,outline.filter((a,i)=>i%3===0).map(([x,y])=>[x,y,s*62.1]),2.65,red,10,1000,9,true);
 tube(walls,outline.filter((a,i)=>i%3===0).map(([x,y])=>[x*.974,(y-35)*.984+35,s*57.2]),3.28,0xb87840,4,960,9,true);
 for(let y of [-54,111]){
 let x=s*(breadth(y)-12);
 cylinder(walls,x,y,0,13,121,0xad7243,4,[PI/2,0,0])
 }
}
for(let o of [0,1])add(walls,grid(outline.length,10,(u,v)=>{let [x,y]=outline[Math.round(u*outline.length)%outline.length];return [x*(o?.989:.978),35+(y-35)*(o?.993:.989),mix(-61,61,v)]}),o?0x902909:maple,o?11:4);
for(let j of [-1,1])box(walls,0,j>0?392:-322,0,89,28,119,0xc18351,4);
for(let j=-287;j<365;j+=39){let z=arch(0,j);box(hall,0,j,-z+1.35,14,9,3.2,0xcd9158,3,[0,0,.13]);}
tube(hall,[[-40,-276,arch(-40,-276)-1],[-40,-183,arch(-40,-183)-6],[-40,0,arch(-40,0)-9],[-40,202,arch(-40,202)-6],[-40,324,arch(-40,324)-2]],6.3,0xbe8850,1,116,14);
add(hall,grid(70,3,(u,v)=>[-40,600*u-276,arch(-40,600*u-276)-11*v*sin(PI*u)]),spruce,1);
const post=group(hall,40,-7,0),plen=arch(40,-7);
cylinder(post,0,0,0,5.5,plen*2,0xe3b078,5,[PI/2,0,0],new T.CylinderGeometry(1,1,1,96));
for(let j=0;j<245;j++){let t=rr(0,TAU),h=rr(4,149);cylinder(post,5.487*cos(t),5.487*sin(t),rr(-plen+h/2,plen-h/2),rr(.015,.059),h,pick([0xb78446,0xd49550,0xe5b477,0xbb884b]),5,[PI/2,0,0],rod)}
for(let j=0;j<180;j++){let x=rr(-2,2),y=rr(-280,330),len=rr(.21,3.56);egg(hall,x,y,-arch(0,y)+.24,rr(.1,.72),len,rr(.3,1.48),0xd0852b,6)}
// Bridge with carved kidneys, heart and undercut feet
let bridge=group(outside,0,0,0);
let outlineB=new T.Shape();
outlineB.moveTo(-46,79);outlineB.lineTo(-45,87);outlineB.bezierCurveTo(-29,91,-32,106,-36,119);outlineB.bezierCurveTo(-51,110,-49,140,-36,146);outlineB.lineTo(-36,159);outlineB.quadraticCurveTo(0,181,36,159);outlineB.lineTo(36,146);outlineB.bezierCurveTo(49,140,51,110,36,119);outlineB.bezierCurveTo(32,106,29,91,45,87);outlineB.lineTo(46,79);outlineB.lineTo(29,82);outlineB.bezierCurveTo(26,101,-26,101,-29,82);outlineB.closePath();
for(let s of [-1,1]){let h=new T.Path();h.moveTo(11*s,111);h.bezierCurveTo(35*s,102,29*s,130,36*s,133);h.bezierCurveTo(30*s,147,8*s,126,19*s,125);h.bezierCurveTo(26*s,126,26*s,112,11*s,111);outlineB.holes.push(h)}
let heart=new T.Path();heart.moveTo(0,126);heart.bezierCurveTo(-30,152,-4,153,0,142);heart.bezierCurveTo(4,153,30,152,0,126);outlineB.holes.push(heart);
let bridgeG=new T.ExtrudeGeometry(outlineB,{depth:7,bevelSize:.6,bevelThickness:.6,bevelSegments:3,curveSegments:20});
add(bridge,bridgeG,0xd39552,11,V(0,3.5,0),[1,1,1],[PI/2,0,0]);
const sx=k=>(k-1.5)*15.6,sz=k=>170.6-.0091*sx(k)**2,ny=k=>sqrt(690**2-(sz(k)-92)**2-(sx(k)*.39)**2),stringP=(k,d)=>V(sx(k)*(1-.39*d/690),ny(k)*d/690,mix(sz(k),92,d/690));
const wires=[],ribbons=[];
for(let k=0;k<4;k++){
 let a=stringP(k,0),b=stringP(k,690),r=strings[k].diameter/2;
 line(outside,a,b,r,0xe6d7b5,16,cyl);line(outside,a,[(k-1.5)*12,-122,129],r,0xc6bca2,16,cyl);
 let geo=grid(104,1,(u,v)=>[0,u,v]);
 let mat=new T.ShaderMaterial({uniforms:{...uniforms,a:{value:a},b:{value:b},width:{value:0},part:{value:1}},side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`
 uniform vec3 a,b;uniform float width,part;varying vec2 q;
 void main(){float t=position.y;q=position.yz;vec3 p=mix(a,b,part*t);p.x+=width*t*(1.-t)*(position.z-.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec2 q;void main(){float k=abs(q.y-.5)*2.;gl_FragColor=vec4(mix(vec3(.92,.64,.32),vec3(9.,6.,2.1),pow(k,8.)),.56-.08*k);}`});
 let m=new T.Mesh(geo,mat);m.frustumCulled=false;outside.add(m);ribbons.push(m)
}
const bow=group(outside);
tube(bow,[[-359,0,26],[-253,0,20],[10,0,13],[269,0,14],[346,0,18]],4.6,0x662715,11,132,16);
box(bow,-323,0,13,60,15,24,ebony,12);box(bow,342,0,10,12,12,19,0xa24b2e,11);
box(bow,21,0,.17,644,10.76,.45,0xdebf96,12);
for(let j=0;j<67;j++){
 let y=rr(-5.45,5.45);line(bow,[-301,y,rr(.12,.6)],[343,y,rr(.13,.54)],rr(.062,.127),pick([0xe1bc89,0xffffe1,0xba8b65]),12)
}
line(bow,[-302,0,23],[-251,0,20],5.3,0x3b231a,12,cyl);
line(bow,[-379,0,26],[-355,0,26],6.65,0x221724,12,cyl);
for(let x of [-377,-376,-369,-358,-354,-351])cylinder(bow,x,0,26,6.79,1.28,0xd6b991,17,[0,0,PI/2]);
for(let j=0;j<58;j++){let x=-281+j*.76;cylinder(bow,x,0,21.94-j*.041,5.54,.663,0xb79973,17,[0,0,PI/2])}
box(bow,-295,0,3,9,16.4,6.1,0xc3b694,17);box(bow,-329,0,1.4,32,14.1,1.2,0xeee2b6,17);
for(let s of [-1,1]){
 cylinder(bow,-325,s*7.57,11,4.9,1.14,0xcb987c,17);
 cylinder(bow,-325,s*8.18,11,3.45,.21,0x392933,12);
 cylinder(bow,-325,s*8.35,11,2.65,.39,0xd5d1b0,17)
}
tube(bow,[[326,0,16.8],[337,0,13.5],[342,0,4.3],[354,0,1.61]],3.9,0x7d301a,11,26,18);
box(bow,345,0,.2,22,11.1,1.04,0xdac8a1,12);
for(let k=0;k<4;k++)line(outside,stringP(k,690),[(k-1.5)*12,720+k*19,77],strings[k].diameter*.5,0x958678,16);
add(outside,grid(28,42,(u,v)=>{let y=96+v*593,x=(u-.5)*(78-43*v);return [x,y,174-.12*y-8*(u*2-1)**2-5]}),0x140f11,12);
box(outside,0,394,112,35,600,15,0x160f13,12,[-.12,0,0]);
tube(outside,[[0,344,64],[0,399,97],[0,689,66],[0,763,49],[0,810,61]],19,0x963310,11,96,32);
for(let j=0;j<4;j++){let s=j%2?1:-1;line(outside,[0,709+j*23,61],[s*52,709+j*23,61],5,ebony,12);egg(outside,s*52,709+j*23,61,9,15,9,ebony,12)}
for(let j of [-1,1]){egg(outside,j*14,807,64,14,29,27,red,11,null,fine);egg(outside,j*25,807,65,7,16,14,red,11)}
add(outside,grid(24,42,(u,v)=>[(u-.5)*(30+36*v**3),-322+202*v,74+55*v+6*sin(PI*u)]),0x1c1010,12);
for(let j=0;j<4;j++){egg(outside,(j-1.5)*12,-142,130,3.4,6,4,0x806c53,17)}
for(let k=0;k<4;k++){
 let x=(k-1.5)*12;
 line(outside,[x,-121,129],[x,-153,132],1.8,0x43382e,17);
 cylinder(outside,x,-154,133,3.25,7,0x594637,17,[PI/2,0,0]);
 for(let i=0;i<5;i++)cylinder(outside,x,-154,131+i,3.4,.43,0xb09b61,17,[PI/2,0,0]);
}
for(let s of [-1,1])tube(outside,[[s*13,-317,76],[s*11,-334,67],[s*9,-347,48],[s*4,-349,0]],2.4,ebony,12);
line(outside,[0,-338,0],[0,-620,0],5.6,0x756057,17,cyl);
egg(outside,0,-619,0,9,12,9,ebony,12);
