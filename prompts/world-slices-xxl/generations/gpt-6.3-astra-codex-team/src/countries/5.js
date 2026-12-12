;((stockAdd,stockRod,stockPerson)=>{
// Transform static shop-front placements directly into the market's shared batches.
const Pt=V(),Qt=new T.Quaternion,Et=new T.Euler
const into=(p,x,y,z)=>Pt.set(x,y,z).applyQuaternion(p.quaternion).add(p.position).toArray()
function add(p,k,c,x,y,z,w,h,d,type,rot){
 if(!p.userData.inMarket)return stockAdd(p,k,c,x,y,z,w,h,d,type,rot)
 if(rot?.isQuaternion)Qt.copy(rot);else Qt.setFromEuler(Et.set(...(rot||[0,0,0])))
 stockAdd(p.parent,k,c,...into(p,x,y,z),w,h,d,type,Qt.premultiply(p.quaternion))
}
function rod(p,c,a,b,...r){
 if(p.userData.inMarket)stockRod(p.parent,c,into(p,...a),into(p,...b),...r)
 else stockRod(p,c,a,b,...r)
}
function person(p,x,y,z,size,c,skin,a=0,opts){
 if(p.userData.inMarket)return stockPerson(p.parent,...into(p,x,y,z),size,c,skin,p.rotation.y+a,opts)
 return stockPerson(p,x,y,z,size,c,skin,a,opts)
}
const box=(p,c,...a)=>add(p,'b',c,...a),cyl=(p,c,...a)=>add(p,'c',c,...a),egg=(p,c,...a)=>add(p,'s',c,...a),rock=(p,c,...a)=>add(p,'p',c,...a),cone=(p,c,...a)=>add(p,'k',c,...a)
// Agra. Axes meet under the neck of the finial. +z goes up the garden to Taj Ganj.
const O=2790,H=8.7,W=.055,B=6.5,L=148.15, tau=2*Math.PI, sides=[-1,1],
  milk=0xfff6e7, pearl=0xe9e0d3, shade=0xaa9992, lapis=0x253449, jasper=0x7c2431, nephrite=0x175447,
  redstone=0xb15239, oxide=0x73312b, gilt=0xe39834, sandal=0x693929,
  skins=[0x7e4930,0xae6946,0x985733,0xc68057,0x673629,0x8f5437],
  dupatta=[0xefa315,0xe53366,0xf06124,0x009d8b,0x8c2673,0x2366b4,0xc82025,0xebbb22,0x1092ac],
  kurtas=[...dupatta,0xfff3df,0xe8d2af,0xa4b2a6,0xbacfe6,0x27405a],
  crown=[0x23582d,0x426725,0x558031,0x6d8f34,0x355329,0x729342],
  bloom=[0xffae11,0xf7730c,0xe34c0a,0xffc327,0xf78403],
  pos=(x,y,z)=>[x,y+H,z+O],
  tint=(c,k)=>new T.Color(c).multiplyScalar(k),
  oval=(p,c,...a)=>add(p,'e',c,...a),
  ellipse=(p,c,x,y,z,w,h,d,r)=>add(p,'e',c,x,y,z,w,h,d,'base',r);
const bank=x=>-61+ss(148,490,abs(x))*(58*sin(x/167)+113*sin((x-82)*.00725)+31*cos(x/259)+14*sin(.036*x)),
 width=x=>197+45*sin(.007*x-.2)+15*cos(.021*x)+19*sin(.0037*x+.8),
 river=x=>bank(x)-width(x)*.5;
function height(x,z){
 const a=abs(x),d=z-O,t=d-bank(x),w=width(x), n=noise(x*.008,z*.009), b=noise(.029*x,.033*z)
 const far=ss(300,610,a)+ss(-380,-715,d),f=min(1,far)
 let s=ss(-2,42,max(t,-t-w))
 let und=6.2+n*5+b*1.2+f*(2.5*sin(d*.019)+7*noise(x*.003,d*.015))
 let k=ss(650,1220,-d)*(.17+.62*ss(275,650,abs(x)))
 let roll=12+55*noise(.005*x,.003*d)+15*noise(.009*x,.016*d)+19*sin(x*.012+d*.004)
 let ravine=abs(sin(x*.016+d*.008+noise(x*.008,d*.007)*2.6))
 und=mix(und,roll*.77+24*ravine+9*b,k)
 let field=mix(-5+n*2,mix(.3,und,s),ss(-20,-1,max(t,-t-w)+b*7))
 if(t<0&&t>-w)field-=min(2,abs(t*.065))
 let pad=ss(-6,24,t)*ss(600,470,a)*ss(786,725,d)
 if(d>=-103&&d<-41&&a<154)return -3.1
 if(d>=-41&&d<368&&a<158)return H-.37
 if(a>157&&a<444&&d>68&&d<453)return H-.367
 let land=mix(field,H-.16,pad)
 if(abs(x+192)<29&&d<-32&&d>-82)land=mix(land,min(land,(d+65)*.394-.57),ss(29,17,abs(x+192))*ss(-82,-66,d))
 return land
}
function color(x,z,h){
 const d=z-O, q=noise(.014*x,.017*z), u=x+.115*d+10*sin(.007*d)
 if(h<.4)return 0x9d8052
 if(h<3.2)return 0xc8a96b
 if(d>410&&abs(x)<530)return 0x9c7b5b
 if(d<-940)return new T.Color(0x62642b).lerp(new T.Color(0x294828),noise(x*.007,d*.006))
 if(d<-285||abs(x)>480){
   let a=floor(u/63),b=floor((d+.13*x+19*sin(u*.021))/39)
   let c=[0xb2a54d,0x8a922e,0x697b2a,0xb08b49,0x708338,0x64893c,0x937f36,0x56712f]
   return tint(c[floor(hash(a,b)*c.length)],.77+.47*q)
 }
 return tint(0x6d892f,.74+.43*q)
}
// Static masonry, cut stone surrounds, soffits and roofs go into common indexed surfaces.
// A small local basis lets the octagonal corner elevations use the same measured profiles.
function stonework(){
 const v=[],cs=[],idx=[],colors=new Map()
 let xo=0,yo=0,zo=0,co=1,si=0
 function basis(x=0,y=0,z=0,a=0){xo=x;yo=y;zo=z;co=cos(a);si=sin(a)}
 function at(x,y,z){return [xo+co*x+si*z,yo+y,zo-si*x+co*z]}
 function point(p,c){
   v.push(...at(...p))
   let cc=c
   if(typeof c==='number'){cc=colors.get(c);if(!cc){cc=new T.Color(c);colors.set(c,cc)}}
   cs.push(cc.r,cc.g,cc.b)
 }
 function face(a,b,c,d,col,second=col){
   let k=v.length/3;point(a,col);point(b,col);point(c,second)
   idx.push(k,k+1,k+2);if(d){point(d,second);idx.push(k,k+2,k+3)}
 }
 function front(x,y,z,w,h,c,c2){face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,c2)}
 function block(x,y,z,w,h,d,c){
   let l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,t=y+h
   front(x,y,f,w,h,c);front(x,y,b,-w,h,c)
   face([l,t,f],[r,t,f],[r,t,b],[l,t,b],c);face([l,y,b],[r,y,b],[r,y,f],[l,y,f],c)
   face([l,y,b],[l,y,f],[l,t,f],[l,t,b],c);face([r,y,f],[r,y,b],[r,t,b],[r,t,f],c)
 }
 function surface(n,m,f){
   let k=v.length/3
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     let [p,c]=f(i/n,j/m,i,j);point(p,c)
     let a=k+j*(n+1)+i;if(i<n&&j<m)idx.push(a,a+1,a+n+1,a+n+1,a+1,a+n+2)
   }
 }
 function lathe(x,y,z,profile,c,n=32,angle=0){
   surface(n,profile.length-1,(u,f,i,j)=>{
     let [w,h,b]=profile[j],a=angle+tau*u
     return [[x+w*sin(a),y+h,z+w*cos(a)],b??c]
   })
 }
 function band(x,y,z,w,h,c,n=24){
   lathe(x,y,z,[[.001,0],[w,0],[w,h],[.001,h]],c,n)
 }
 function strip(a,b,w,c){
   let [x,y,z]=a,[u,t]=b,dx=u-x,dy=t-y,d=Math.hypot(dx,dy)
   if(d<1e-6)return
   let h=w*.5/d,xx=dy*h,yy=-dx*h
   face([x+xx,y+yy,z],[u+xx,t+yy,b[2]],[u-xx,t-yy,b[2]],[x-xx,y-yy,z],c)
 }
 function finish(){return geo(v,idx,cs)}
 return {basis,at,face,front,block,surface,lathe,band,strip,finish}
}
// Two tangent radii to the apex. Recesses have masonry returns and a curved ceiling.
function archPt(u,r,s,h){
 let t=abs(u),f=1-t
 return [Math.sign(u)*r*((4*t-t**4)/3),s+(h-s)*(f*(1+.28*t))]
}
function portal(m,x,y,z,w,h,r,depth,c,trim,opts={}){
 const {face,front,strip,block}=m
 let s=h*.538,top=h*.86,back=z-depth, n=opts.royal?48:22
 let dark=tint(c,.25), light=tint(c,.68),tw=opts.royal?.26:.135
 function arc(i,off=0,Z=z){let [a,b]=archPt(i*2/n-1,r+off,s,top+off*1.18);return [x+a,y+b,Z]}
 for(let a of sides){
   let d=x+a*r
   front(x+a*(w*.5+r)/2,y,z,w*.5-r,s,c)
   face([d,y,z],[d,y,back],[d,y+s,back],[d,y+s,z],light,dark)
   for(let [dx,l,b] of [[0,tw,trim],[tw,.063,opts.royal?jasper:shade],[tw+.09,.045,trim]]){
     front(x+a*(r+dx+l*.5),y,z+.057,l,s,b)
   }
   let f=x+a*(w*.5-.23)
   block(f,y,z+.025,.16,h-.15,.14,trim)
   front(f-a*.17,y,z+.024,.066,h-.29,opts.royal?lapis:shade)
 }
 for(let i=0;i<n;i++){
   let a=arc(i),b=arc(i+1),l=[a[0],y+h,z],u=[b[0],y+h,z]
   face(a,b,u,l,c)
   face(b,a,arc(i,0,back),arc(i+1,0,back),light,dark)
   for(let [q,t,cc] of [[0,tw,trim],[tw,.07,opts.royal?lapis:shade],[tw+.07,.08,trim]]){
     face(arc(i,q,z+.06),arc(i+1,q,z+.06),arc(i+1,q+t,z+.06),arc(i,q+t,z+.06),cc)
   }
 }
 for(let a of sides)front(x+a*(w*.5+r)/2,y+s,z,w*.5-r,h-s,c)
 block(x,y+h-.22,z+.025,w,.16,.2,trim);front(x,y+h-.47,z+.032,w-.56,.065,shade)
 if(opts.open)return
 // Shadow gradients deep in the entrance.
 front(x,y,back-.015,2*r+.1,h*.58,tint(c,.58),dark)
 front(x,y+h*.58,back-.015,2*r+.1,h*.42,dark,tint(c,.13))
 block(x,y-.075,z-depth*.5,2*r+.1,.15,depth,tint(c,.69))
}
function jali(m,x,y,z,r,h,cols,deep=false){
 let {front,face,strip}=m,top=y+h*.68,cell=2*r/cols,side=cell*.58
 const head=t=>top+h*.32*Math.pow(max(0,1-abs(t/r)**1.21),.56)
 for(let i=0;i<cols;i++){
   let a=i*cell-r,b=a+cell,yt=head(a),yt2=head(b)
   face([x+a,y,z-.085],[x+b,y,z-.085],[x+b,yt2,z-.085],[x+a,yt,z-.085],deep?0x100f1a:0x2e2531)
   strip([x+a,yt,z],[x+b,yt2,z],cell*.3,milk)
   let q=cell*.13
   for(let j=0;j*1.5*side<max(yt,yt2)-y-.36*side;j++){
     let u=x+a+cell*(.5*(j%2)),v=y+(1.5*j+.2)*side
     if(v>head(u-x)-1.31*side||u<x-r+.12*cell)continue
     if(deep&&abs(u-x)<1.3&&v<y+3.4)continue
     let a1=[u,v,z],a2=[u,v+side,z]
     strip(a1,a2,q,pearl)
     for(let k of sides)strip(a2,[u+k*cell*.5,v+side*1.5,z],q,pearl)
   }
 }
 for(let k of sides)front(x+r*k,y,z,.13,h*.69,milk)
 for(let i=1;i<4;i++)if(deep&&i<3){for(let k of sides)front(x+k*(r+1.41)*.5,y+h*.18*i,z+.025,r-1.41,.066,shade)}else front(x,y+h*.18*i,z+.025,2*r,.066,shade)
 if(deep){
   for(let a of sides){
     front(x+a*1.34,y,z+.05,.22,3.68,lapis)
     front(x+a*1.22,y,z+.06,.046,3.55,gilt)
   }
   front(x,y+3.4,z+.05,2.78,.23,lapis)
 }
}
// Makrana panels. Carve a separate coloured stone for each leaf and petal.
function petal(m,x,y,z,a,l,w,c,relief=.005){
 let u=sin(a),v=cos(a),off=(s,t,d)=>[x+l*u*s+w*v*t,y+l*v*s-w*u*t,z+d]
 if(relief>.01){
   let base=tint(c,.56),outline=tint(c,.39),tip=tint(c,1.23)
   let reliefPoint=(g,t,lift=0)=>{
     let d=.521*pow(max(0,sin(PI*pow(t,1.446))),.56),x=(g+1)*.5
     let h=relief*sin(PI*t)*(.33+.36*(1-abs(g))+.136*sin(g*PI*3)*sin(PI*t))
     return off(t*(1-.023*pow(t,6)*cos(x*PI*6)),g*d*(1+.04*sin(t*31)),h+lift)
   }
   m.surface(14,18,(i,t)=>{
     let sh=i===0||i===1?outline:t<.18?base:t>.65?tip:c
     return [reliefPoint(i*2-1,t),sh]
   })
   for(let j of [-1,1])for(let k=1;k<=5;k++){
     let t=.226+.1*k,a=reliefPoint(j*.094,t,.00057)
     for(let i=1;i<=4;i++){
       let f=i/4,g=j*(.094+.551*f),b=reliefPoint(g,t+.11*sin(.5*PI*f),.00071)
       m.strip(a,b,.00122-.00049*f,tint(c,.58+.19*f))
       a=b
     }
   }
   return
 }
 let base=off(0,0,0),p=off(.57,0,relief),end=off(1,0,0)
 for(let k of sides){
   let b=off(.38,k*.45,0),t=off(.75,k*.39,0)
   m.face(base,b,t,p,c);m.face(p,t,end,null,c)
 }
}
function blossom(m,x,y,z,s,red=jasper,green=nephrite,detail=false){
 let stem=[[x,y,z],[x-.06*s,y+.27*s,z],[x+.028*s,y+.54*s,z],[x,y+.76*s,z]]
 for(let i=0;i<3;i++)m.strip(stem[i],stem[i+1],.016*s,green)
 for(let a of sides){
   m.strip(stem[1],[x+a*.205*s,y+.44*s,z],.014*s,green)
   for(let j=0;j<3;j++)petal(m,x-.04*s,y+s*(.08+j*.185),z+.002,a*(1.28-.22*j),s*(.25-.018*j),s*.089,green)
   for(let j=-1;j<=1;j++)petal(m,x+.205*a*s,y+.44*s,z+.004,a*.39+j*.57,s*.119,s*.062,red)
 }
 for(let j=-2;j<=2;j++)petal(m,x,y+.73*s,z+.007,j*.58,.19*s,.091*s,j%2?red:0xd7772d,detail?.014:.003)
 if(detail){
   for(let j=-2;j<=2;j++)petal(m,x,y+.733*s,z+.016,j*.58,.121*s,.021*s,0xf4ad4c)
   for(let j=-1;j<=1;j++){
     let u=x+.043*j,v=y+.805*s,xx=x+.016*j
     m.strip([xx,y+.736*s,z+.021],[u,v,z+.021],.0029,0xa0431d)
     for(let k=0;k<8;k++)petal(m,u,v,z+.022,k*PI/4,.008,.005,0x9b4729)
   }
   for(let j=0;j<22;j++){
     let a=j*TAU/22,q=.038*s
     let u=x+q*sin(a),v=y+.73*s+q*cos(a)
     m.face([u-.002,v,z+.024],[u,v-.003,z+.024],[u+.002,v,z+.024],[u,v+.003,z+.024],0xf1c26b)
   }
   for(let j=0;j<7;j++)petal(m,x,y+.73*s,z+.02,TAU*j/7,.04*s,.026*s,lapis)
 }
}
function ornament(m,w,h,z,mini=false){
 for(let a of sides){
   let bx=(w*.5-.81)*a
   m.front(bx,.06,z+.075,.77,h-.8,milk)
   for(let k of sides)m.front(bx+k*.405,0,z+.085,.092,h-.55,lapis)
   for(let j=0;j<h-1;j++){
     let y=j+.16
     for(let b of sides){
       m.strip([bx,y,z+.081],[bx+b*.295,y+.5,z+.081],.083,lapis)
       m.strip([bx+b*.295,y+.5,z+.081],[bx,y+.99,z+.081],.083,lapis)
       petal(m,bx,y+.23,z+.086,b*.39,.44,.17,jasper)
     }
   }
   for(let k=0;k<12;k++)petal(m,a*w*.32,h*.747,z+.079,k*PI/6,h*.027,h*.006,k%2?jasper:nephrite)
   for(let i=0;i<7;i++){
     let u=i/7,bx=a*w*(.324-.231*u),by=h*(.756+.089*u)
     m.strip([bx,by,z+.074],[bx-.75*a,by+.238,z+.074],.042,nephrite)
     for(let k of sides)petal(m,bx,by,z+.079,k*1.197-.45,.425,.152,k>0?jasper:nephrite)
   }
   if(!mini){
     for(let b=0;b<8;b++){
       let sc=b*.82,x=a*(w*.318-.77*b)
       blossom(m,x,h*.793+.29*sc,z+.079,1.1)
     }
   }
 }
 m.front(0,h-1.13,z+.094,w-1.1,.58,milk)
 for(let k of sides)m.front(0,h-.85+k*.317,z+.101,w-1,.084,lapis)
 for(let i=-14;i<=14;i++)for(let k of sides)petal(m,i*w*.031,h-.877,z+.111,k*1.07,.33,.21,nephrite)
}

function onion(m,x,y,z,w,h,c,main=false){
 // Bell at the haunch, ogee to the top, then a folded lotus collar.
 let p=[[.878,0,.58],[.892,.02,.85],[.895,.041,1],[.925,.058,.83],[.92,.078,.94],
   [.968,.157,1],[.994,.231],[1,.291],[.996,.346],[.982,.421],[.955,.491],
   [.908,.566],[.839,.64],[.742,.705],[.612,.771],[.471,.824],[.315,.873],[.18,.919],[.095,.957],[.019,1]]
 m.lathe(x,y,z,p.map(([u,v,k])=>[w*u,h*v,k?tint(c,k):c]),c,main?96:36)
 for(let [q,k] of [[.026,.908],[.062,.939]])m.band(x,y+h*q,z,w*k,h*.006,shade,main?80:32)
 let n=main?24:12
 for(let i=0;i<n;i++){
   let a=i*tau/n
   m.surface(4,5,(u,v)=>{
     let b=a+(.5-u)*tau/n*pow(max(0,1-v),.43),k=.064+.408*v,
      R=w*(k+.015+.011*sin(u*PI)),Y=y+h*(.982-.155*v+.004*sin(u*PI))
     return [[x+R*sin(b),Y,z+R*cos(b)],u===0||u===1?tint(c,.56):tint(c,.88)]
   })
 }
}
function finial(m,x,y,z,h,large=false){
 let profile=[[.076,0],[.157,.046],[.125,.081],[.027,.095],[.023,.19],[.074,.212],[.105,.265],[.095,.32],[.043,.378],[.027,.416],[.084,.472],[.086,.502],[.031,.569],[.019,.622],[.057,.66],[.018,.728],[.004,1]]
 m.lathe(x,y,z,profile.map(([a,b])=>[h*a,b*h]),gilt,large?32:10)
 if(large)for(let k of sides){
   for(let j=0;j<9;j++){
     let a=j*PI/18,b=(j+1)*PI/18
     m.strip([x+k*h*.12*sin(a),y+h*(.83-.127*cos(a)),z],[x+k*h*.12*sin(b),y+h*(.83-.127*cos(b)),z],h*(.03-j*.0028),gilt)
   }
 }
}
function chhatri(m,x,y,z,w,c=milk,slim=false){
 let b=slim?1.28:1.04
 m.band(x,y,z,w*.95,w*.095,c,8)
 for(let i=0;i<8;i++){
   let a=(i+.5)*PI/4,g=x+w*.81*sin(a),t=z+w*.81*cos(a)
   m.lathe(g,y,z*0+t,[[.11*w,0],[.122*w,.19*w],[.078*w,.22*w],[.058*w,w*b*.79],[.114*w,w*b*.85],[.16*w,w*b]],c,8)
   let g2=x+w*.81*sin(a+PI/4),t2=z+w*.81*cos(a+PI/4)
   for(let j=0;j<10;j++){
     let low=u=>[mix(g,g2,u),y+w*b*(.723+.23*pow(max(0,sin(u*PI)),.63)),mix(t,t2,u)]
     let l=low(j/10),r=low((j+1)/10)
     m.face(l,r,[r[0],y+w*b,r[2]],[l[0],y+w*b,l[2]],c)
   }
 }
 let q=y+w*b
 m.lathe(x,q,z,[[.87*w,-.09*w],[1.18*w,-.055*w,shade],[1.18*w,.011*w],[.87*w,.111*w],[.85*w,.2*w]],c,8,PI/8)
 onion(m,x,q+.18*w,z,w*.871,w*.96,milk)
 finial(m,x,q+1.126*w,z,w*.45)
}
function spire(m,x,y,z,sz,c=pearl){
 let p=[[.115,0],[.132,.063],[.072,.115],[.07,.55],[.11,.574],[.123,.624],[.071,.661],[.118,.723],[.094,.799],[.026,.884],[.006,1]]
 m.lathe(x,y,z,p.map(([r,u])=>[r*sz,u*sz]),c,10)
}
function minaret(m,f,x,z){
 let R=h=>2.83-h*.024
 m.band(x,0,z,3.94,B+.19,pearl,8)
 m.band(x,B+.17,z,3.26,.43,milk)
 m.lathe(x,B+.43,z,[[3.06,0],[3.03,.3],[2.79,.5],[2.54,12],[2.26,23],[1.96,34.95]],milk,48)
 for(let i=0;i<3;i++){
   let h=[11.28,22.7,34.36][i],a=R(h),y=B+h
   m.lathe(x,y,z,[[a,-.8],[a+.04,-.67,shade],[a+.73,-.19],[a+.84,-.145],[a+.84,.1],[a+.77,.16],[a+.77,.24],[a,.25]],pearl,40)
   for(let y0 of [.32,.91,1.02])m.lathe(x,y+y0,z,[[a+.69,0],[a+.8,.022],[a+.75,.105]],milk,40)
   for(let j=0;j<48;j++){
     let b=tau*j/48,dx=sin(b),dz=cos(b)
     m.lathe(x+dx*(a+.706),y,z+dz*(a+.706),[[.059,.25],[.057,1.09]],pearl,5)
     if(j%2===0)m.lathe(x+dx*(a+.37),y,z+dz*(a+.37),[[.112,-.64],[.255,-.17]],pearl,5)
     let p=(jj,t)=>[x+sin(tau*jj/48)*(a+.69),y+t,z+cos(tau*jj/48)*(a+.69)]
     for(let k of sides)f.face(p(j,.465),p(j+1,.465+k*.384),p(j+1,.529+k*.384),p(j,.529),milk)
   }
   for(let j=0;j<4;j++){
     let b=j*PI/2,y0=h-5.83,rad=R(y0)+.021
     m.basis(x,B,z,b);m.front(0,y0,rad,.43,1.26,0x352d37)
     m.block(0,y0-.08,rad,.53,.069,.074,pearl)
     m.basis()
   }
 }
 chhatri(m,x,B+34.62,z,2.75,milk,true)
}
function monument(){
 let m=stonework(),f=stonework()
 let dx=19.25,edge=28.45,r=11,sw=dx-r
 for(let face=0;face<4;face++){
   let a=face*PI*.5,b=a+PI*.25
   m.basis(0,B,0,a);f.basis(0,B,0,a)
   portal(m,0,0,29.45,22,32.55,8.06,8.32,milk,pearl,{royal:true})
   ornament(m,22,32.55,29.45)
   jali(f,0,.05,21.35,3.33,7.51,21,true)
   jali(f,0,10.29,21.39,3.7,7.81,19)
   for(let [y0,h0] of [[.03,7.51],[10.27,7.92]]){
     m.front(0,y0,21.15,5.86,h0*.71,0x251f2d)
     for(let i=0;i<22;i++){
       let A=i*2/22-1,C=(i+1)*2/22-1
       m.face([A*3.3,y0,21.17],[C*3.3,y0,21.17],[C*3.3,y0+h0*(.68+.32*(1-abs(C)**1.21)**.56),21.17],[A*3.3,y0+h0*(.68+.32*(1-abs(A)**1.21)**.56),21.17],0x1a1921)
     }
   }
   m.block(0,32.54,28.85,22,.33,1.41,pearl)
   m.block(0,28.21,24.113,22,4.34,10.33,milk)
   for(let k of sides){
     m.block(k*10.35,0,28.43,1.28,32.6,1.91,pearl)
     m.lathe(k*10.94,0,29.5,[[.317,0],[.315,32.7]],milk,10)
     spire(m,k*10.94,32.58,29.47,4.64)
     spire(m,k*dx,29.24,edge,4.2)
     m.lathe(k*dx,0,edge,[[.37,0],[.337,29.52]],pearl,8)
     for(let vy of [0,14.23]){
       let q=k*(dx+r)*.5
       portal(m,q,vy,edge,sw,14.23,3.36,3.19,milk,pearl)
       jali(f,q,vy+.19,edge-3.15,1.38,3.53,8)
       m.front(q,vy+.15,edge-3.16,2.64,3.3,0x28252c)
       jali(f,q,vy+5.665,edge-3.15,1.32,2.63,8)
       m.front(q,vy+5.665,edge-3.16,2.56,2.26,0x322d32)
       m.block(q,vy+4.85,edge-3.05,6.72,.11,.34,pearl)
     }
     for(let j=0;j<=19;j++){
       let by=j*1.61+.25
       for(let l of sides)m.strip([k*10.79,by,29.82],[k*10.79+l*.19,by+.23,29.82],.072,lapis)
     }
     // Inlaid dado close to each entrance, with a few different flowers.
     for(let j=0;j<4;j++){
       let bx=(8.58+.515*j)*k
       f.front(bx,.19,29.541,.492,1.17,tint(pearl,1.015))
       blossom(f,bx,.282,29.546,.911,j%2?jasper:0x932733,j%2?0x215e4e:0x316052,true)
     }
     for(let y of [.11,1.381,1.465])f.block(k*9.5,y,29.53,2.45,.028,.075,lapis)
   }
   m.block(0,28.45,27.11,dx*2,.99,2.68,pearl)
   for(let i=-28;i<=28;i++){
     let y=abs(i)<16?32.83:29.42
     m.front(i*.675,y,abs(i)<16?29.49:edge,.16,.34,milk)
   }
   let d=(edge+dx)/Math.SQRT2,w=(edge-dx)*Math.SQRT2
   m.basis(0,B,0,b);f.basis(0,B,0,b)
   for(let j=0;j<2;j++){
     let y=j*14.23
     portal(m,0,y,d,w,14.23,4.2,3.4,milk,pearl)
     for(let k of sides){
       for(let y0 of [.39,5.37]){
         m.front(k*.77,y+y0,d-3.38,1.31,2.84,0x29212c)
         jali(f,k*.77,y+y0,d-3.3,.635,2.85,4)
       }
     }
     m.block(0,y+4.77,d-3.22,8.4,.13,.49,pearl)
     for(let k of sides){
       m.front(k*5.28,y+.19,d+.017,.087,13.04,shade)
       m.front(k*5.57,y+.19,d+.017,.041,13.04,lapis)
     }
   }
   m.block(0,28.45,d-.764,w,1,1.522,pearl)
   for(let j=-9;j<=9;j++)m.front(j*.652,29.43,d,.23,.31,milk)
   m.face([-w/2,29.21,d],[w/2,29.21,d],[0,29.21,d-7.15],null,pearl)
 }
 m.basis();f.basis()
 m.block(0,B+27.61,0,37.8,1.12,54,milk);m.block(0,B+27.6,0,54,1.14,37.8,milk)
 m.band(0,B+28.54,0,26.38,.26,pearl,8)
 m.lathe(0,B+28.53,0,[[12.43,0],[12.34,.49],[11.47,.64],[11.47,6.21],[11.75,6.32],[11.69,6.58],[11.24,6.75]],milk,88)
 onion(m,0,B+35.13,0,12.59,22.24,milk,true)
 finial(m,0,B+57.29,0,9.21,true)
 for(let x of sides)for(let z of sides){
   chhatri(m,x*15.72,B+28.72,z*15.72,4.81)
   minaret(m,f,x*46.62,z*46.62)
 }
 m.block(0,.013,0,95.45,B-.04,95.45,pearl)
 for(let i=0;i<4;i++){
   m.basis(0,0,0,i*PI/2)
   m.block(0,B-.28,47.72,95.7,.27,.39,milk)
   for(let j=-10;j<=10;j++){
     let a=j*4.24
     portal(m,a,.08,47.955,4.24,5.87,1.72,.194,milk,pearl)
   }
   for(let j=-94;j<=94;j++){
     if(i===0&&abs(j*.48)<5.6)continue
     m.block(j*.48,B,47.67,.095,.89,.18,milk)
     for(let k of sides)m.strip([j*.48-.24,B+.481+.29*k,47.71],[j*.48+.24,B+.481-.29*k,47.71],.057,milk)
   }
   for(let k of sides)m.block(24.21*k,B+.85,47.68,43,.107,.172,milk)
 }
 m.basis()
 for(let j=0;j<38;j++){
   let y=(38-j)*B/38
   m.block(0,-.02,47.86+j*.283,9.78,y+.02,.301,j%2?pearl:milk)
   for(let k of [-4.82,0,4.82])m.block(k,0,47.86+j*.283,.23,y+.49,.309,milk)
 }
 return [m.finish(),f.finish()]
}
function redHalls(){
 let m=stonework()
 // Mosque and jawab face each other. Small end porches toward garden and river.
 for(let a of sides){
   let x=127.2*a,dir=-PI*.5*a
   m.basis(x,.58,0,dir)
   m.block(0,-.58,0,62,.58,31,redstone)
   m.block(0,0,-2.3,56.58,13.83,18.76,redstone)
   m.block(0,13.81,0,56.72,.4,23.54,pearl)
   m.block(0,14.19,0,56.52,.83,23.46,redstone)
   portal(m,0,0,13.08,17.8,20.3,6.35,5.77,redstone,milk,{royal:true})
   ornament(m,17.8,20.3,13.08,true)
   m.block(0,15,10.16,17.81,5.32,5.6,redstone)
   m.block(0,20.34,11.83,18.08,.28,2.65,pearl)
   for(let k of sides){
     for(let i=0;i<2;i++){
       let px=k*(13.74+9.67*i)
       portal(m,px,0,11.76,9.66,13.83,3.62,4.66,redstone,milk)
       m.front(px,.015,7.123,5.6,8.21,0x2f1a1a)
       for(let j of sides)m.front(px+j*4.13,.06,11.87,.14,12.55,pearl)
     }
     m.lathe(k*8.86,0,13.25,[[.53,0],[.5,20.45]],redstone,10)
     spire(m,k*8.86,20.45,13.25,3.56,redstone)
     for(let l of sides){
       m.band(k*27.25,0,l*10.37,2.46,15.54,redstone,8)
       for(let y of [1.1,6.89,13.67,15.29])m.band(k*27.25,y,l*10.37,2.53,.21,milk,8)
       chhatri(m,k*27.25,15.41,l*10.37,2.47,redstone,true)
     }
   }
   for(let i=-1;i<=1;i++){
     let r=i===0?9.32:7.22
     m.band(i*17.68,14.75,0,r*.91,1.33,pearl,32)
     onion(m,i*17.68,15.91,0,r,r*1.12,pearl)
     finial(m,i*17.68,15.87+r*1.12,0,2.52)
   }
   for(let i=-52;i<=52;i++)m.block(i*.537,14.99,11.61,.33,.41,.239,milk)
   for(let t of sides){
     m.basis(x,.58,t*28.34,t>0?0:PI)
     portal(m,0,0,2.45,14.5,13.79,4.96,2.38,redstone,milk)
     for(let c of sides)m.block(c*8.05,0,1.2,1.78,13.84,2.53,redstone)
     m.front(0,.1,.14,7.46,7.85,oxide)
   }
   m.basis()
   for(let k of sides){
     m.block(a*82+k*7.5,-.029,0,1,.364,34,pearl)
     m.block(a*82,-.029,k*16.25,14,.364,1.5,pearl)
   }
   m.block(a*82,-.021,0,14,.244,31,0x508983)
 }
 return m.finish()
}
function gateAndWalls(p){
 let m=stonework()
 for(let a of sides){
   m.basis(0,0,365,a<0?PI:0)
   portal(m,0,0,17.04,18.82,23.05,6.86,17.05,redstone,milk,{royal:true,open:true})
   ornament(m,18.82,23.05,17.04,true)
   for(let k of sides){
     for(let j of [0,9.05])portal(m,k*14.97,j,13.81,11.09,9.05,3.17,3.1,redstone,milk)
     m.block(k*14.14,0,5.21,12.7,18.21,10.64,oxide)
     m.block(k*8.09,0,0,2.42,22.93,33.84,redstone)
     m.band(k*19.66,0,12.52,2.87,18.57,redstone,8)
     for(let y of [.61,8.94,17.33,18.47])m.band(k*19.66,y,12.52,2.94,.2,milk,8)
     chhatri(m,k*19.66,18.55,12.52,2.71,redstone)
     spire(m,k*9.38,22.93,17,4.34,redstone)
   }
   m.block(0,19.97,8.5,18.9,3.15,17,redstone)
   for(let i=-5;i<=5;i++)chhatri(m,i*1.56,23.13,15.74,.725,redstone)
   m.basis()
   m.block(a*149,-.17,210,2.53,5.37,315,redstone)
   m.block(a*149,4.91,210,2.95,.31,315,pearl)
   m.block(a*85,0,365,129,6.56,5.29,redstone)
   for(let z of [-47,47,201,357]){
     m.band(a*143,0,z,7.71,10.81,redstone,8)
     m.band(a*143,10.48,z,8.1,.56,pearl,8)
     chhatri(m,a*143,10.9,z,4.18,redstone)
   }
   // Forecourt arcade.
   for(let i=0;i<19;i++){
     let x=a*(12+6.9*i)
     portal(m,x,0,453,6.9,6.26,2.53,2.93,redstone,pearl)
     m.block(x,6.08,451.25,6.92,.35,4.16,pearl)
   }
 }
 m.basis(0,-H,-56,PI)
 for(let j=-24;j<=24;j++){
   portal(m,j*6.076,0,.74,6.1,8.22,2.43,.63,redstone,pearl)
   m.front(j*6.076,.08,.204,2.7,4.395,oxide)
 }
 m.block(0,8.22,.48,300,.54,1.26,pearl)
 mesh(p,m.finish(),redstone,'brick')
}
function gatewayLife(p){
 let layer=local(p,0,0,352,356),q=group(layer,0,0,-352),m=stonework()
 for(let s of sides){
   m.basis(6.796*s,0,365,-PI*s/2)
   for(let k=-2;k<=2;k++){
     let x=k*6.46
     m.front(x,.291,.01,5.996,8.317,oxide)
     m.front(x,.37,.028,5.824,8.133,redstone)
     for(let j of sides){
       m.block(x+j*2.969,0,.051,.109,9,.167,pearl)
       m.front(x+j*2.62,2.14,.071,.083,5.98,milk)
       for(let b=0;b<14;b++)petal(m,x+2.586*j,2.42+b*.397,.082,-j*1.23,.239,.129,pearl)
     }
     for(let y of [.47,1.92,2.102,8.115])m.block(x,y,.076,5.934,.087,.089,pearl)
     for(let j=0;j<7;j++)blossom(m,x+(j-3)*.782,.578,.095,1.228,milk,0xbcb074)
     for(let k=0;k<12;k++){
       let a=k*PI/6
       petal(m,x,5.1,.141,a,1.774,.507,pearl)
       petal(m,x,5.1,.162,a,1.589,.361,oxide)
     }
   }
   m.block(0,9.12,.115,34,.224,.31,pearl)
   box(q,0xe9cfae,s*5.87,.048,365,.156,.045,33.7)
   for(let k=0;k<10;k++){
     let t=k*3.38+349.66
     box(q,0xf2dec7,s*5.383,.049,t,.382,.041,.382,'marble',[0,PI/4,0])
   }
   for(let i=0;i<17;i++){
     let x=s*r(2.38,5.723),z=r(349,381)
     person(q,x,.029,z,r(.87,1.023),pick(kurtas),pick(skins),r(2.55,3.59),{style:i%2?'sari':'pants'})
     spot(q,x,.034,z,.36,.321)
   }
   for(let i=0;i<2;i++)for(let j of [-1,1]){
     let x=s*(43+i*67),z=407.52+j*13.1
     box(p,pearl,x,.074,z,52.42,.122,19.989)
     box(p,0x6c7d34,x,.175,z,51.54,.166,19.119,terrain)
     for(let k of sides){
       box(p,0x365529,x,.37,z+k*9.185,51.445,.29,.347,'leaf')
       for(let t of [-2,-1,0,1,2]){
         let nx=x+t*10.43,nz=z+k*5.1
         rod(q,0x623624,[nx,.192,nz],[nx,3.722,nz],.162)
         add(p,'clump',pick(crown),nx,r(3.7,5.039),nz,2.491,2.173,2.349,'leaf')
       }
     }
   }
   for(let z of [400,409,418,427,436])for(let x of [12,78,136]){
     guest(q,x*s,.028,z)
   }
 }
 mesh(q,m.finish(),milk,'marble')
 for(let z of [354.4,365,375.6]){
   rod(q,0x433120,[0,19.71,z],[0,10.148,z],.024,iron)
   for(let h of [9.1,9.9])cyl(q,0x875821,0,h,z,.472,.127,.472,iron)
   cyl(q,0xe6a44a,0,9.501,z,.303,.797,.303,lit)
   for(let j=0;j<8;j++)rod(q,0x7f4919,[.34*cos(j*PI/4),9.071,z+.34*sin(j*PI/4)],[.34*cos(j*PI/4),9.979,z+.34*sin(j*PI/4)],.027,iron)
   cone(q,0x8f5119,0,10.195,z,.487,.548,.487,iron)
 }
}
function carvedStone(){
 let src=mat('marble')
 // Cylindrical block courses go around the breast of the cupola.
 let shader=src.fragmentShader.replace('c=mix(c,veil,haze);',`
   float radial=length(lp.xz);
   float cap=step(41.21,lp.y)*(1.-step(64.1,lp.y))*(1.-step(13.,radial));
   vec2 tier=vec2(atan(lp.x,lp.z)*10.345,lp.y*1.968);
   tier.x+=.5*mod(floor(tier.y),2.);
   vec2 dline=abs(fract(tier)-.5);
   vec2 aa=max(vec2(.011),fwidth(tier));
   float grout=max(smoothstep(.423,.5+aa.x*.61,dline.x),smoothstep(.426,.5+aa.y*.63,dline.y));
   float sunlit=max(0.,dot(normalize(no),sun));
   float sugar=fb(lp.xy*vec2(2.4,5.9)+.29*lp.z);
   c*=1.+cap*((sugar-.5)*.196+(cell(tier)-.5)*.136-grout*.29+.059);
   vec2 axis=abs(lp.xz)-vec2(46.62);
   float stem=(1.-step(3.75,length(axis)))*step(7.,lp.y)*(1.-step(41.,lp.y));
   vec2 course=vec2(atan(axis.x,axis.y)*2.87,lp.y*1.996);
   course.x+=.5*mod(floor(course.y),2.);
   vec2 mn=abs(fract(course)-.5);
   vec2 aa2=clamp(fwidth(course),vec2(.01),vec2(2.));
   float mortar=max(smoothstep(.459,.49+aa2.x*.59,mn.x),smoothstep(.441,.49+aa2.y*.57,mn.y));
   c*=1.+stem*((cell(floor(course))-.399)*.135-mortar*.39);
   c+=vec3(.295,.119,.053)*(cap+.371*stem)*sh*sunlit*sunlit;
   c=mix(c,veil,haze);`)
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:src.vertexShader,fragmentShader:shader})
}
function pool(p,g){
 // Real, mirrored stone geometry. The open floor below the canal masks the reflection.
 let mirror=local(p,0,0,151,543),flip=group(mirror,0,W*2,-151)
 flip.scale.y=-1
 let base=carvedStone(),matWater=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,fragmentShader:base.fragmentShader,vertexShader:base.vertexShader})
 matWater.uniforms=uniforms
 // Compute the lighting in the upright frame, reflect the position alone.
 matWater.vertexShader=matWater.vertexShader.replace(/gl_Position\s*=\s*projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*v\s*;/,`
   vec3 iu=normalize(mat3(modelMatrix)[1]);up=-iu;
   wp-=iu*2.0*(position.y-0.055);
   no=reflect(no,iu);
   vec4 vv=modelViewMatrix*v;
   gl_Position=projectionMatrix*vv;`)
 for(let shape of g){
   let z=new T.Mesh(shape,matWater);flip.add(z)
 }
 // Sky seen in the gaps between the towers.
 let bed=mesh(mirror,new T.PlaneGeometry(880,1230).rotateX(-PI/2),0x799fbb,'base',0,-110,-110)
 bed.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
   varying vec3 eyeR,top;
   void main(){eyeR=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;top=normalize(mat3(modelMatrix)[1]);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:common+`varying vec3 eyeR,top;
   void main(){vec3 d=reflect(normalize(eyeR),top);gl_FragColor=vec4(air(d)*vec3(.61,.79,.93),1.);}`})
 let vv=[],ii=[]
 for(let [r,a,b] of [[4.86,61,190.5],[10.85,190.5,211.5],[4.86,211.5,344]]){
   let i=vv.length/3
   vv.push(-r,W,a,r,W,a,r,W,b,-r,W,b);ii.push(i,i+2,i+1,i,i+3,i+2)
 }
 let skim=mesh(p,geo(vv,ii),0x357989,'water')
 skim.material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:true,
   vertexShader:`varying vec3 V,lp,up;void main(){lp=position;up=normalize(mat3(modelMatrix)[1]);V=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:common+`varying vec3 V,lp,up;
   uniform sampler2D bed,bedDepth;
   uniform float hasBed;
   void main(){
     float d=length(V);vec2 p=lp.xz;
     float f=abs(dot(normalize(V),up));
     float h=fb(vec2(p.x*3.,p.y*20.)+vec2(tm*.71,1.72*tm))-.5;
     float a=fb(p*vec2(1.91,8.6)-tm*.8)-.5;
     vec2 tile=abs(fract(p*vec2(1.82,1.65)+.5)-.5);
     float seam=1.-smoothstep(.002,.006+.55*fwidth(p.y),min(tile.x,tile.y));
     float line=sin(11.*p.y+2.6*tm+5.*a)*.028;
     vec3 c=mix(vec3(.045,.171,.265),vec3(.061,.288,.33),f);
     c+=vec3(.18,.33,.39)*(a+.45*h+line-.29*seam*f);
     float shine=smoothstep(.23,.32,h+.43*a);
     vec2 uv=gl_FragCoord.xy/pix;
     float hit=mod(tm+3.,8.)-1.367;
     float dd=distance(p,vec2(-4.48,222.03));
     float env=step(0.,hit)*exp(-33.*abs(dd-.56*hit)-1.66*hit);
     float ring2=distance(p,vec2(-4.583,222.247));
     float amp2=step(.214,hit)*exp(-43.*abs(ring2-.418*(hit-.214))-1.92*hit);
     float splash=env*sin(48.*dd-28.*hit)+amp2*cos(45.*ring2-19.*hit);
     env+=amp2;
     vec2 delta=vec2(h*.012,a*.026+line*.031)+normalize(p-vec2(-4.48,222.03))*.014*splash;
     float reach=smoothstep(9.,31.,d);
     float stutter=fb(p*vec2(5.91,15.7)+tm*vec2(-.32,2.38))-.5;
     float facet=fb(p*vec2(9.3,26.21)+vec2(.74*tm,1.63*tm))-.5;
     delta+=reach*vec2(.011*stutter,.018*facet);
     vec2 samplePos=uv+delta;
     if(texture(bedDepth,samplePos).x<gl_FragCoord.z)samplePos=uv;
     vec3 reflected=texture(bed,samplePos).rgb;
     float ratio=clamp(.31+.69*f+h*.72+a*.55+line+shine*.18,.06,.91);
     vec3 toned=reflected*vec3(.67,.744,.86);
     vec3 pool=mix(toned,c,ratio)+vec3(1.,.86,.59)*(shine*.61+env*.111);
     float glint=n(p*vec2(4.2,11.26)+vec2(-.516*tm,1.046*tm));
     float twinkle=(1.-smoothstep(55.,128.,d))*smoothstep(.809,.969,glint+.19*facet+.17*h);
     twinkle+=.44*smoothstep(.189,.302,stutter+facet*.34+h*.39);
     pool+=vec3(.973,.825,.647)*reach*(.74*twinkle+.071*facet+.034*stutter);
     pool=mix(pool,pool*vec3(.936,.871,.798),reach*.714);
     gl_FragColor=hasBed>.5?vec4(pool,1.):vec4(c,ratio);
   }`})
 skim.material.onBeforeRender=mat('water').onBeforeRender
 skim.renderOrder=4
}
// The fixed sun projects to (-1.69,-.14) per metre in this face. These
// penumbras preserve small moving shadows when the district depth map is coarse.
function visitorShade(p,x,y,z,h=1,a=0){
 let dx=-1.646*h,dz=-.141*h,stretch=.152*h
 for(let k of sides){
   let ux=.099*k*cos(a),uz=-.099*k*sin(a)
   spot(p,x+ux+dx*.218,y,z+uz+dz*.218,.713*h,stretch*.75,.658,-.086)
   spot(p,x+ux,y+.001,z+uz,.186*h,.145*h,.694,a)
 }
 spot(p,x+dx*.637,y,z+dz*.637,.942*h,.292*h,.68,-.086)
 spot(p,x+dx*.803,y,z+dz*.803,.431*h,.401*h,.524,-.086)
 spot(p,x+dx*.959,y,z+dz*.959,.343*h,.207*h,.549,-.086)
}
function guest(p,x,y,z,a=r(0,tau),scale=1,sari=rand()<.42,shirt=pick(kurtas)){
 if(!p.userData.inMarket)spot(p,x,y+.006,z,.434,.353,.682,a)
 if(z>66&&z<348&&y<.14&&abs(x)>9.19)visitorShade(p,x,y+.011,z,scale*1.66,a)
 const skin=pick(skins),hair=pick([0x1d1918,0x171214,0x30201a,0x463b39]),pants=pick([0x373448,0x344862,0x4f3932,0x252637,0xe0bc8e]), c=cos(a),s=sin(a)
 let P=(u,h,v)=>[x+scale*(u*c+v*s),y+h*scale,z+scale*(v*c-u*s)]
 let shape=(C,X,Y,Z,i,j,k,b=0,type='base')=>add(p,'e',C,...P(X,Y,Z),i*scale,j*scale,k*scale,type,[0,a,b])
 let line=(C,A,B,w)=>rod(p,C,P(...A),P(...B),w*scale)
 let pace=r(-.184,.185),scarf=pick([0xffd65f,0xdb3e15,0x229081,milk])
 for(let k of sides){
   let step=k*pace
   line(pants,[k*.088,.895,0],[k*.109,.49,step*.53+.035],.093)
   line(pants,[k*.109,.49,step*.53+.035],[k*.115,.068,step],.072)
   shape(hair,k*.115,.063,step+.053,.079,.058,.136)
   let hand=[k*.256,r(.8,1.07),-step+.118]
   line(shirt,[k*.164,1.326,0],[k*.247,1.127,-step*.32],.074)
   line(skin,[k*.247,1.132,-step*.32],hand,.054)
   shape(skin,...hand,.051,.079,.053)
 }
 shape(shirt,0,1.203,0,.232,.268,.147,0,cloth)
 shape(shirt,0,1.006,0,.202,.263,.14,0,cloth)
 if(sari){
   let skirt=pick([shirt,shirt,pick(dupatta)])
   cyl(p,skirt,...P(0,.548,0),.204*scale,.831*scale,.174*scale,cloth,[0,a,0])
   cyl(p,gilt,...P(0,.154,0),.21*scale,.044*scale,.179*scale,cloth,[0,a,0])
   shape(skirt,-.104,.96,-.135,.153,.542,.093,-.181,cloth)
   line(scarf,[-.18,1.417,.102],[.137,.912,.134],.041)
   shape(hair,0,1.531,-.119,.102,.111,.103)
 }else if(rand()<.27){
   shape(pants,0,1.151,-.163,.19,.236,.111)
   for(let k of sides)line(pants,[k*.135,1.392,.065],[k*.146,1.18,.153],.02)
 }
 line(skin,[0,1.38,0],[0,1.55,0],.081)
 shape(skin,0,1.592,.023,.116,.15,.127)
 shape(skin,0,1.577,.141,.031,.042,.03)
 shape(hair,0,1.653,-.009,.131,.105,.14)
 shape(hair,0,1.576,-.061,.123,.127,.081)
 if(rand()<.11)shape(scarf,0,1.69,.025,.158,.088,.174)
 if(rand()<.16)shape(ink,0,1.615,.119,.113,.035,.034)
}
function bench(p,x,z){
 let c=0xfffcf6
 for(let k of sides){
   for(let t of sides)box(p,lapis,x+.79*k,.253,z+t*.22,.061,.501,.072,iron)
   for(let j of [0,1,2])box(p,c,x,.503+.13*j,z+.243,2.03,.104,.071,'wood',[.105,0,0])
   box(p,lapis,x+k*.789,.623,z+.232,.058,.619,.056,iron)
 }
 for(let j of [-1,0,1])box(p,c,x,.464,z+j*.165,2.09,.077,.143,'wood')
}
function sprayMesh(p,data){
 let geoF=data.finish()
 if(!geoF.attributes.position.count)return
 let f=mesh(p,geoF,crown[0],'leaf'),src=mat('leaf')
 f.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,
   vertexShader:src.vertexShader.replace('vec4 v=vec4(position,1.);',`vec4 v=vec4(position,1.);
    v.x+=.048*sin(2.*position.y+position.z*.63+timW)*sin(timW*1.65+position.x*.196);`).replaceAll('timW','tm').replace('void main()', 'uniform float tm;void main()'),
   fragmentShader:src.fragmentShader.replace(/void main\(\)\s*\{/,`void main(){
    vec2 scr=lp.xz+lp.y*vec2(.62,1.13);
    float leaves=textureLod(seedTex,scr*.0158,0.).r*.55+textureLod(seedTex,scr*.036,0.).g*.25+n(scr*2.21)*.2;
    float edge=1.-abs(dot(normalize(wp-cameraPosition),normalize(no)));
    if(leaves<.361+edge*.284)discard;`)})
}
function fronds(m,x,y,z,w,h,d,c,n=7){
 let phase=r(-PI,PI),tint0=tint(c,r(.5,.75)),tint1=tint(c,r(1.05,1.25))
 m.surface(n,5,(u,v)=>{
   let a=u*tau+phase,b=v*PI,f=sin(b)*r(.77,1.23)
   return [[x+sin(a)*f*w,y-cos(b)*h*r(.88,1.12),z+cos(a)*f*d],v<.41?tint0:v>.6?tint1:c]
 })
}
// Thin, view-independent contact shadows underneath dense motifs and seated figures.
const marks=new Map()
function spot(p,x,y,z,w,d,a=.43,yaw=0){
 if(!marks.has(p))marks.set(p,{xyz:[],indices:[],rgb:[]})
 let {xyz,indices,rgb}=marks.get(p),j=xyz.length/3
 for(let [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
   xyz.push(x+u*w*cos(yaw)+v*d*sin(yaw),y,z-u*w*sin(yaw)+v*d*cos(yaw))
   rgb.push(u,v,a)
 }
 indices.push(j,j+1,j+2,j,j+2,j+3)
}
function contacts(){
 let mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`varying vec3 C;void main(){C=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 C;void main(){float s=max(0.,1.-dot(C.xy,C.xy));gl_FragColor=vec4(.006,.004,.008,C.z*s*s);}`})
 for(let [p,{xyz,indices,rgb}] of marks){
   let m=new T.Mesh(geo(xyz,indices,rgb),mat);m.renderOrder=5;p.add(m)
 }
 marks.clear()
}
function foreground(p){
 let q=local(p,0,0,213,157),f=group(q,0,0,-213)
 let seated=(x,z,shirt,skin,ang)=>{
   let a=figure(f,x,-.358,z,{shirt,skin,yaw:PI+ang,pants:0x23314d,hairStyle:x<7?'part':'bun'})
   for(let k of sides){
     a.leg(k,[.12*k,.92,.411],[.141*k,.419,.451])
     a.arm(k,[.202*k,1.156,.091],[.141*k,1.038,.328])
     spot(f,x+k*.138,.072,z-.475,.184,.251)
   }
   a.head.rotation.y=ang*2
 }
 seated(7.109,213.335,0xe4bd8b,0xa1664a,.188)
 seated(7.858,213.307,0xac254e,0x944629,-.185)
 for(let a of sides)spot(f,7.48*a,.092,213.459,1.44,.854,.55)
 // A couple on the diagonal lane, a group pausing to compose a photograph.
 let set=[[9.18,217.41,.07],[10.16,217.13,-.29],[12.237,216.84,-.88],
 [-11.73,219.33,.14],[-10.977,219.92,.46],[-12.11,213.465,2.27],[-11.511,213.75,2.8],
 [11.62,227.96,1.409],[13.763,227.5,-1.149],[14.875,226.328,-1.248],
 [-12.795,226.191,2.924],[-11.752,226.372,-2.78],[-9.832,224.13,1.34]]
 for(let [j,[x,z,a]] of set.entries()){
   let y=abs(x)>13?-.054:abs(z-213)<2?.012:.057
   person(f,x,y,z,.911+.044*(j%3),[0xb31922,0xe39c16,0x168f90,0xaf2055,0x2870aa][j%5],pick(skins),a,{style:[1,3,9,10].includes(j)?'sari':'pants',pose:j%4===0?'phone':j%3===0?'hip':'idle'})
   spot(f,x,y+.008,z,.515,.339,.673)
   visitorShade(f,x,y+.012,z,1.682,a)
 }
 for(let j=0;j<5;j++){
   let g=group(f),k=j%2?1:-1,z=j%2?206.87:199.7
   let a=figure(g,0,.071,z,{scale:j===2?.769:1,yaw:k*PI/2,shirt:pick(dupatta),pants:0x5c4437,skin:pick(skins),hairStyle:j%2?'long':'part'})
   let start=k*(18.964+1.094*j)
   spot(g,0,.084,z,.421,.33)
   visitorShade(g,0,.086,z,j===2?1.307:1.669,k*PI/2)
   animate(g,t=>{
     let u=.0941*(t-55),x=start+8.1*k*sin(u)
     g.position.x=x;a.root.rotation.y=k*(cos(u)>0?PI*.5:-PI*.5)
     a.walk(x*k);a.head.rotation.y=.31*sin(t*.79+j)
   })
 }
 // A second crew member tends the box edging, with shears, watering can and leaf clippings.
 visitorShade(f,-8.96,.067,224.13,1.677,1.87)
 let h=figure(f,-8.96,.059,224.13,{shirt:0x3c7d64,pants:0x725936,skin:0x9a653a,beard:true,yaw:1.87})
 turban(h.head,0xc27738)
 h.leg(1,[.116,.459,.039],[.124,0,.008]);h.leg(-1,[-.111,.493,.145],[-.11,0,.127])
 let can=group(h.root,.028,.795,.42)
 cyl(can,0x63806a,0,0,0,.149,.296,.149,iron)
 rod(can,0x729b80,[0,-.08,.124],[0,.107,.446],.028,iron)
 oval(can,gilt,0,.117,.449,.055,.031,.066,iron)
 add(can,'t',0x476549,0,.171,-.006,.121,.121,.121,iron,[0,1.57,0])
 animate(h.root,t=>{
   let pour=.5+.5*sin(t*.91)
   h.head.rotation.x=.591+.151*pour
   h.arm(1,[.23,1.1,.136],[.053,1.034+.033*pour,.399])
   h.arm(-1,[-.233,1.165,.061],[-.149,1.023,.319])
   can.rotation.x=.58*pour
 })
 let sprigs=stonework()
 for(let k of sides){
   for(let z of [218.54,225.41,232.31,239.1]){
     for(let j=0;j<163;j++){
       let a=j*2.39996,d=r(.196,.574),v=rand(),w=(1-v*.58)*d
       let x=7.857*k+cos(a)*w,y=.69+v*2.951,t=z+w*sin(a)
       let c=pick([0x132f18,0x285125,0x174130,0x193a28,0x3e592d])
       for(let i=-2;i<=2;i++){
         let angle=a+i*.79
         sprigs.face([x,y,t],[x+.055*cos(angle),y+.061,t+.069*sin(angle)],[x+.23*sin(angle),y+r(.12,.33),t+.23*cos(angle)],null,c)
       }
     }
   }
   for(let j=0;j<603;j++){
     let z=r(215.89,244),x=k*pick([7.294,8.47])+r(-.118,.118)
     let y=r(.442,.594),clr=pick([0xfff5cd,0xf4949f,0xf8603e,0xf6a615,0xded6ff])
     for(let b=0;b<5;b++){
       let angle=b*TAU/5+2.39996*j,w=.034*cos(angle),d=.034*sin(angle)
       let h=y+.015+.02*hash(j,b),A=[x+w-.603*d,h,z+d+.603*w],B=[x+w+.625*d,h,z+d-.625*w]
       sprigs.face([x,y,z],A,B,null,0xffc65e,clr)
       sprigs.face(A,[x+1.638*w-.34*d,h+.011,z+1.638*d+.34*w],[x+1.673*w+.38*d,h+.017,z+1.673*d-.38*w],B,clr)
       sprigs.face([x+w*.21,y+.007,z+d*.21],[x+d*.28,y+.014,z-w*.28],[x-w*.21,y+.016,z-d*.21],null,0xb46714)
       if(!b){
         sprigs.face([x-.005,y,z],[x+.006,y,z],[x+.026,.328,z-.014],null,0x3b641e)
         sprigs.face([x,y-.062,z],[x+w*1.4,y-.056,z+d*1.98],[x-d*1.264,y+.014,z+w*1.33],null,0x668325)
       }
     }
   }
 }
 mesh(f,sprigs.finish(),0x648536,'leaf')
}
function garden(p){
 let trees=stonework(),tight=stonework(),fo=local(p,0,0,202,198),flora=group(fo,0,0,-202)
 for(let s of sides){
   // The stone paths stay raised independently of the lowered, slightly uneven beds.
   for(let [lo,hi] of [[61.1,186.6],[215.54,343.92]]){
     let z=(hi+lo)/2,length=hi-lo
     box(p,0xb2583e,s*10.933,.011,z,4.163,.087,length,'brick')
     box(p,0xa95539,s*6.114,.022,z,1.578,.102,length,'brick')
     box(p,0x977f63,s*7.877,.04,z,1.78,.104,length,terrain)
     for(let x of [7.23,8.51])box(p,0x344e1d,s*x,.196,z,.355,.321,length,'leaf')
     for(let j=0;j<length;j+=1.03){
       box(p,milk,s*5.064,.25,lo+j,.44,.054,.993,'marble')
       for(let u of [5.71,6.51])box(p,tint(0xb6583a,r(.78,1.08)),s*u,.072,lo+j,.78,.023,1.009,'base')
       for(let x of [7.29,8.47]){
         for(let k=0;k<2;k++){
           let c=pick([0xffb440,0xe65f48,0xffebc0,0xffdead,0xe588ae,milk]),xx=(x+r(-.133,.13))*s,zz=lo+j+k*.481
           let near=zz>215.31&&zz<245
           rock(p,near?0x344a1e:c,xx,.379,zz,.128,near?.073:.104,.151,'leaf')
           for(let i=0;i<4;i++){
             let shade=pick([c,c,milk]),x0=xx+r(-.12,.12),y0=r(.36,.48),z0=zz+r(-.17,.17)
             rock(flora,near?0x547128:shade,x0,y0,z0,.059,.054,.06)
           }
         }
       }
     }
     for(let t=lo+3;t<hi;t+=6.87){
       let x=s*7.857,y=r(2.99,3.55)
       cyl(p,pearl,x,.24,t,.622,.286,.622,'marble')
       cyl(p,0x4d3729,x,.383,t,.565,.038,.565,terrain)
       rod(p,0x654537,[x,.37,t],[x,y-.29,t],.071)
       for(let j=0;j<9;j++){
         let sn=j/8,w=.51*(1-.64*sn),yd=.84+(y-.69)*sn
         fronds(trees,x,yd,t,w,.517,w,pick([0x134327,0x254a25,0x2a5433]),7)
         for(let i=0;i<5;i++){
           let n=i*tau/5+sn
           let pigment=pick([0x245236,0x123b26,0x3e6433])
           for(let k=0;k<10;k++){
             let angle=n+k*.113-.47,fl=.81+.49*hash(i*19+k+t,j)
             let qx=x+w*fl*sin(angle),qz=t+w*fl*cos(angle),y0=yd+.271*(hash(k,j+t)-.5)
             tight.face([qx-.062,y0,qz+.021],[qx+.065,y0+.073,qz-.062],[qx+sin(angle)*.112,y0+.182,qz+.139*cos(angle)],null,pigment)
           }
         }
       }
     }
   }
   for(let t of [184.99,213.45])bench(p,s*7.47,t)
   for(let t of [189.32,212.74]){
     box(p,pearl,s*8.068,.126,t,6.188,.253,.399,'marble')
   }
   for(let x of [15,81,142])box(p,0xb26a46,x*s,-.113,203,x===15?4.1:3.2,.109,287,'brick')
   for(let z of [63,126,200.96,277,338]){
     let d=z===200.96
     box(p,0x9b4e37,81*s,-.071,z,136,.133,d?10:3.84,'brick')
     if(d){
       box(p,pearl,s*15.1,.012,z,4.31,.094,28.96,'marble')
       box(p,milk,s*82,.022,z,130,.099,2.76,'marble')
     }
   }
   for(let i=0;i<14;i++){
     let x=s*(18+i*9.195)
     for(let j=0;j<22;j++){
       let z=69+j*12.32+r(-2.13,2.13)
       if(abs(201-z)<10.23||abs(126-z)<3.4||abs(277-z)<4.3||abs(x)<22&&abs(z-201)<27||rand()<.2)continue
       let X=x+r(-2.11,1.74),h=r(4.38,9.45),scale=r(.29,.41)*h
       if(i===0)h*=.76; if(i<3)scale*=.835
       spot(p,X,-.221,z,h*.211,h*.189,.612)
       let core=[X+r(-.22,.22),h*.57,z]
       rod(p,0x54422b,[X,-.29,z],core,h*.027,'wood')
       let N=abs(X)<48?9:4
       for(let k=0;k<N;k++){
         let a=tau*k/N+r(.25,.83),g=k?scale*r(.45,.81):0,tx=X+sin(a)*g,tz=z+cos(a)*g,ty=k?h*r(.49,.85):h*.84
         rod(p,0x674633,[X,h*.345,z],[tx,ty,tz],h*.011)
         let w=scale*r(.46,.84),c=pick(crown)
         fronds(trees,tx,ty,tz,w,r(.64,1.13)*w,w,c,6)
         if(abs(X)<43&&abs(z-212)<94){
           for(let j=0;j<9;j++){
             let b=r(0,tau),d=r(.49,.88)*w
             fronds(tight,tx+d*sin(b),ty+w*r(-.56,.55),tz+d*cos(b),.43*w,.53*w,.42*w,c,5)
           }
         }
       }
     }
   }
   for(let j=0;j<1000;j++){
     let x=s*r(13.9,55),z=r(76,321)
     if(abs(z-201)>7)rock(flora,pick([0x708a3e,0x4f6223,0xbdac45]),x,-.194,z,.074,r(.094,.163),.081,'leaf')
   }
 }
 sprayMesh(p,trees);sprayMesh(flora,tight)
 // Lily pads along tank margins, brass fountainheads and fluted stone nozzles.
 for(let j=0;j<73;j++){
   let x=sign()*r(5,10.37),z=r(191.13,211),w=r(.1,.32)
   cyl(p,pick([0x486739,0x376436,0x638444]),x,W+r(.011,.021),z,w,.017,w*r(.71,.97),'leaf')
   if(rand()<.255)for(let i=0;i<6;i++){
     let a=tau*i/6
     add(p,'e',pick([0xff9dca,0xffe5dc,0xf87794]),x+.068*sin(a),.157,z+.068*cos(a),.037,.088,.031,'base',[.61*cos(a),0,-.61*sin(a)])
   }
 }
 for(let z=66;z<341;z+=5.35){
   if(abs(z-201)<12)continue
   cyl(p,0x8d652f,0,.139,z,.024,.222,.024,iron)
   cyl(p,gilt,0,.237,z,.072,.036,.072,iron)
   oval(p,0x985424,0,.265,z,.041,.041,.041,iron)
 }
 // Visitor clusters, with clear tracks left for the moving figures and camera.
 const crowds=group(local(p,0,0,180,661),0,0,-180)
 for(let s of sides){
   for(let i=0;i<86;i++){
     let x=s*r(5.8,45),z=r(30.6,46.76)
     if(z>=42&&x>38)continue
     guest(crowds,x,B+.01,z,r(-2.8,2.8),r(.83,1.072))
   }
   for(let i=0;i<91;i++){
     let x=s*r(9.24,12.63),z=r(64,340)
     if(abs(z-201)<15||s<0&&abs(z-222)<2||abs(z-253)<14)continue
     guest(crowds,x,.055,z,pick([r(-.77,.77),PI+r(-.71,.71)]),r(.811,1.04))
   }
   for(let j=0;j<76;j++){
     let x=s*r(13.76,136),z=201+r(-4.455,4.455)
     guest(crowds,x,.03,z)
   }
   for(let j=0;j<9;j++){
     let t=floor(r(1,36))
     guest(crowds,s*r(.61,4.13),(38-t)*B/38,47.86+t*.283,PI)
   }
   for(let j=0;j<37;j++)guest(crowds,s*r(10,68),.03,r(386,440))
 }
}
// Small close-range performances, all contact positions are in metres.
function link(p,c,r0,r1,type='base'){
 let obj=mesh(p,new T.CylinderGeometry(r1,r0,1,12),c,type)
 return (a,b)=>{
   let A=V(...a),B=V(...b)
   obj.position.copy(A).lerp(B,.5)
   obj.scale.y=max(.0001,B.distanceTo(A))
   obj.quaternion.setFromUnitVectors(Y,B.sub(A).normalize())
 }
}
// Make many small fluted rays, curved down at the margins, tight and upright in the centre.
function florets(m,x,y,z,S,c,n=43){
 for(let j=0;j<n;j++){
   let t=(j+.25)/n,a=j*2.39996,d=.11+.77*sqrt(t),q=r(.87,1.16),h=r(.76,.94)
   let base=tint(c,r(.43,.67)),top=tint(c,r(1.004,1.63))
   m.surface(4,3,(u,v)=>{
     let w=(u-.5)*(.062+.387*v),R=d*(.41+.79*v-.11*v*v),b=R*q
     return [[x+S*(b*cos(a)-w*sin(a)),y+S*((h-.886*t)*v+.083*sin(PI*v)-.102*t+.094*v*cos(11*u)),z+S*(b*sin(a)+w*cos(a))],v<.4?base:top]
   })
 }
}
function turban(g,c){
 for(let j=0;j<4;j++)egg(g,tint(c,.808+.064*j),.002*sin(j),.083+.017*j,-.014,.102-j*.004,.041,.118-j*.004,cloth,[0,.12,j%2?.148:-.112])
 for(let k of sides)ellipse(g,c,k*.061,.009,-.1,.027,.119,.034,[.177,0,.234*k])
}
function walker(p){
 let g=local(p,0,0,20,460),visitor=figure(g,0,B,12.1,{skin:0xad6d42,shirt:0xc12934,pants:0x163d54,hairStyle:'bun',yaw:PI})
 let bag=group(visitor.root,0,1.162,-.143)
 egg(bag,0xc79c42,0,0,0,.159,.198,.074,cloth)
 box(bag,0x734323,0,0,-.076,.114,.092,.024,'wood')
 for(let a of sides)rod(bag,sandal,[.118*a,.207,.063],[.11*a,-.069,-.054],.017)
 animate(g,t=>{
   let ph=mod(t-51.35,24),v=PI*ph/12,dx=1.54*cos(v),z=9-6.32*sin(v)
   visitor.root.position.set(dx,B+.015,z)
   visitor.root.rotation.y=atan2(-1.54*sin(v),-6.32*cos(v))
   visitor.walk(ph*1.145)
 })
 for(let k of sides)for(let j=0;j<4;j++){
   let mover=group(g),x=k*(9.02+.81*j),dir=j%2?1:-1
   for(let i=0;i<9;i++)person(mover,x,.055,50+i*12+r(0,4),r(.88,1.062),pick(kurtas),pick(skins),dir>0?0:PI,{walk:1.012})
   animate(mover,t=>{
     let d=t*PI/29+j*1.63
     mover.position.z=dir*9.5*sin(d)
   })
 }
}
function marigold(p,x,y,z,r0,c,detail=1){
 oval(p,tint(c,.83),x,y,z,r0*.85,r0*.72,r0*.84,cloth)
 for(let i=0;i<detail*9;i++){
   let a=i*2.39996,b=(i+.5)/(detail*9),s=sqrt(max(0,1-(b*2-1)**2)),d=(.3+.077*sin(a*11))*r0
   ellipse(p,tint(c,.63+.44*b+.17*sin(a*3)),x+sin(a)*r0*.72*s,y+(b-.5)*r0*1.33,z+cos(a)*r0*.72*s,d,d*1.28,d,[a,.42,a])
 }
}
function mala(p,A,B,sag,n,size=.027,thick=1){
 for(let i=0;i<=n;i++){
   let t=i/n,c=i%11===0?0x9d2120:i%11<4?0xffbb07:i%11===5?0xffe7a1:0xf67004
   marigold(p,mix(A[0],B[0],t),mix(A[1],B[1],t)-sag*sin(PI*t),mix(A[2],B[2],t),size,c,thick)
 }
}
function gardener(p){
 let g=local(p,-5.424,.085,221.808,108),body=group(g),skin=0x925436,shirt=0x347670,pants=0x6c5339
 body.rotation.y=.838
 let man=figure(body,0,-.483,0,{shirt,pants,skin,hair:0x221919,beard:true,hairStyle:'crop',grip:.38,build:1.085})
 let head=man.head
 turban(head,0xf77c19)
 man.leg(-1,[-.17,.572,.19],[-.154,.482,-.194],.68)
 man.leg(1,[.188,.997,.397],[.19,.68,.299],.07)
 for(let k of sides){
   let d=[k*.096,.529,.154]
   grid(body,12,17,(u,v)=>{
     let w=.084+.029*v+.005*sin(v*18),x=k*(.097+.034*sin(3.23*v))+w*(u-.5)
     let z=.152-.064*exp(-v*10)+.011*sin(u*14+v*3)+.004*sin(31*v)
     return [x,1.01-v*.478,z,u<.088||u>.912||v>.89&&v<.956?0xba6e35:u<.17?0xf4cb69:0xf6d892]
   },0xefd49d,cloth)
   for(let j=-2;j<=2;j++)rod(body,0xecd29b,[d[0]+j*.011,.531,d[2]],[d[0]+j*.014,.448,d[2]],.004)
 }
 // A split bamboo basket of spent blooms with a fresh string lying over its lip.
 let basket=group(g,.197,.175,.713)
 for(let j=0;j<=14;j++){
   let q=.139+.069*j/14
   add(basket,'t',j%2?0xbd8039:0xd7a457,0,.011*j,0,q,q,q,'wood',[PI/2,0,0])
 }
 for(let i=0;i<23;i++){
   let a=tau*i/23
   rod(basket,sandal,[.137*sin(a),0,.137*cos(a)],[.215*sin(a),.18,.215*cos(a)],.005)
 }
 let flowers=stonework()
 for(let i=0;i<73;i++){
   let a=i*2.4,r0=r(.026,.153)
   let x=.197+r0*cos(a),y=.36+.034*sin(i*1.8)-r0*.235,z=.713+r0*sin(a),c=pick(bloom)
   oval(g,tint(c,.76),x,y-.017,z,.041,.029,.041)
   florets(flowers,x,y,z,.047,c,35)
 }
 for(let j=0;j<=17;j++){
   let t=j/17,c=j%8===0?0xb82408:j%8===4?milk:j%8<4?0xffaa00:0xe85004
   let x=.219+.201*t,y=.448+.076*t-.237*sin(t*PI),z=.773-.477*t
   let start=[x,y,z]
   oval(g,c,...start,.033,.028,.035)
   florets(flowers,...start,.046,c,45)
 }
 mesh(g,flowers.finish(),0xf77104,cloth)
 rod(g,0x80511a,[.421,.524,.296],[.401,.564,.365],.005)
 // The picked flower and finger tips meet over the coping.
 spot(g,.197,.197,.713,.331,.237,.738)
 spot(g,-.081,.013,.023,.671,.57,.771)
 let snip=group(body,.119,.615,.589)
 let picked=stonework()
 florets(picked,0,0,0,.052,0xdf5e07,58)
 mesh(snip,picked.finish(),0xe77912,cloth)
 oval(snip,0xdc6414,0,-.009,0,.04,.021,.04)
 let stem=link(body,0x517425,.0064,.0046)
 let pcs=[]
 for(let i=0;i<21;i++){
   let piece=group(g),c=pick(bloom)
   let hue=tint(c,1.24),stem=tint(c,.568),vein=tint(c,.741)
   grid(piece,10,9,(u,v)=>{
     let k=u*2-1,rr=.0147*(.107+.89*pow(v,.631)),x=k*rr
     let z=.048*(v-.5)-(.00184*(cos(PI*6*u)+.225*sin(PI*13*u))+.00221*k*k)*v*v
     let y=.007*k*k*v+.00239*sin(PI*4*u)*v+.0043*sin(v*PI)+.00146*sin(v*7+i)
     return [x,y,z,v<.128?stem:u===.5?vein:v>.707?hue:c]
   },c,cloth)
   pcs.push([piece,r(.58,1.07),r(-.19,.28),r(.024,.41),r(.03,.33),r(.051,.193)])
 }
 // Self-shadow at the wrists, seasonal trimmings and discarded foliage.
 for(let i=0;i<22;i++){
   let z=r(.3,.83)
   ellipse(g,pick([0x3f7728,...bloom]),r(.03,.42),.197,z,.016,.004,.028,[0,r(0,tau),0])
 }
 animate(g,t=>{
   let q=mod(t+3,8),pinch=ss(.11,.54,q)-ss(1.21,1.87,q),rise=ss(.56,.84,q)-ss(1.18,1.71,q),back=ss(1.35,2.67,q)-ss(5.88,7.8,q)
   head.rotation.set(.359+.153*pinch+.042*sin(t*1.46),-.037+.269*back,.02*cos(t*.83))
   let hand=[.16+.004*pinch,1.159-.044*pinch+.13*rise,.48+.054*pinch+.061*rise-.137*back]
   let grip=.284+.677*(ss(.063,.46,q)-ss(.742,1.132,q))
   man.arm(1,[.309,1.168,.242],hand,1.51+.34*rise,grip)
   man.arm(-1,[-.232,1.087,.243],[-.012,1.039-.072*back,.452-.101*back],-1.23,.652-.155*back)
   let A=[.03,.549-.072*back,.503-.18*back],P=[.127,.627+.117*rise,.609+.068*rise]
   stem(A,[.116,.598+.022*pinch-.111*back,.591-.18*back]);snip.position.set(...P)
   snip.scale.setScalar(1-ss(.77,1,q)+ss(5.997,6.41,q))
   if(q>5.9)snip.position.z-=.18*back
   for(let i=0;i<pcs.length;i++){
     let [a,fall,jitter,drift,delay,wob]=pcs[i],life=q-.74-delay, n=cl(life/fall),after=max(0,life-fall)
     a.visible=life>0&&after<5.66
     a.position.set(.589+(.408+jitter)*n+drift*after*.31+wob*sin(n*6.35)*n,.71-.73*pow(n,1.5)+.002*sin(i+after*5),.352+(.04+drift-.2)*n-.199*after+.069*sin(i+3*n+after))
     a.rotation.set((1-n)*3.8+i*.01,i*2.48+life*.61,(1-n)*cos(life*7+i)*4)
     a.scale.setScalar(1-ss(4.27,5.68,after))
   }
 })
 // Second gardener working the opposite border.
 let h=group(g,12.27,-.028,3.02)
 guest(h,0,0,0,1.62,.955,false,shirt)
 cyl(h,0x397570,.31,.169,.22,.162,.309,.162,iron)
 rod(h,0x816343,[.072,.97,.31],[.679,.03,.45],.019)
 for(let j=-3;j<=3;j++)rod(h,steel,[.633,.151,.437],[.767,.044,.44+j*.034],.008)
}

const alley=32,bazaar=553,
 st=(x,y,z)=>pos(x+alley,y,z+bazaar),
 teapos=(x,y,z)=>st(4.36-z,y,x),
 wash=[0xba7051,0xc99262,0xefd39c,0xe1b977,0xe7b08d,0x8db6af,0xa4654a,0xe5c69e,0xb88c7e],
 enamel=[0x17526b,0x206d67,0x304753,0x873634,0x658673,0x6f3138],
 spice=[0x9c2913,0xe59b0e,0xd65d19,0x793326,0xb38a41,0xcd3521,0x74814c,0xddb48b]
function wire(p,c,a,b,sag,w=.012,n=13){
 let points=[]
 for(let j=0;j<=n;j++){
   let u=j/n
   points.push([mix(a[0],b[0],u),mix(a[1],b[1],u)-sag*u*(1-u)*4,mix(a[2],b[2],u)])
 }
 path(p,c,points,w)
}
function tyre(p,x,y,z,radius,spokes=9){
 let c=0x1d1919
 add(p,'t',c,x,y,z,radius,radius,radius,'base',[0,PI/2,0])
 add(p,'t',c,x,y,z,radius*.92,radius*.92,radius*.92,'base',[0,PI/2,0])
 cyl(p,steel,x,y,z,radius*.183,.13,radius*.183,iron,[0,0,PI*.5])
 for(let j=0;j<spokes;j++){
   let a=tau*j/spokes
   rod(p,0xb3a892,[x,y,z],[x,y+radius*cos(a),z+radius*sin(a)],.0029,iron)
 }
}
function auto(p,x,z,paint=0x087648){
 let g=group(p,x,.023,z),shade=0x242628,ochre=0xf4a905
 spot(g,0,-.013,0,1.23,1.613,.776)
 let base=0x173f2c
 box(g,base,0,.339,-.03,1.215,.089,2.05,iron)
 box(g,paint,0,.536,-.269,1.277,.326,1.594,iron)
 box(g,paint,0,.932,-.991,1.26,.971,.161,iron)
 box(g,shade,0,1.373,-1.069,1.275,.491,.092)
 box(g,0x241c18,0,.769,-.644,1.06,.144,.524)
 box(g,0x271913,0,1.004,-.873,1.053,.526,.121)
 for(let s of sides){
   tyre(g,s*.571,.258,-.639,.236)
   cyl(g,shade,s*.59,.263,-.639,.237,.144,.237,'base',[0,0,PI/2])
   cyl(g,0xc5af82,s*.671,.267,-.639,.128,.022,.128,iron,[0,0,PI/2])
   for(let j of [0,1,2])rod(g,steel,[s*.62,.711+j*.071,-.851],[s*.62,.711+j*.071,-.11],.015,iron)
   for(let k of [-.91,-.05,.781])rod(g,shade,[s*.564,.591,k],[s*.546,1.653,k-.088],.032)
   box(g,ochre,s*.584,.827,.528,.089,.419,.592,iron)
   box(g,paint,s*.566,.537,.622,.127,.198,.543,iron)
   rod(g,steel,[s*.551,1.114,.683],[s*.765,1.29,.57],.016,iron)
   oval(g,0x24201f,s*.77,1.326,.619,.095,.127,.042)
   oval(g,0xb63020,s*.49,.601,-1.09,.081,.102,.053,lit)
   oval(g,ochre,s*.49,.711,.94,.081,.051,.063,lit)
 }
 tyre(g,0,.253,.899,.233)
 cyl(g,0x242426,0,.261,.897,.232,.124,.232,'base',[0,0,PI/2])
 for(let s of sides)cyl(g,0xab9272,.073*s,.261,.897,.117,.022,.117,iron,[0,0,PI/2])
 egg(g,ochre,0,.442,.988,.189,.139,.33,iron)
 egg(g,paint,0,.698,.828,.663,.359,.254,iron)
 box(g,ochre,0,.925,.87,1.17,.223,.156,iron)
 box(g,0x506d6c,0,1.307,.837,1.132,.635,.064,'glass',[-.281,0,0])
 for(let j of sides)rod(g,ochre,[j*.566,.957,.929],[j*.534,1.659,.713],.047,iron)
 for(let y of [1.051,1.577])rod(g,shade,[-.551,y,1.232-.295*y],[.551,y,1.232-.295*y],.027)
 rod(g,shade,[.419,1.067,.947],[-.195,1.302,.867],.011)
 box(g,ochre,0,1.66,-.102,1.378,.173,1.94,cloth)
 egg(g,ochre,0,1.717,-.131,.66,.121,.982,cloth)
 box(g,shade,0,1.589,-.083,1.403,.038,1.96)
 cyl(g,shade,0,.758,1.069,.155,.102,.155,iron,[PI/2,0,0])
 cyl(g,0xf8e49c,0,.758,1.123,.116,.035,.116,lit,[PI/2,0,0])
 box(g,0xf9ba2f,0,.935,.966,.413,.102,.038)
 for(let a of sides){
   rod(g,shade,[0,.853,.711],[a*.224,1.028,.591],.025)
   rod(g,0xd69734,[a*.239,.995,.927],[a*.573,.982,.878],.021,iron)
   rod(g,steel,[a*.216,.498,1.034],[a*.57,.493,.867],.022,iron)
   rod(g,shade,[a*.597,.571,.743],[a*.585,.666,.971],.031,iron)
 }
 let rider=figure(g,0,-.132,.153,{shirt:0xf2dcac,pants:0x513326,beard:true,hairStyle:'part',grip:.59,skin:0xa86842})
 for(let a of sides){
   rider.arm(a,[a*.224,1.082,.218],[a*.218,1.159,.405],a*.75)
   rider.leg(a,[a*.173,.895,.348],[a*.19,.563,.441])
 }
 for(let j=-4;j<=4;j++){
   let u=j/4
   oval(g,j%3?0xed9c0d:0xd54615,u*.36,1.551-.077*cos(u*PI*.5),.772,.032,.024,.031)
 }
 return g
}
function handcart(p,x,z){
 spot(p,x,.006,z,.927,1.518,.668)
 let g=group(p,x,0,z)
 for(let k of sides){
   tyre(g,k*.594,.444,0,.413,20)
   rod(g,sandal,[k*.343,.732,-.916],[k*.381,.963,1.61],.041,'wood')
   box(g,0x8f592e,k*.55,.995,0,.058,.223,1.81,'wood')
   box(g,0x895130,0,.997,k*.888,1.12,.22,.059,'wood')
 }
 for(let j=0;j<9;j++)box(g,tint(0xa36f39,r(.68,1.21)),0,.873,(j-4)*.191,1.126,.085,.182,'wood')
 rod(g,steel,[-.63,.451,0],[.63,.451,0],.048)
 for(let i=0;i<180;i++){
   let x=r(-.473,.473),z=r(-.779,.779),c=z<-.28?0xd34227:z<.31?0xd99c20:0x87ab31
   oval(g,tint(c,r(.78,1.28)),x,r(1.058,1.21),z,.071,.069,.073)
 }
 let trader=figure(g,0,0,1.907,{shirt:0xf3d089,pants:0x453627,skin:0x74432d,yaw:PI,beard:true})
 for(let k of sides)trader.arm(k,[k*.274,1.11,.1],[k*.328,.989,.324])
 turban(trader.head,0xba321d)
}
function zebu(p,x,z,a){
 spot(p,x,.006,z,.772,1.204,.711,a)
 let g=group(p,x,.03,z),c=0xd4bc90
 g.rotation.y=a
 egg(g,c,0,.893,-.12,.353,.441,.759)
 egg(g,c,0,1.2,.349,.278,.29,.349)
 ellipse(g,c,0,1.172,.555,.242,.294,.432,[-.24,0,0])
 ellipse(g,tint(c,.83),0,.979,.565,.106,.339,.254,[-.28,0,0])
 for(let k of sides)for(let l of sides){
   let X=k*.218,Z=l*.483-.108
   rod(g,c,[X,.844,Z],[X,.366,Z-l*.113],.092)
   rod(g,c,[X,.384,Z-l*.113],[X,.097,Z+.033*k],.057)
   oval(g,0x423325,X,.08,Z+.042*k,.073,.071,.108)
 }
 let head=group(g,0,1.324,.789)
 egg(head,c,0,-.065,.108,.181,.241,.231)
 ellipse(head,c,0,-.212,.246,.159,.153,.223,[.471,0,0])
 egg(head,0x58443a,0,-.294,.411,.151,.094,.081)
 cyl(g,jasper,0,1.219,.581,.289,.068,.286,cloth,[1.22,0,0])
 oval(g,gilt,0,.807,.715,.059,.067,.055,iron)
 for(let k of sides){
   ellipse(head,tint(c,.832),k*.247,-.063,.051,.139,.052,.061,[.1,k*.55,-k*.32])
   oval(head,0x211a15,k*.144,-.077,.208,.027,.038,.032)
   rod(head,0x514936,[k*.092,.093,.083],[k*.196,.241,.021],.038)
   cone(head,0x413534,k*.201,.277,.028,.032,.13,.031)
   oval(head,0x1f1918,k*.058,-.287,.473,.024,.022,.026)
 }
 let tail=group(g,0,1.153,-.79)
 rod(tail,c,[0,0,0],[0,-.633,-.075],.031)
 oval(tail,0x382923,0,-.684,-.082,.049,.125,.04)
 animate(g,t=>{head.rotation.set(.21+.31*sin(t*.895),.22*sin(.658*t),.08*cos(.8*t));tail.rotation.z=.387*sin(t*3)})
}
function sacks(p,x,z,n){
 for(let i=0;i<n;i++){
   let X=x+(i%4-.47)*.431,Z=z+floor(i/4)*.43,h=r(.33,.49),c=spice[i%8]
   cyl(p,0xcaa26c,X,h*.48,Z,.18,h,.18,cloth)
   oval(p,c,X,h+.007,Z,.182,.093,.182)
   add(p,'t',0xe4caa0,X,h,Z,.193,.193,.193,cloth,[PI/2,0,0])
   for(let j=0;j<29;j++){
     let a=j*2.4,R=r(0,.161)
     rock(p,tint(c,r(.65,1.51)),X+R*cos(a),h+.102-R*.37,Z+R*sin(a),.009,.007,.011)
   }
 }
}
// Customary deep verandahs, mismatched limewashed upper floors and trading cells.
function marketHouse(q,idx,id,tea,flower){
 const c=pick(wash),paint=pick(enamel),pale=tint(c,1.33),stories=1+floor(r(0,2.3)),h=3.41+stories*2.975
 box(q,pale,0,.022,-3.53,6.23,.217,8.14,'marble')
 box(q,sandal,0,3.337,-3.61,6.23,.23,8.17,'wood')
 box(q,c,0,1.67,-7.476,6.23,3.34,.16,'brick')
 for(let a of sides){
   box(q,c,a*3.008,1.697,-3.62,.22,3.4,7.66)
   box(q,pale,a*2.706,1.74,.091,.353,3.26,.271)
   box(q,tint(c,.64),a*2.705,.451,.104,.4,.723,.306)
   for(let y of [.089,.809,2.817,3.121])box(q,pale,a*2.705,y,.134,.45,.107,.359)
 }
 box(q,c,0,h*.5+1.5,-4.051,6.202,h-3.06,7.038)
 for(let i=0;i<stories;i++){
   let y=3.37+i*2.975,bal=(i===0||rand()<.43),depth=bal?.887:.23
   box(q,pale,0,y+.01,-.287,6.273,.199,depth*2.46)
   box(q,tint(paint,1.2),0,y+.178,-.533+depth*1.46,6.267,.095,.195)
   for(let k of [-1,0,1]){
     let x=k*1.946
     box(q,paint,x,y+1.264,-.424,1.456,2.312,.192,'wood')
     box(q,0x211f1c,x,y+1.274,-.309,1.211,2.101,.127)
     for(let a of sides){
       box(q,pale,x+a*.774,y+1.292,-.3,.112,2.396,.311)
       box(q,paint,x+a*.46,y+1.268,-.101,.342,2.093,.118,'wood',[0,a*.477,0])
       for(let j=0;j<10;j++)box(q,tint(paint,.57),x+a*.465,y+.411+j*.189,-.026,.302,.025,.077,'wood',[0,a*.477,0])
     }
     for(let j=0;j<5;j++)box(q,sandal,x-.416+.208*j,y+1.159,-.142,.022,1.966,.035)
     box(q,pale,x,y+2.408,-.129,1.73,.139,.689)
     box(q,paint,x,y+2.546,-.165,1.757,.087,.638)
     if(bal){
       box(q,0x513323,x,y-.171,.189,.14,.364,1.043,'wood',[.24,0,0])
       box(q,0x854533,x,y+.994,.84,2.08,.081,.089,iron)
       for(let j=-5;j<=5;j++){
         let xx=x+j*.18
         box(q,paint,xx,y+.603,.842,.041,.779,.046,iron)
         if(j%2)box(q,0xceac6c,xx,y+.617,.848,.095,.095,.055,iron,[0,0,PI*.25])
       }
       if((k+idx+i)%3===0){
         let clr=pick(dupatta)
         box(q,clr,x,y+.507,.917,.993,1.043,.047,cloth)
         box(q,0xf3bc53,x,y+.087,.951,.992,.07,.011,cloth)
       }else if(rand()<.338)person(q,x,y+.128,.369,r(.86,.99),pick(kurtas),pick(skins),0,{pose:'wave'})
     }
   }
   box(q,pearl,0,y+2.821,-.121,6.282,.177,1.168)
 }
 box(q,c,0,h-.07,-3.588,6.31,.143,7.792)
 box(q,tint(c,.87),0,h+.266,-.12,6.214,.587,.235)
 box(q,pale,0,h+.595,-.124,6.299,.103,.314)
 cyl(q,0x333434,1.567,h+.791,-3.1,.724,1.554,.724)
 for(let y of [.296,.669,1.13,1.518])cyl(q,0x263039,1.567,h+y,-3.1,.765,.079,.765)
 rod(q,0x617274,[2.91,0,.428],[2.91,h+.64,.428],.051,iron)
 rod(q,0x434f4e,[2.91,h+.65,.428],[2.91,h+.65,-3.11],.059,iron)
 for(let j=0;j<3;j++){
   let x=2.217+j*.21
   box(q,0x6d6556,x,2.007,.338,.19,.371,.084,iron)
   rod(q,0x383331,[x,2.174,.373],[x+.03,3.64,.321],.017)
 }
 if(!tea){
   let aw=pick([0x8e222a,0xe9a61e,0x0a887b,0xad3921,0x205174,0x865432])
   for(let j=0;j<22;j++){
     let x=(j-10.5)*.276,t=j%5===0?0xefd9a5:aw
     box(q,t,x,2.891,1.004,.277,.047,2.412,cloth,[.29,0,0])
     box(q,t,x,2.426,2.153,.278,.212,.04,cloth)
     oval(q,t,x,2.307,2.153,.138,.091,.025,cloth)
   }
   for(let s of sides)rod(q,sandal,[s*2.79,1.79,.04],[s*2.79,2.521,2.113],.029,'wood')
   if(!flower){
     // Stacked saris, fanned cloth, spice jars. Keep the signboards free of lettering.
     box(q,0x4a281d,0,.56,-.412,4.81,.886,1.16,'wood')
     for(let j=0;j<6;j++){
       let x=(j-2.5)*.763
       for(let k=0;k<5;k++)box(q,pick(dupatta),x,1.078+k*.104,-.256,.724,.101,.63,cloth,[0,r(-.088,.088),0])
       if(j===1||j===4)continue
       let col=pick(dupatta)
       box(q,col,x,1.72,-1.243,.7,2.64,.059,cloth)
       for(let h0 of [.58,.69,2.626])box(q,gilt,x,h0,-1.204,.693,.065,.025)
       for(let k=0;k<9;k++)box(q,gilt,x+(k%2-.5)*.27,.839+k*.197,-1.196,.074,.074,.031,'base',[0,0,PI*.25])
     }
     guest(q,0,.134,-.994,.06)
     if(idx%2===0&&abs(idx)<5)sacks(q,-1.442,.604,8)
     for(let k of sides){
       let x=k*2.24
       box(q,0x5d3721,x,.23,.941,.7,.401,.708,'wood')
       for(let j=0;j<5;j++)box(q,0xb17c43,x,.109+j*.075,1.301,.749,.055,.066,'wood')
       for(let j=0;j<24;j++)oval(q,pick(k>0?[0xe88a08,0xf8b20e]:[0xd64a1f,0xd0ba31]),x+r(-.279,.279),r(.461,.603),r(.714,1.239),.075,.068,.076)
     }
   }
 }
 return h
}
function monkeys(p,x,y,z){
 for(let j=0;j<3;j++){
   let k=j===0?.68:1,g=group(p,x+1.34*j,y,z),c=0x906448
   g.scale.setScalar(k);g.rotation.y=1.03*j-.95
   ellipse(g,c,0,.272,0,.149,.214,.148,[.29,0,0])
   oval(g,0xd4ab78,0,.287,.092,.098,.156,.099)
   oval(g,c,0,.539,.082,.115,.126,.11)
   oval(g,0xd48c67,0,.509,.172,.079,.072,.055)
   for(let a of sides){
     oval(g,0x291a16,.037*a,.557,.192,.013,.011,.011)
     oval(g,0xb57f5f,.111*a,.54,.079,.034,.04,.033)
     oval(g,c,a*.107,.119,.09,.085,.109,.14)
     rod(g,0x7b5139,[a*.108,.392,.051],[.17*a,.118,.215],.043)
   }
   path(g,c,[[0,.139,-.073],[.103,.04,-.171],[.121,-.198,-.196],[.089,-.312,-.187],[-.072,-.335,-.163]],.019)
 }
}
function merchant(p){
 let merchant=figure(p,-.036,.135,-.352,{shirt:0x8a2138,skin:0x84492e,pants:0xe76720,hairStyle:'bun',grip:.52})
 let booth=0x8c4a29
 box(p,booth,0,.518,.277,4.71,.762,.836,'wood')
 box(p,0x1b6562,0,.885,.273,4.797,.069,.967)
 box(p,0xefab34,0,.722,.705,4.752,.169,.054)
 box(p,0x601626,0,.624,.731,4.752,.028,.051)
 for(let j of [-2,-1,0,1,2]){
   if(j===0)continue
   mala(p,[j-.45,2.485,.34],[j+.455,2.485,.34],.632,31,.049)
   cyl(p,sandal,j,.978,.203,.384,.173,.384,'wood')
   for(let i=0;i<41;i++){
     let a=2.4*i,r0=r(.01,.325)
     oval(p,pick(j%2?[milk,0xf0bb22,0xffc926]:bloom),j+r0*cos(a),1.192-r0*.31,.203+r0*sin(a),.055,.049,.064)
   }
 }
 mala(p,[-.212,1.329,.106],[.139,1.052,.148],.135,17)
 let last=group(p)
 marigold(last,0,0,0,.041,0xff9208,2)
 animate(p,t=>{
   let f=.5+.5*cos(t*2.7)
   merchant.head.rotation.x=.31+.15*f
   merchant.arm(-1,[-.325,1.165,.031],[-.177,1.177,.408],-.88)
   merchant.arm(1,[.353,1.133,.175],[.17+.23*f,1.133-.168*f,.425],1.1,.311+.423*f)
   last.position.set(.127+.243*f,1.237-.182*f,.13)
 })
}
function chai(p){
 // A shop open to the street, a preparation bench and a place to sit just inside.
 teaDetails(p)
 let top=0x684127,green=0x21665c,steel=0xb2a596
 box(p,green,0,1.756,-4.047,6.127,3.34,.121)
 box(p,0xb09a6f,0,.133,-2.156,5.993,.017,4.14,'tile')
 for(let a of sides){
   box(p,0xb38c4f,a*2.888,1.642,-1.862,.157,3.162,4.032,'brick')
   box(p,green,a*2.771,.824,-1.858,.072,1.288,4.134,'tile')
   box(p,top,a*2.748,1.433,-1.845,.121,.091,4.083,'wood')
   box(p,0x744023,a*2.439,.569,-2.459,.541,.074,2.27,'wood')
   for(let v of [-3.41,-1.539])box(p,sandal,a*2.437,.36,v,.426,.471,.096,'wood')
 }
 for(let i=0;i<5;i++){
   let y=.758+i*.501
   box(p,sandal,0,y,-3.674,5.22,.063,.558,'wood')
   for(let j=-9;j<=9;j++){
     let x=j*.266,h=r(.218,.381),c=pick([0xfdb32e,0x7f321b,0xad4229,0xe1d1a7,0x495649,0x1c553e])
     cyl(p,c,x,y+.031+h*.5,-3.615,.097,h,.097,iron)
     cyl(p,0xeee0c3,x,y+h+.03,-3.615,.101,.036,.101,iron)
     cyl(p,pick([milk,0xeca52a,0xc53627]),x,y+.032+h*.477,-3.615,.101,h*.34,.101)
   }
 }
 for(let s of [-2.416,-1.33,1.13,2.239]){
   rod(p,sandal,[s,.13,-.805],[s,.948,-.805],.071,'wood')
   rod(p,sandal,[s,.13,-.134],[s,.948,-.134],.071,'wood')
 }
 box(p,0x865033,-.296,.587,-.132,4.35,.743,.099,'wood')
 box(p,top,-.296,.957,-.414,4.49,.125,1.057,'wood')
 box(p,green,-.296,1.03,-.415,4.53,.036,1.082,'tile')
 for(let j=-7;j<=6;j++)box(p,0xc88e45,-.211+j*.299,.62,-.063,.032,.642,.051,'wood')
 // Dented tin urn, concentric rim, enamel jars and kulhads on their drying board.
 let pot=stonework(),x=-.019,z=-.602
 pot.surface(56,13,(u,v)=>{
   let a=u*tau,dent=.025*exp(-((v-.64)**2+.4*(a-4.45)**2)*43),R=.189+.022*sin(PI*v)-dent
   return [[x+sin(a)*R,1.102+v*.213,z+cos(a)*R],v<.24?0x4a3c30:steel]
 })
 mesh(p,pot.finish(),steel,iron)
 cyl(p,0x2b2d2a,x,1.066,z,.23,.058,.23,iron)
 for(let y of [1.096,1.315])add(p,'t',steel,x,y,z,.198,.198,.198,iron,[PI/2,0,0])
 cyl(p,0xac652b,x,1.297,z,.182,.016,.182)
 for(let j of sides)box(p,0x383329,x+.239*j,1.264,z,.144,.033,.056,iron)
 for(let j=0;j<51;j++){
   let a=tau*j/51
   oval(p,0xffdf9c,x+.162*sin(a),1.307,z+.162*cos(a),.013,.008,.012)
 }
 for(let i=0;i<21;i++){
   let x=-1.289+(i%7)*.129,z=-.592+floor(i/7)*.129
   spot(p,x,1.052,z,.079,.077,.627)
   cyl(p,0xb56034,x,1.102,z,.05,.102,.05)
   cyl(p,0x703226,x,1.156,z,.043,.005,.043)
   add(p,'t',0xe8834b,x,1.159,z,.049,.049,.049,'base',[PI/2,0,0])
 }
 for(let i=0;i<4;i++){
   let x=1.12+.216*i,z=-.541
   cyl(p,i%2?0x9e3523:0xe1b052,x,1.227,z,.102,.356,.102)
   cyl(p,steel,x,1.403,z,.11,.044,.11,iron)
   cyl(p,0xf2dba9,x,1.233,z,.103,.104,.103)
 }
 // Brass kettle suspended by its hinged bail. A continuous arc into the vessel.
 let owner=figure(p,.411,.147,-1.243,{skin:0xa66139,shirt:0xe2b747,pants:0x5e3722,beard:true,hairStyle:'part',grip:.67})
 let kettle=group(p)
 egg(kettle,0xaa6c23,0,0,0,.149,.126,.145,iron)
 cyl(kettle,0x645140,0,-.083,0,.126,.052,.126,iron)
 cyl(kettle,gilt,0,.095,0,.094,.034,.094,iron)
 oval(kettle,0x291e1a,0,.128,0,.031,.022,.034)
 let kettleHandle=[]
 for(let j=0;j<=17;j++)kettleHandle.push([.142*cos(j*PI/17),.047+.163*sin(j*PI/17),0])
 path(kettle,0x423129,kettleHandle,.011,iron)
 rod(kettle,0xd59142,[-.077,-.028,0],[-.182,.016,.056],.035,iron,'c')
 rod(kettle,0xd59142,[-.182,.016,.056],[-.231,.109,.093],.024,iron,'c')
 let tea=link(p,0xc7742e,.0061,.0093)
 spot(p,x,1.053,z,.344,.344,.794)
 spot(p,.434,.148,-1.249,.486,.453,.714)
 let steam=[]
 for(let j=0;j<10;j++){
   let a=group(p)
   oval(a,0xbfb7a9,0,0,0,.031,.071,.039,mist);steam.push(a)
 }
 let fan=group(p,.023,2.705,-1.426)
 rod(p,0x403429,[.023,2.721,-1.426],[.023,3.272,-1.426],.022,iron)
 cyl(fan,0xa15535,0,0,0,.126,.119,.126,iron)
 for(let j=0;j<3;j++){
   let a=tau*j/3
   box(fan,0x6d4934,.431*sin(a),0,.431*cos(a),.153,.022,.678,'wood',[.093,a,0])
 }
 for(let x0 of [-1.93,1.92]){
   rod(p,0x282722,[x0,3.328,-.44],[x0,2.503,-.44],.007)
   cone(p,0xb66829,x0,2.551,-.44,.19,.191,.19,iron)
   egg(p,0xffc264,x0,2.416,-.44,.068,.103,.068,lit)
 }
 // A brass pull raises the reed blind, brightens the bench and sends steam out the window.
 let shade=group(p,1.049,3.139,.154),pull=group(p,2.571,0,.304)
 for(let i=0;i<42;i++){
   let y=-i*.032
   box(shade,i%4?0xbc8442:0x945929,0,y,0,3.015,.025,.021,'wood')
 }
 for(let x of [-1.38,0,1.38])rod(shade,0x3d3027,[x,.031,.024],[x,-1.348,.024],.009)
 rod(pull,sandal,[0,3.215,0],[0,1.387,0],.007)
 egg(pull,gilt,0,1.356,0,.033,.061,.033,iron)
 mala(p,[-1.63,3.098,.091],[-.246,3.098,.091],.438,35,.033)
 animate(p,t=>{
   let tm=mod(t-52.783,6),lift=ss(.4,1.83,tm)-ss(3.68,4.92,tm),pour=ss(1.42,2.05,tm)-ss(3.44,4.08,tm),
     openness=operated[5]?ss(0,.73,max(0,t-operatedAt[5])):0
   shade.scale.y=1-.892*openness
   pull.position.y=-.381*openness
   fan.rotation.y=t*4.039
   let bx=.48-.294*lift,by=1.188+.559*lift,bz=-.672-.107*lift
   kettle.position.set(bx,by,bz);kettle.rotation.z=.921*pour
   let start=[bx-.231*cos(.921*pour)-.109*sin(.921*pour),by-.231*sin(.921*pour)+.109*cos(.921*pour),bz+.093]
   let tip=[bx-.207*sin(.921*pour),by+.207*cos(.921*pour),bz]
   let palm=[tip[0]-.388,tip[1]-.156,tip[2]+1.202]
   owner.arm(-1,[-.39,1.171+.459*lift,.191],palm,-.92,.647+.249*lift)
   owner.arm(1,[.283,1.117,.108],[.319,.974,.336],.724)
   owner.head.rotation.set(.229+.094*lift,-.264-.33*pour,.062)
   let end=[-.018,1.301,-.617],len=ss(.27,.59,pour)
   tea(start,start.map((v,j)=>mix(v,end[j],len)))
   for(let i=0;i<steam.length;i++){
     let u=mod(t*.55+i*.279,1),a=t*2.36+i*4.19
     steam[i].position.set(.079*sin(a)+u*u*(.12+.39*openness),1.361+u*.476,-.611+.059*cos(a)+openness*u*.38)
     steam[i].scale.setScalar(sin(u*PI)*(.78+u))
   }
 })
}

function bazaarLife(g){
 // A delivery cycle leans into the drain. The chain guard, bell and carrier all face the lane.
 let cycle=group(g,2.56,.026,-3.798)
 cycle.rotation.z=-.126;cycle.rotation.y=.185
 for(let k of sides){
   tyre(cycle,0,.344,k*.554,.319,21)
   rod(cycle,0x23655a,[0,.334,k*.554],[0,.371,0],.019,iron)
 }
 let metal=0x203938
 for(let [a,b] of [[[0,.352,-.557],[0,.863,-.145]],[[0,.33,0],[0,.887,-.146]],[[0,.831,-.142],[0,.818,.335]],[[0,.356,0],[0,.824,.331]],[[0,.331,.556],[0,1.04,.237]]]){
   rod(cycle,metal,a,b,.022,iron)
 }
 rod(cycle,steel,[-.3,1.034,.312],[.321,1.034,.312],.019,iron)
 for(let a of sides){
   rod(cycle,0x2f2620,[.294*a,1.033,.311],[.294*a,1.013,.199],.026)
   box(cycle,0x222124,.128*a,.342,.14*a,.125,.023,.068)
 }
 oval(cycle,0x543323,0,.896,-.147,.103,.045,.18)
 box(cycle,metal,0,.707,-.533,.326,.038,.532)
 box(cycle,0x884424,0,.814,-.537,.364,.192,.408,'wood')
 add(cycle,'t',steel,.071,.359,0,.103,.103,.103,iron,[0,1.571,0])
 oval(cycle,gilt,.21,1.081,.31,.034,.038,.034,iron)
 spot(g,2.543,.012,-3.812,.427,1.3)
 for(let i of [-1,1]){
   box(g,0x322e28,2.75*i,.008,-4.323,.19,.014,12.964)
   for(let j=0;j<18;j++)box(g,steel,i*2.75,.016,-4.601+j*.073,.207,.022,.026,iron)
 }
 let groupA=[[2.217,-1.733,1.5,0xc5213b],[2.075,-.667,1.28,0xe9a20a],[-2.449,-1.993,-1.7,0x167c91],[-2.683,-2.874,-1.511,0x83243e],[-2.378,2.632,-.111,0x2360aa]]
 for(let [j,[x,z,a,c]] of groupA.entries()){
   person(g,x,.009,z,j===1?.726:.965,c,pick(skins),a,{style:[0,3].includes(j)?'sari':'pants',pose:j%2?'idle':'hip'})
   spot(g,x,.014,z,.51,.399,.55)
 }
 for(let k of sides){
   for(let i=0;i<4;i++){
     let z0=i*2.41-7.1,x=2.934*k
     cyl(g,0x9b4a31,x,.225,z0,.191,.321,.191)
     cyl(g,0xad6243,x,.377,z0,.211,.081,.211)
     for(let j=0;j<9;j++){
       let a=j*2.4
       ellipse(g,pick(crown),x+.128*cos(a),.543,z0+.122*sin(a),.051,.199,.061,[.776*sin(a),0,-.873*cos(a)])
     }
   }
 }
}
function teaDetails(p){
 let brass=0xc8853d
 for(let i=0;i<3;i++){
   let z=-2.61+i*.419,h=[1.891,1.93,1.849][i]
   rod(p,0x513222,[2.704,2.286,z],[2.704,h,z],.016,iron)
   oval(p,i===0?brass:0x94755e,2.696,h-.08,z,.046,.119,.118,iron)
   add(p,'t',brass,2.698,2.33,z,.053,.053,.053,iron,[0,1.571,0])
 }
 for(let k of sides){
   let x=k*2.731
   box(p,0x533526,x,2.402,-2.164,.312,.057,2.462,'wood')
   for(let j=0;j<10;j++){
     let y=2.464+iMix(j),z=-3.158+j*.215
     cyl(p,pick([0xad4b23,0x876c44,0x416154,0xae643c]),k*2.625,y+.056,z,.092,(y-2.373)*2,.092,iron)
     cyl(p,pearl,k*2.625,2*y-2.316,z,.095,.022,.095,iron)
   }
 }
 function iMix(j){return sin(j*3.73)*.038}
 box(p,0xb68852,.709,1.063,-.531,.64,.033,.47,'wood')
 for(let j=0;j<11;j++){
   let x=r(.511,.863),z=r(-.665,-.337),c=pick([0xb98b55,0xdaaa5d,0xc59958])
   ellipse(p,c,x,1.117,z,.035,.037,.063,[0,r(0,PI),.387])
   oval(p,c,x+.037,1.119,z-.009,.046,.028,.029)
 }
 // Spice mortar, spoon and streaks from a recently filled cup.
 cyl(p,0x686251,-.656,1.156,-.186,.123,.218,.123,iron)
 cyl(p,0x433e36,-.656,1.265,-.186,.102,.008,.102)
 rod(p,0x766857,[-.658,1.216,-.18],[-.806,1.467,-.174],.032,iron,'c')
 for(let i=0;i<16;i++)spot(p,r(-.449,-.21),1.055,r(-.469,-.219),.009,.012)
 for(let j=0;j<3;j++){
   let d=-2.69+j*.313
   cyl(p,0xb4522b,2.363,.749,d,.132,.307,.132,iron)
   cyl(p,0xe1b273,2.363,.913,d,.107,.033,.107,iron)
 }
 // A block-printed hand towel hung to dry. Small recurring leaves in the weave.
 grid(p,17,13,(u,v)=>[1.033+.459*u,.411+v*.661,.126+.041*sin(u*9+v)+.013*sin(v*12),v<.127?0xdf8c26:0xa53327],milk,cloth)
 for(let x of [-2.352,2.342]){
   let z=-.691
   rod(p,0x51321e,[x,.145,z],[x,3.18,z],.052,'wood')
   for(let h of [1.452,2.459,2.772])cyl(p,brass,x,h,z,.069,.074,.069,iron)
 }
}
function shopping(p){
 let g=local(p,alley,0,bazaar,375)
 box(g,0x866e5b,0,-.077,0,9.92,.151,164,'asphalt')
 let houses=[]
 for(let a of sides){
   box(g,0xaa8b68,a*3.616,.006,0,1.645,.093,163,'brick')
   for(let i=-11;i<=11;i++){
     let z=i*6.24
     if(abs(i)===7)continue
     let q=group(g,a*4.36,0,z)
     q.rotation.y=-PI*.5*a;q.userData.inMarket=true
     let tea=a===1&&i===0,flower=a===-1&&i===0
     let h=marketHouse(q,i,a,tea,flower)
     houses.push([a,i,h])
     if(tea)chai(q)
     if(flower)merchant(q)
     if(i===2&&a===1)monkeys(q,-1.85,4.32,1.03)
     if((i>1||i<-1)&&abs(i)<9)for(let j=0;j<3;j++){
       person(q,r(-2.36,2.36),.067,r(.84,1.9),r(.872,1.03),pick(kurtas),pick(skins),PI+r(-1.14,1.02),{style:j%2?'sari':'pants'})
     }
   }
   for(let j=-65;j<69;j+=12){
     let x=2.894*a
     rod(g,0x74543c,[x,0,j],[x,7.421,j],.089,'wood')
     for(let t=0;t<4;t++)wire(g,0x231e1c,[x,4.312+.382*t,j],[x,4.312+.382*t,j+12],r(.318,.753),.016)
     for(let t=0;t<2;t++)wire(g,0x201d1b,[x,4.299+.391*t,j],[-x,4.674+.28*t,j+r(1.01,7.31)],r(.513,1.025))
     for(let t=0;t<3;t++)cyl(g,pearl,x,4.311+.38*t,j,.117,.066,.117)
     box(g,0x5b4d3b,x,1.702,j,.224,.423,.227,iron)
   }
 }
 for(let j=-29;j<40;j+=11.79){
   let line=[]
   for(let i=0;i<=20;i++){
     let u=i/20,q=[mix(-3.57,3.57,u),4.705-.859*sin(PI*u),j+.82*u]
     line.push(q)
     if(i%2){
       let [x,y,z]=q
       add(g,'roof',pick(dupatta),x,y-.169,z,.193,.36,.02,cloth,[PI,.104,.129])
     }
   }
   path(g,0x45372e,line,.009)
 }
 for(let i=0;i<56;i++){
   let x=sign()*r(1.891,2.91),z=r(-32,44)
   if(abs(z)<8)continue
   person(g,x,.009,z,r(.841,1.037),pick(kurtas),pick(skins),r(-1.02,1.43)+(i%2?PI:0),{pose:i%4?'idle':'phone'})
 }
 let car=auto(g,0,0)
 // U-shaped passing manoeuvre inside the two market junctions.
 animate(car,t=>{
   let a=(t-55)*.0671,b=sin(a),x=.87*cos(a)-.616*exp(-120*b*b)*ss(-.03,.3,cos(a))
   car.position.set(x,.018,-51.7*b)
   car.rotation.y=atan2(-.87*b+179.4*b*cos(a)*exp(-120*b*b),-51.7*cos(a))
 })
 handcart(g,-1.248,.573);bazaarLife(g)
 zebu(g,1.9,5.62,-2.623)
 zebu(g,-1.957,17.42,1.532)
 for(let i of [-1,1])for(let j=0;j<2;j++){
   let car=auto(g,i*1.18,i*(26+14*j),pick([0x13613d,0x136b65,0x205154]));car.rotation.y=i>0?PI:0
 }
 for(let i=0;i<420;i++){
   let x=sign()*r(1.78,2.8),z=r(-24,41)
   rock(g,pick([0xceb784,0x5e5936,0x7c6d51,0x583a30]),x,.016,z,r(.018,.067),.018,r(.018,.056))
 }
 return {g,houses}
}
function kites(p,houses){
 let skyline=local(p,alley,0,bazaar,810)
 for(let an=0;an<7;an++){
   let [s,i,h]=houses.find(row=>row[0]===(an%2?1:-1)&&row[1]===an-3),
   x=s*6.266,z=i*6.24+.39
   let flyer=figure(skyline,x,h+.009,z,{shirt:pick(dupatta),pants:0x354560,skin:pick(skins),scale:an===1?.844:.981,yaw:s<0?PI*.23:-PI*.35})
   let kite=group(skyline),a0=pick(dupatta),a1=pick([0xffcf25,milk,0xe43f0f])
   for(let s of sides)for(let t of sides){
     let v=[0,0,.076,s*.382,.073,0,0,t*.455,0]
     mesh(kite,geo(v,[0,1,2]),s*t>0?a1:a0,cloth)
   }
   rod(kite,sandal,[0,-.454,.018],[0,.445,.018],.006)
   rod(kite,sandal,[-.38,.073,.002],[.384,.073,.002],.004)
   wire(kite,pearl,[0,-.45,0],[.242,-.917,-.093],.061,.004,6)
   for(let i=0;i<4;i++)box(kite,i%2?a0:a1,.06*i,-.514-.119*i,-.026*i,.177,.054,.015,cloth,[.13,i,.273])
   let v=new Float32Array(26*3),b=new T.BufferGeometry()
   b.setAttribute('position',new T.BufferAttribute(v,3))
   let thread=new T.Line(b,new T.LineBasicMaterial({color:0x686057,transparent:true,opacity:.54}))
   thread.frustumCulled=false;skyline.add(thread)
   let spool=group(flyer.root,-.185,1.308,.354)
   cyl(spool,0xa2401e,0,0,0,.064,.129,.064,'wood',[0,0,PI/2])
   for(let k of sides)cyl(spool,0xe2ba6e,k*.062,0,0,.087,.01,.087,'wood',[0,0,PI/2])
   animate(kite,t=>{
     let q=t*.438+an*2.1,f=.5+.5*cos(q*.66),a=an===0?.719:1
     let captured=an===3,payout=an===4?.121+.88*f:1
     let target=captured?[4.643*s,h+.611,z+.419]:[x+(17*s+6.53*sin(q))*payout,h+1.85+(15+a*11+7.3*f)*payout,z+8.68*payout+3.26*sin(q*1.27)]
     kite.position.set(...target)
     kite.rotation.set(captured?.4*sin(t*37):-.25+.31*sin(q*3),captured?PI/2+.13*cos(t*21):.53*cos(q*.78),captured?.224*sin(t*14):.53*cos(q*1.42))
     spool.rotation.x=an===4?t*7+24*f:q*5
     let yaw=atan2(target[0]-x,target[2]-z),l=flyer.root.scale.x,hy=1.532+.118*cos(q*2)
     flyer.root.rotation.y=yaw
     flyer.head.rotation.x=captured?.312:-.42
     flyer.head.rotation.y=.085*sin(1.225*q)
     const leadX=x+(.19*cos(yaw)+.466*sin(yaw))*l,leadZ=z+(.466*cos(yaw)-.19*sin(yaw))*l
     const looseX=x+(-.185*cos(yaw)+.354*sin(yaw))*l,looseZ=z+(.354*cos(yaw)+.185*sin(yaw))*l
     flyer.arm(-1,[-.284,1.169,.134],[-.2,1.296,.32])
     flyer.arm(1,[.233,1.416,.213],[.19,hy,.466])
     v[0]=looseX;v[1]=h+.009+1.308*l;v[2]=looseZ
     for(let j=1;j<26;j++){
       let u=(j-1)/24,tug=sin(PI*u)*(captured?.11:payout)
       v[j*3]=mix(leadX,target[0],u)+tug*.44
       v[j*3+1]=mix(h+.009+hy*l,target[1],u)-tug*.89
       v[j*3+2]=mix(leadZ,target[2],u)+tug*.316*sin(q)
     }
     b.attributes.position.needsUpdate=true
   })
 }
}
function riverboat(parent,id){
 let g=group(parent),c=pick([0x216d69,0x1d4a63,0x944328,0x712f21])
 // Dark keel, raised stems, passenger thwarts, ribs and a worn painted sheer.
 let hull=stonework(),f=(u,h,t=1)=>{
   let w=(1-.94*pow(abs(u),2.68))*(.27+.54*h),y=-.192+h*.579+.295*u**4
   return [t*w,y,u*3.81]
 }
 for(let t of sides){
   hull.surface(36,5,(u,v)=>[f(u*2-1,v,t),v<.17?0x252827:v>.94?0xdbbd78:c])
   hull.surface(32,1,(u,v)=>[f(u*2-1,.22,(2*v-1)),sandal])
   for(let j=-12;j<=12;j++)rod(g,0x945e35,f(j/12,.29,t*.82),f(j/12,1,t*.93),.029,'wood')
 }
 mesh(g,hull.finish(),c,'wood')
 for(let j=-3;j<=3;j++)box(g,0x905329,0,.312,j*.861,1.529-.035*abs(j)**3,.089,.252,'wood')
 for(let a of sides){
   let h=figure(g,a*.218,-.608,a*1.613,{skin:pick(skins),shirt:pick(kurtas),pants:0x483536,yaw:a<0?0:PI})
   for(let k of sides){h.leg(k,[k*.138,.913,.386],[k*.145,.57,.46]);h.arm(k,[k*.21,1.109,.081],[k*.15,1.014,.369])}
   if(a>0)turban(h.head,0xe2831b)
 }
 // The scull bears on a raised wooden pin. Both hands are solved from its
 // rotated shaft in hull coordinates, so the dip and roll stay in contact.
 let oar=group(g,.766,.566,-.841)
 box(g,0x775439,.764,.452,-.841,.132,.194,.128,'wood')
 for(let s of sides)rod(g,0x553422,[.766,.459,-.841+s*.052],[.766,.673,-.841+s*.074],.018,'wood')
 rod(oar,sandal,[-1.045,.40128,0],[1.795,-.68928,0],.034,'wood')
 box(oar,0x795439,1.652,-.634,0,.604,.069,.219,'wood',[0,0,-.3667])
 for(let k=0;k<6;k++){
   let x=-1.047+k*.082
   rod(oar,k%2?0x9e6235:0xbd8748,[x,-x*.384,0],[x+.063,-(x+.063)*.384,0],.038,'wood')
 }
 box(g,0x7c4d2e,0,-.083,-1.197,.702,.062,.34,'wood')
 let boatman=figure(g,-.009,-.047,-1.186,{shirt:0xedd29b,skin:0x955b39,pants:0x8f5537,shorts:true,yaw:0,grip:.911,beard:true})
 turban(boatman.head,0xb53822)
 for(let k of sides)boatman.leg(k,[k*.17,.497,.105],[k*.21,0,.083*k])
 for(let a of sides){
   for(let j=0;j<3;j++){
     let len=8+j*2.377
     grid(g,2,17,(u,v)=>[a*(.447+v*(1.69+j*.708)+u*(.037+.095*v)+.09*sin(v*21+j)),.035+.024*sin(25*v),-1-len*v],0xb5d1b5,'foam')
   }
 }
 animate(g,t=>{
   let scale=id?1.04:1.47,X=(id===0?-54:171+169*id)+395*sin((t-55)*scale/395)
   if(id===2)X=-309+178*sin(t*.008)
   let d0=(id===0?6.52:24*id),z=river(X)+d0,yaw=PI/2-atan2(river(X+1)-river(X-1),2)
   let wave=t*2.28+id
   g.position.set(X,.043+.032*sin(wave),z)
   g.rotation.set(.019*sin(wave*.68),yaw,.041*cos(wave),'YXZ')
   oar.rotation.set(.018*cos(wave),.243*sin(wave),.149*cos(wave)-.057,'YXZ')
   boatman.head.rotation.y=.13*sin(wave)
   for(let a of sides){
     let d=.803-.139*a
     let h=V(-d,.384*d+.016,0).applyQuaternion(oar.quaternion).add(oar.position).sub(boatman.root.position)
     boatman.arm(a,[a*.248,1.135+.031*sin(wave),.05+.276*h.z],h.toArray(),a*1.55)
   }
 })
}
function laundry(parent){
 let g=local(parent,-192,0,-65.8,341),grey=0x6f4937
 for(let j=0;j<49;j++){
   let height=.096+.176*j
   box(g,j<3?0x664738:0xb17353,0,height*.5,j*.449,34.11,height,.468,'brick')
 }
 for(let k of sides){
   box(g,redstone,16.631*k,4.303,30.971,1.323,8.591,20.062,'brick')
   for(let i=0;i<4;i++)guest(g,k*r(1.13,15),.096+(.176*(6+i*9)),(6+i*9)*.449,PI)
 }
 for(let x of [-10,-5.6,-.3,5.3,10.5]){
   let p=group(g,x,.101,.047)
   let body=figure(p,0,0,0,{shirt:pick(kurtas),skin:pick(skins),shorts:true,yaw:PI}),piles=pick(dupatta)
   box(p,grey,0,-.026,-.73,1.123,.39,.754,'stone')
   let clothG=group(p,0,.19,-.581)
   let linen=grid(clothG,15,12,(u,v)=>[(u-.5)*.493,v*.944,.055*sin(16*u+v*6)+.146*sin(v*PI),u<.123||u>.93?0xffd481:piles],milk,cloth)
   let buckets=pick(enamel)
   cyl(p,buckets,.66,.218,.197,.193,.417,.193)
   cyl(p,0x415352,.66,.433,.197,.177,.013,.177)
   for(let j=0;j<7;j++){
     box(p,pick(dupatta),-.99,.261+j*.073,.453,.694,.074,.501,cloth,[0,r(-.126,.126),0])
   }
   let drops=[]
   for(let j=0;j<17;j++){
     let d=group(p)
     oval(d,0xc8e9f0,0,0,0,.012,.024,.011,'glass')
     drops.push(d)
   }
   animate(p,t=>{
     let a=mod(t*.422+x*.2,1),f=ss(.211,.809,a)-ss(.822,.962,a),lift=.726+.506*f
     let pos=linen.geometry.attributes.position
     for(let i=0;i<pos.count;i++){
       let u=(i%16)/15,v=floor(i/16)/12
       pos.setY(i,mix(max(.005,lift-1.113),lift-.223,v)+.029*sin(15*u)*sin(v*PI))
       pos.setZ(i,mix(-.224+.291*f,.189-.069*f,v)+sin(v*PI)*(.041*sin(u*21+t)+.151*(f-.44)))
     }
     pos.needsUpdate=true
     body.head.rotation.x=.574-.464*f
     for(let k of sides)body.arm(k,[.29*k,1.065+.23*f,.223],[.229*k,lift,.392+.069*f])
     drops.forEach((d,j)=>{
       let v=mod(a+.06,1)*4.61
       d.visible=v<1
       d.position.set(.017*j+.405*sin(42*j)*v,.237+.29*sin(v*PI),-.782-.139*cos(j*46)-.371*v)
     })
   })
 }
 for(let j=0;j<3;j++){
   let z=8.115+4.49*j,y=3.257+j*1.76
   for(let k of sides)rod(g,sandal,[k*14.999,y-.15,z],[k*14.999,y+2.389,z],.044)
   wire(g,0x312c21,[-15,y+2.389,z],[15,y+2.389,z],.213,.014)
   for(let i=-7;i<=7;i++){
     let c=pick(kurtas)
     grid(g,10,9,(u,v)=>[(i+u-.5)*1.798,y+2.361-.208*(1-(i/7)**2)-v*1.62,z+.294*v+.109*sin(13*u-1.76*v),u<.09||u>.937||v>.882?pick([milk,gilt]):c],milk,cloth)
   }
 }
}
// Keep each tree in the same location when switching to a ten-triangle crown.
// The LOD centre is local to each grove, including after the world turns over.
function coarseCrown(m,x,y,z,w,h,a,c){
 let top=[x,y+h,z],base=[x,y+.19*h,z],f=tint(c,1.23),dark=tint(c,.64)
 let pt=i=>[x+w*sin(a+i*TAU/5),y+h*(.552+.067*cos(2.5132*i+a)),z+w*cos(a+i*TAU/5)]
 for(let j=0;j<5;j++){
   let A=pt(j),B=pt(j+1)
   m.face(A,B,top,null,c,f)
   m.face(B,A,base,null,c,dark)
 }
}
function treeLevels(p,m,range){
 let detail=m.finish(),far=m.far.finish()
 detail.computeBoundingSphere()
 let center=detail.boundingSphere.center,layer=new T.LOD()
 p.add(layer);layer.position.copy(center)
 for(let [shape,d] of [[detail,0],[far,range]]){
   let model=mesh(layer,shape,0x42652b,'leaf')
   model.position.copy(center).multiplyScalar(-1)
   layer.addLevel(model,d)
 }
}
function grove(tree,x,y,z,h,col){
 let w=h*(.27+.136*rand()),a=r(-3,3),u=sin(a)*w*.21,v=cos(a)*w*.34
 tree.face([x-.076*h,y-.49,z],[x+.079*h,y-.49,z],[x+u,y+h*.73,z+v],null,0x66492d)
 tree.face([x,y-.51,z-.06*h],[x,y-.51,z+.08*h],[x+u,y+h*.73,z+v],null,0x57412c)
 coarseCrown(tree.far,x+u,y,z+v,w*1.06,h,a,col)
 let c1=tint(col,.56),c2=tint(col,r(1,1.44))
 tree.surface(6,3,(s,t,i,j)=>{
   let b=a+tau*s,R=j===0?.14*w:j===3?.19*w:w*(.68+.51*hash(i%6+j*7,floor(x+z)))
   return [[x+u+sin(b)*R,y+h*(.311+.688*t)+.106*h*sin(2*b+j*.43),z+v+cos(b)*R],j===0?c1:j===1?col:c2]
 })
}
function lowlands(p){
 let cells=new Map(),bed=stonework()
 function woods(x,z){
   let key=floor((x+250)/470)+'/'+floor(z/584)
   if(!cells.has(key))cells.set(key,{...stonework(),far:stonework()})
   return cells.get(key)
 }
 let inside=(x,z)=>z>501&&x*x+z*z<3570**2&&abs(x)<.41418*z-14
 let take=(x,z)=>inside(x,z)&&height(x,z)>1.45&&!(abs(x)<180&&z>O-67&&z<O+443)&&!(z>O+445&&abs(x)<515)
 // Eroded, leached banks. Broken lines of shisham trees follow the high-water mark.
 for(let x=-1020;x<1023;x+=2.71){
   let w=width(x),a=bank(x)
   for(let j of [0,1]){
     let z=O+a-j*w+(j?-1:1)*r(4,27)
     if(!take(x,z)||!j&&abs(x+192)<22)continue
     let y=height(x,z)
     if(rand()<.56)grove(woods(x,z),x,y-1,z,r(4,10),pick(crown))
     for(let i=0;i<2;i++)rock(p,pick([0xab7449,0xbf945a,0x98773d]),x+r(-2,2),y-.31,z+r(-1.19,1.7),r(.37,1.2),r(.21,.62),r(.46,.98),terrain)
   }
 }
 // Canal-fed fields bounded by raised strips, then thorn scrub and tight mango groves.
 for(let i=0;i<590;i++){
   let z=r(573,3430),x=r(-.404,.404)*z
   if(!take(x,z)||z>O-61&&abs(x)<442&&z<O+727)continue
   let dry=z<1779,radius=r(13,77)
   for(let j=0;j<33;j++){
     let a=tau*rand(),w=radius*sqrt(rand()),u=x+cos(a)*w,v=z+.649*sin(a)*w
     if(take(u,v)){
       let h=height(u,v)
       grove(woods(u,v),u,h-(dry?2:.48),v,r(4,12)+(dry?3:0),pick(dry?[0x233c1e,0x505d27,0x687332]:crown))
     }
   }
 }
 for(let a=-15;a<15;a++)for(let b=-4;b<11;b++){
   let x=59*a+b*6.1,z=2159+b*38-a*3.38
   if(!take(x,z)||!take(x+56,z+32)||z>O+bank(x)-width(x)-51)continue
   let c=pick([0x829037,0xbbae48,0x757432,0x818827,0x3a672d,0xbca264,0x62792c])
   for(let j=0;j<10;j++){
     let p0=x+5.71*j,q0=z-.343*j
     let a=(u,v)=>{
       let X=p0+u*4.924+v*5.824,Z=q0+v*36.788-u*.33
       return [[X,height(X,Z)+.397,Z],tint(c,.84+j%2*.18)]
     }
     bed.surface(1,6,a)
   }
   if((a+b)%4===0)for(let j=0;j<8;j++){
     let u=x+j*7.66
     grove(woods(u,z),u,height(u,z)-.32,z-j*.44,r(4.2,6.11),pick(crown))
   }
 }
 mesh(p,bed.finish(),0x7e912e,terrain)
 for(let trees of cells.values())treeLevels(p,trees,1080)
}
function wards(site){
 let near=local(site,0,0,470,956),q=group(near,0,0,-470)
 function house(x,z,w,d,h){
   let paint=pick(wash)
   box(site,paint,x,h*.5-.32,z,w,h+.562,d,town)
   box(site,tint(paint,1.198),x,h,z,w+.423,.266,d+.407)
   if(rand()<.46)box(site,tint(paint,.878),x+w*.21,h+1.064,z-d*.192,w*.38,2.13,d*.454,'brick')
   for(let k of sides)box(q,paint,x,h+.443,z+k*d*.5,w+.32,.866,.245)
   let X=x-w*.319,Z=z+d*.244
   if(rand()<.52)cyl(q,0x35342d,X,h+.821,Z,.723,1.591,.723)
   if(rand()<.31){
     rod(q,steel,[X,h,Z-1.91],[X,h+1.955,Z-1.91],.042)
     add(q,'e',pearl,X,h+1.798,Z-1.91,.479,.152,.48,iron,[.713,0,.234])
   }
   if(rand()<.19)box(q,pick(dupatta),x,h+.139,z,5.32,.113,4.61,cloth)
 }
 for(let b=0;b<16;b++)for(let a=-25;a<=25;a++){
   let x=a*16+floor(a/5)*7,z=474+b*14.3+floor(b/4)*5.077
   if(x>11&&x<54&&abs(z-bazaar)<87||abs(x)<8&&z>685||x*x+(z+O)**2>3555**2||rand()<.113)continue
   house(x,z,r(11.046,15.56),r(9.5,13.434),pick([5.96,9.17,12.4,14.93]))
 }
 for(let s of sides)for(let b=0;b<26;b++){
   let z=81+b*14.31
   for(let i=0;i<9;i++){
     let x=(197+i*16+floor(i/3)*9+sin(z*.031)*15.4)*s
     if(rand()<.63)house(x,z,r(8.07,14.8),r(9.1,13.96),pick([4.11,7.471,10.3]))
   }
 }
 for(let i=-4;i<5;i++){
   let x=i*87-11.2
   box(q,0x6e6155,x,-.153,581,5.853,.081,238,'asphalt')
 }
 for(let z of [460.3,526.41,589.1,651.8]){
   for(let t of sides)box(q,0x74665a,alley+211*t,-.092,z,414,.106,5.044,'asphalt')
 }
 // Low silt embankment and a shaded orchard standing across the river.
 let z0=-418
 box(q,0x996646,0,height(0,O+z0)-H+.18,z0,2.97,.39,213,'sand')
 for(let s of sides)for(let i=0;i<12;i++)for(let j=0;j<14;j++){
   let x=s*(18+8.709*i),z=z0-59+9.31*j,y=height(x,z+O)-H
   rod(q,0x553522,[x,y-.39,z],[x,y+3.04,z],.141)
   add(q,'clump',pick(crown),x,y+3.751,z,2.55,r(2.22,3.67),2.68,'leaf')
 }
}
function flights(site){
 // Two groups of river terns wheel independently between the bend and the chhatris.
 for(let j=0;j<2;j++){
   let h=local(site,0,0,0,638),g=group(h),v=[],n=[],colors=[],catalog=[]
   for(let i=0;i<37;i++){
     let x=r(-17,17),y=r(-4.5,4.5),z=r(-12,12),t0=r(0,tau),feather=pick([0xbdb7a9,0x5f625f,0xcfcabc,0x565454])
     oval(g,feather,x,y,z,.048,.055,.187)
     for(let a of sides){
       let k=v.length/3
       for(let [dx,dy,dz] of [[0,.024,.067],[.239,.069,.136],[.484,-.024,-.097],[.24,.032,-.046],[0,0,-.073]]){
         v.push(x+a*dx,y+dy,z+dz)
         new T.Color(dx>.46?0x363133:feather).toArray(colors,colors.length)
         catalog.push([y+dy,dx,t0,z+dz])
       }
       n.push(k,k+1,k+4,k+1,k+3,k+4,k+1,k+2,k+3)
     }
   }
   let wings=mesh(g,geo(v,n,colors),pearl),points=wings.geometry.attributes.position
   animate(h,t=>{
     let u=t*.109+j*3.14159
     g.position.set(71*cos(u),21.6+j*7+3.91*sin(2.24*u),-8+70*sin(u));g.rotation.y=-u
     for(let j=0;j<catalog.length;j++){
       let [y,s,shift,z]=catalog[j]
       let w=sin(17*t+shift-s*.927)*(.56+.378*sin(2.313*t+shift))
       points.setY(j,y+w*s*.642);points.setZ(j,z-.067*s*w)
     }
     points.needsUpdate=true
   })
 }
 // Paper catches the light past both sides of the tree line.
 let kG=local(site,0,0,192,551)
 for(let a of [-1,1]){
   let groupK=group(kG,a*(31+a*5.41),a<0?26.72:23.28,-3+a*1.68)
   let m=stonework(),c=a>0?0xc92249:0xe08425
   for(let u of sides)for(let v of sides)m.face([0,0,.08],[u*.419,.029,0],[0,v*.528,0],null,u*v>0?c:a>0?0xfcc046:0x17604d)
   mesh(groupK,m.finish(),c,cloth)
   rod(groupK,sandal,[0,-.541,.02],[0,.52,.02],.009)
   for(let j=0;j<4;j++)box(groupK,j%2?milk:c,.037*j,-.573-.13*j,.018*j,.183,.071,.037,cloth,[.178,.33,.238])
   let start=groupK.position.clone()
   animate(groupK,t=>{
     groupK.position.x=start.x+1.209*sin(.753*t+a)
     groupK.position.y=start.y+1.326*sin(.932*t-a)
     groupK.rotation.set(.312*sin(3*t),.346*cos(1.389*t),.682*sin(1.446*t+a))
   })
 }
}
function cityLanes(site){
 let q=local(site,0,0,613,752)
 for(let k of sides){
   for(let b of [0,1,2]){
     let z=[526.42,590.045,652.055][b]-613
     let car=auto(q,0,0,[0x096043,0x1a6749,0x11595d][b])
     animate(car,t=>{
       let a=.017*t+(.72+b*1.27)*k
       car.position.set(k*(218+155*sin(a)),.008,z+.921*cos(a))
       car.rotation.y=atan2(k*155*cos(a),-.921*sin(a))
     })
   }
 }
 let grove=stonework()
 for(let j=0;j<646;j++){
   let x=r(-431,431),z=r(468,694)
   if(abs(x-alley)<26||abs(z-527)<5.31||abs(z-590)<5.63||abs(z-652)<5.91)continue
   x=16*Math.round((x-7)/16)+7+floor(x/80)*7
   z=14.3*Math.round((z-482)/14.3)+482+floor((z-477)/57)*5.077
   if(x*x+(z+O)**2>=3548**2)continue
   let v=z-613
   if(rand()<.41){
     grove.lathe(x,0,v,[[.173,0],[.139,5.99]],0x665033,6)
     fronds(grove,x,6.31,v,2.556,2.797,2.447,pick(crown),6)
     fronds(grove,x+1.324,6.911,v-.88,2.367,2.523,2.224,pick(crown),6)
   }else{
     let c=pick([0xb66434,0xc9a56b,0xa4402f,0xd3b675,0x9c5341])
     box(q,c,x,2.51,v,3.341,.095,2.013,cloth,[.158,0,.084])
     rod(q,sandal,[x,.01,v],[x,2.53,v],.045)
     if(rand()<.6)guest(q,x+1,-.057,v)
   }
 }
 mesh(q,grove.finish(),0x386637,'leaf')
}
// Winding residential lanes just outside the two long walls. Their bends track
// the existing plots. Centres of the three blocks are 57 m apart.
function mohallas(p){
 let layer=local(p,0,0,210,1250),near=group(layer,0,0,-210)
 let streets=stonework(),slabs=stonework(),green={...stonework(),far:stonework()},screens=stonework()
 let bend=z=>15.4*sin(z*.031)
 function strip(m,s,x,z1,z2,w,y,c,k=1){
   m.surface(1,Math.ceil((z2-z1)/4.95),(u,v)=>{
     let z=mix(z1,z2,v)
     return [[s*(x+(u-.5)*w+bend(z)*k),y,z],c]
   })
 }
 function neem(x,z,h,broad=1){
   let a=r(-PI,PI),y=height(x,z+O)-H,lean=.14*h
   green.lathe(x,y-.42,z,[[.035*h,0],[.021*h,.665*h]],0x60402f,5)
   let c=pick(crown)
   coarseCrown(green.far,x,y,z,.464*h*broad,h*1.062,a,c)
   for(let j=0;j<4;j++){
     let w=r(.217,.388)*h*broad
     fronds(green,x+lean*sin(a),y+r(.51,.853)*h,z+lean*cos(a),w,w*r(.66,.98),w,j?c:pick(crown),5)
     a+=1.583
   }
 }
 for(let s of sides){
   strip(slabs,s,270,73.269,451.412,169,-.161,0xa58c6c)
   // Boulevard facing the west and east entrances, smaller lanes and drain covers.
   strip(streets,s,157,37.88,459,7.399,-.089,0x8b7462,0)
   strip(slabs,s,153.29,37.88,459,.724,-.064,0xc29e78,0)
   for(let i=-1;i<3;i++){
     let x=241.5+i*57,w=i===1?5.64:4.113
     let start=s>0&&i===2?82.41:55.38
     strip(streets,s,x,start,461.67,w,-.08,pick([0x75645b,0x847369,0x795e4f]))
     for(let j of sides)strip(slabs,s,x+j*(w*.5+.31),start,461.77,.59,-.053,0xcfaa85)
     for(let j=0;j<21;j++){
       let z=(s>0&&i===2?86.9:72.9)+18.35*j,k=j%2?1:-1,X=(x+bend(z)+(w*.5+.36)*k)*s
       if(j%5===2||rand()<.36)neem(X,z,r(5.15,9.2),.88)
       else{
         let c=pick([0xe2b551,0xc2532f,0x007378,0xb0a175,0x963430])
         screens.block(X,-.09,z,.094,2.52,.088,sandal)
         screens.block(X,2.376,z,2.29,.094,3.18,c)
         screens.block(X,.717,z,1.09,.153,2.47,0x704630)
         for(let k of sides)screens.block(X+k*.59,-.1,z+.97,.068,2.557,.068,sandal)
       }
     }
   }
   for(let j=0;j<=26;j++){
     let z=73.845+j*14.31,a=bend(z),left=j%4===1||!j?156:186+a,end=s>0&&!j?333:j%6?357+a:393+a
     let t=j%4===1||!j
     streets.face([left*s,-.066,z-1.7], [end*s,-.066,z-1.7],[end*s,-.066,z+1.7],[left*s,-.066,z+1.7],t?0x806b5d:0xb29475)
     if(t){
       for(let k=0;k<12;k++){
         let x=r(162,183)
         if(x<182+a)neem(s*x,z+sign()*r(3.4,9.22),r(4.11,9.07))
       }
     }
     if(j%3===2){
       let x0=s*(379+a),c=pick(wash),w=r(10,17)
       for(let k of sides)for(let u=0;u<2;u++){
         let x=x0+k*w*.61,h=r(3.88,6.814),Z=z+u*15.33+7.31
         box(p,c,x,h*.5-.61,Z,w,h+.9,11.89,town)
         box(p,tint(c,1.213),x,h-.156,Z,w+.34,.268,12.19)
         for(let j of sides)screens.block(x+j*(w/2),h-.16,Z,.151,.618,12.168,c)
         if(rand()<.51)screens.band(x-1.79,h,Z-.978,.817,1.311,0x2e2827,7)
       }
     }
   }
   // A ribbon of nursery trees, small walled courts and brick-lined irrigation tanks.
   for(let i=0;i<122;i++){
     let z=r(14,445),x=r(163,181+bend(z)*.8)
     if(abs(z-201)>4.22)neem(s*x,z,r(4.1,11.28),1.14)
   }
   for(let i=0;i<118;i++){
     let z=r(22,461),x=r(398,437)+bend(z)
     neem(s*x,z,r(5.33,11.885),1.179)
   }
   for(let a=0;a<(s>0?2:7);a++){
     let x=s*(181+35.15*a),z=20+(a%2)*5.43
     let c=pick([0xad7a5b,0x996242,0x8a5641,0xb96949])
     for(let k of sides){
       slabs.block(x+k*15.379,-.34,z,.512,1.994,59,c)
       slabs.block(x,-.34,z+29*k,30.723,1.569,.526,c)
     }
     if(a===2||a===5||s>0&&a===1){
       for(let k of sides){
         slabs.block(x+k*10.741,-.143,z,1.053,.538,45.95,0xc7a785)
         slabs.block(x,-.143,z+k*22.49,20.435,.538,.953,0xc7a785)
       }
       slabs.block(x,-.143,z,20.441,.359,44.042,0x3a7872)
       for(let j=0;j<18;j++)neem(x+sign()*13.911,r(z-27,z+26),r(5.43,11.977))
     }else{
       for(let j=0;j<22;j++)neem(x+r(-13,13),z+r(-28.36,27.94),r(6.74,12.688),1.235)
     }
   }
   for(let j=0;j<32;j++){
     let x=(160+r(0,261))*s,z=r(-26,-9)
     if(height(x,z+O)>3.46)neem(x,z,r(5.05,10.91))
   }
 }
 mesh(p,slabs.finish(),0xb8966a,'brick')
 mesh(p,streets.finish(),0x836a52,'asphalt')
 mesh(near,screens.finish(),0x956839,'base')
 treeLevels(p,green,928)
}
// Low spring growth at the foot of the orchard, with broken shade reaching
// across the red paving. Sparser around the raised crossing and the benches.
function gardenEdges(site){
 let layer=local(site,0,0,204,475),p=group(layer,0,0,-204)
 let foliage=stonework(),grass=stonework()
 function edgeTree(x,z,h){
   let trunk=[x+r(-.47,.44),h*.46,z+r(-.49,.42)]
   rod(p,0x65452c,[x,-.375,z],trunk,.187,'wood')
   for(let k=0;k<11;k++){
     let a=TAU*k/11,m=r(.61,1.91),X=x+m*sin(a),Z=z+m*cos(a),y=h*r(.51,.897),c=pick(crown)
     rod(p,0x6d4a27,trunk,[X,y,Z],.065,'wood')
     fronds(foliage,X,y,Z,r(.86,1.84),r(.913,1.697),r(.98,1.72),c,7)
   }
 }
 for(let s of sides){
   // Let the foreground enter the picture in three different planes.
   for(let [x,z,h] of [[18.99,230.14,6.66],[23.64,199.79,5.01],[29.43,218.91,7.23],
     [22.3,167.32,7.74],[41.33,205.25,4.97],[33.52,189.51,6.64]]){
     if(s<0&&x===23.64)continue
     if(abs(z-201)>5.6)edgeTree(x*s,z+2.32*s,h+r(-.463,1.99))
   }
   for(let j=0;j<336;j++){
     let x=r(18.19,62.47)*s,z=r(102,254),c=pick([0x27541c,0x356429,0x536c2d,0x345b27,0x447a22])
     if(abs(z-201)<6.8||abs(z-126)<3.33)continue
     let broad=r(.31,1.33),H=r(.29,.818)
     spot(p,x,-.206,z,broad*1.89,broad*1.09,.734)
     for(let k=0;k<3;k++){
       let X=x+r(-.59,.59),Z=z+r(-.47,.48)
       fronds(foliage,X,H*.38-.217,Z,broad*.644,H*.73,broad*.611,k?c:pick(crown),5)
     }
   }
   for(let i=0;i<12010;i++){
     let x=s*(17.15+pow(rand(),1.636)*31.66),z=r(157,248)
     if(abs(z-201)<5.38)continue
     let w=r(.023,.119),h=r(.062,.201),c=pick([0x879338,0x5e8236,0x567331,0x946f29,0xb7ac57,0xb8bb7b])
     grass.face([x-w,-.224,z+.03],[x+w,-.221,z],[x+w*.651,h-.223,z-w*.51],null,0x4e6025,c)
   }
   // Patches pass over the levels of the three walks. Keep the centre strip open.
   for(let i=0;i<41;i++){
     let z0=r(170,251),x0=s*r(10.34,17.7),scale=r(.54,2.22)
     if(abs(z0-201)<12.2)continue
     for(let j=0;j<68;j++){
       let a=r(-PI,PI),radius=scale*sqrt(rand()),x=x0+1.534*radius*sin(a),z=z0+1.36*radius*cos(a)
       if(abs(x)<9.13||abs(x)>16.85)continue
       let y=abs(x)>13.06?-.045:.062
       spot(p,x,y,z,r(.124,.784),r(.092,.499),r(.087,.327),-.25)
     }
   }
 }
 // A family cuts across the path. Another visitor turns toward the person taking a photo.
 let profiles=[[-12.166,232.94,.64,.964,0x2c7779],[-11.278,232.46,.61,.711,0xffac28],
  [10.742,233.12,2.371,.972,0xa12b3f],[11.67,231.832,2.2,.911,0xe1b677],
  [14.69,221.91,-.38,.971,0x24576f],[-12.024,211.722,-.924,.971,0x8a244d]]
 for(let [j,[x,z,a,scale,shirt]] of profiles.entries()){
   let y=abs(x)>13.07?-.052:abs(z-213)<2?.009:.061
   let q=group(p),f=figure(q,0,0,0,{shirt,scale,pants:pick([0x4c3a2e,0x233245,0x594334]),hairStyle:j%3?'part':'bun',skin:pick(skins)})
   visitorShade(q,0,.008,0,1.719*scale,a)
   animate(q,t=>{
     let angle=(t-54.817)*.718,d=(j===5?.701:1.238)*sin(angle)
     q.position.set(x+sin(a)*d,y,z+cos(a)*d)
     f.root.rotation.y=a+(cos(angle)>0?0:PI)
     f.walk(d*(cos(angle)>0?1:-1)/scale+1.17*j)
     f.head.rotation.y=(j%2?.27:-.379)+.103*sin(t*1.056+j)
   })
 }
 sprayMesh(p,foliage)
 mesh(p,grass.finish(),0x678738,'leaf')
}
function build(p){
 let site=group(p,0,H,O),[main,fine]=monument(),flanks=redHalls()
 mesh(site,main,milk,'marble').material=carvedStone();mesh(site,flanks,redstone,'brick')
 mesh(local(site,0,0,0,457),fine,milk,'marble')
 gateAndWalls(site);gatewayLife(site)
 box(site,redstone,0,-.106,1,300,.212,114,'brick')
 box(site,redstone,0,-4.5,-53.34,300,9,5.32,'brick')
 box(site,0xb67350,0,-.286,59.45,300,.579,3.11,'tile')
 for(let s of sides){
   box(site,0x4e712a,s*81,-.345,207.4,136,.227,299,terrain)
   for(let [z,n,w] of [[125.75,129.5,4.86],[201,21,10.85],[277.75,132.5,4.86]]){
     box(site,pearl,s*(w+13)/2,-.146,z,13-w,.295,n,'tile')
     box(site,milk,s*(w+.206),.111,z,.423,.29,n,'marble')
   }
 }
 box(site,0xb66040,0,-.166,403,300,.342,118,'tile')
 pool(site,[main,flanks])
 garden(site);gardener(site);walker(site)
 let shops=shopping(site)
 kites(site,shops.houses)
 let onRiver=local(p,0,0,O,1265)
 for(let id=0;id<3;id++)riverboat(onRiver,id)
 laundry(group(p,0,0,O))
 lowlands(p);wards(site);foreground(site);flights(site);cityLanes(site);mohallas(site);gardenEdges(site)
 contacts()
 // Only the Yamuna is at sea level. Leave the void beneath the elevated tank clear.
 for(let s of sides)grid(p,84,7,(u,v)=>{
   let z=2773.98+v*117
   return [s*mix(161,.41419*z,u),0,z]
 },0x427e7d,water)
 grid(p,200,24,(u,v)=>{
   let z=2040+v*734,x=(u*2-1)*.414193*z
   return [x,0,z]
 },0x427e7d,water)
}
const views={
 ghat:[pos(-198.5,-5.29,-70.03),pos(-195.01,-7.376,-64.132),51,55],
 boat:[pos(-62.25,-6.711,-153.76),pos(-54.716,-7.414,-142.611),47,55],
 farm:[pos(426,152,-511),pos(190,2,-746),59,55],
 district:[pos(61,63,627),pos(-41,4,524),59,55],
 kites:[st(13,17,5),st(-4,15,8),62,55],
 snag:[st(3.119,10.912,3.235),st(5.38,10.106,.51),49,55],
 street:[st(.61,1.65,-7.355),st(-.168,1.74,1.633),55,55],
 kettle:[teapos(-1.661,1.577,.198),teapos(.165,1.442,-.873),52,55.4],
 inside:[teapos(-1.889,1.722,-2.968),teapos(.458,1.469,-.272),54,55.4],
 vendor:[st(-1.923,1.331,-.82),st(-4.483,1.304,0),44,55],
 streetback:[st(.123,1.65,11),st(.07,1.993,.763),59,55],

 action:[pos(-4.463,.772,223.418),pos(-5.079,.753,221.977),45,53.87],
 petals:[pos(-4.53,.603,224.027),pos(-4.526,.171,222.07),32,54.57],
 match:[pos(0,8.47,253),pos(0,25.3,0),52,54.817],
 threshold:[pos(-2.1,8.022,35.3),pos(.6,7.95,27.21),39,54.1],
 gate:[pos(0,1.65,389),pos(0,26,0),47,55],
 back:[pos(-86,-4.29,-198),pos(-3,21.81,0),37,55],
 detail:[pos(3,7.7,46),pos(0,15,26),65,55],
 inlay:[pos(8.76,7.28,30.64),pos(8.81,7.25,29.55),53,55],
 macro:[pos(8.536,7.474,29.803),pos(8.589,7.496,29.545),62,55],
}
register(5,{height,color,interact:"Raise the chai stall blind",ocean:false,cut:(x,z)=>abs(x)<21&&z>O-20&&z<O+350,build,views,keys:[
 [.95,pos(-3.71,3.07,225.01),pos(-5.26,.62,221.802),56],
 [1.25,pos(-4.781,.642,222.942),pos(-5.11,.507,222.437),51],
 [1.69,pos(-4.637,.807,223.399),pos(-5.084,.791,222.097),47],
 [2.08,pos(-4.496,.774,223.584),pos(-4.839,.49,222.123),40],
 [2.6,pos(-4.536,.613,223.992),pos(-4.46,.12,222.154),28],
 [2.95,pos(-4.183,.719,224.838),pos(-4.092,.062,222.404),29],
 [3.43,pos(-2.39,2.921,232.33),pos(-1,1.47,210),36],
 [4.02,pos(0,7.49,250),pos(0,23,0),47],
 [4.48,pos(0,8.73,254),pos(0,26.41,0),51],
 [5.14,pos(6,249,564),pos(0,9,184),56]
 ]})
})(add,rod,person);
