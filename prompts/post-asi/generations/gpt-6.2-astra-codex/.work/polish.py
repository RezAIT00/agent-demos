from pathlib import Path
p=Path(__file__).resolve().parent.parent/'post-asi.html'
s=p.read_text(encoding='utf-8-sig')
def sub(a,b):
 global s
 if a not in s:raise ValueError(a)
 s=s.replace(a,b)
sub('const materials={', '''// A hand-painted procedural sky probe supplies reflections in the gold, water and conservatory glass.
{
 const w=256,h=128,buf=new Float32Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){let u=i/w,v=j/h,hor=exp(-((v-.5)**2)/.018),sunDisk=8*exp(-((u-.36)**2)/.0008-((v-.57)**2)/.0024),band=.10*(.5+.5*cos(u*23+2*sin(v*53)))*hor;
 let sky=v>.5?V(.25,.5,.73):V(.085,.12,.115);let k=(j*w+i)*4;buf[k]=sky.x+.67*hor+sunDisk+band;buf[k+1]=sky.y+.39*hor+.82*sunDisk+band;buf[k+2]=sky.z+.19*hor+.52*sunDisk+band;buf[k+3]=1}
 let tex=new T.DataTexture(buf,w,h,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;let pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(tex).texture;scene.environmentIntensity=.39;pm.dispose();tex.dispose();
}
const materials={''')
sub("opacity:.17,depthWrite:false,side:T.FrontSide,clearcoat:1","opacity:.24,depthWrite:false,side:T.FrontSide,clearcoat:1")
sub("'#fa42de',3.2","'#c42bff',2.75")
sub("'#ffbacb',4","'#ff66c7',3.2")
sub("bright('#42ece9',2.8)","bright('#24bcc5',1.45)")
sub("bright('#4aede1',2.7)","bright('#2fc6bf',1.6)")
sub("['#aefaff','#d2ffff','#8ce4f0','#e4fff9','#9ed4e6','#f2fff8']","['#7be4f3','#bffbff','#43abbf','#d4fff7','#75bbd6','#f0fff7']")
sub("j===0?2.05:j===2?1.45:1.15","j===0?1.66:j===2?1.28:.92")
sub("for(let j=0;j<12;j++){let q=j*TAU/12;","""for(let k=0;k<8;k++){let q=k*TAU/8+.18;let px=xx+.76*r*cos(q),pz=zz+.76*r*sin(q);
 box(px,level+.43,pz,.49,.31,.45,k%2?'#367d53':'#579e57');for(let b=0;b<3;b++)box(px+.14*cos(2*b),level+.64,pz+.14*sin(2*b),.12,.13,.12,['#f4af95','#f9e5ac','#b9a9db'][(i+k)%3]);
 if(k%3===0)vine(px,level+.11,pz,5+(i+k)%4)}
 if(i%2===1){let cr=r*.39;put('dome',xx,level+.36,zz,cr*2,cr*1.5,cr*2,'#d5f2ed','glass');for(let k=0;k<6;k++){let q=k*TAU/6;line([V(xx+cr*cos(q),level+.36,zz+cr*sin(q)),V(xx+cr*.73*cos(q),level+.36+cr*.48,zz+cr*.73*sin(q)),V(xx,level+.36+cr*.75,zz)],.055,ivory)}}
 for(let j=0;j<12;j++){let q=j*TAU/12;""")
at='const excluded='
sub(at,'''for(let [x,z,s] of [[-42,-.4,5.6],[-39.7,-2.4,7.4],[-36.8,-1.6,6.5],[-33.6,-3.2,7.8],[-31.5,-1.6,5.7],[-29.1,-3.6,6.6]]){
 let y=H(x,z);box(x,y+s*.38,z,s*.115,s*.77,s*.102,'#965b3e');for(let k=0;k<6;k++){let w=s*(.52-.064*k),yy=y+s*(.39+k*.105);
 put('cone',x,yy,z,w,s*.32,w*.9,['#30694c','#34774c','#3b7951','#47864f','#57905a','#76a35c'][k],'solid',0,.31*k);for(let j=0;j<5;j++){let a=j*TAU/5+k*.7;box(x+.25*w*cos(a),yy-.075*s,z+.25*w*sin(a),w*.38,.12*s,w*.32,k%2?'#477d4f':'#336c4b')}}
}
'''+at)
at='function crystal(x,y,z,size)'
sub(at,'''// Ecological ledges follow the exposed face of the cliffs, including overhangs and flowering curtains.
for(let t of tiles){if(!t.edge||t.z<0)continue;let density=.55+.35*sin(t.x*.34);if(rand()>density)continue;
 let nx=0,nz=0;for(let [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!cells.has(key(t.i+dx,t.j+dz))){nx+=dx;nz+=dz}let l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;let xx=t.x+nx*.62,zz=t.z+nz*.62,yy=t.h-.11;
 box(xx,yy-.15,zz,.9,.27,.7,pick(['#45804a','#66904c','#5c8644']));for(let k=0;k<3;k++){let ext=range(.07,.24);let dx=xx+nx*ext+range(-.28,.28),dz=zz+nz*ext+range(-.25,.25);let count=Math.floor(range(3.5,9));let tint=pick(['#f3cf72','#e9e0c3','#ac86d8']);for(let h=0;h<count;h++){let sway=.105*sin(h*.77+k);box(dx+sway,yy-h*.35,dz+.03*h,.18,.39,.18,pick(['#38744c','#527f48']));if(h%3===0)box(dx+sway+.075,yy-h*.35,dz+.105+.03*h,.22,.17,.18,tint)}}}
'''+at)
sub("for(let f of falls){","""for(let [x,y,z,w] of [[1,-15.1,22.7,3.9],[-20.4,-10,14.8,2.7],[42.3,-6.9,18,1.4]]){for(let i=0;i<27;i++){let g=newGroup();let aa=i*2.39996,rr=w*Math.sqrt(i/27)*.61,ss=range(.43,.99)*(w/3);
 inGroup(g,()=>put('orb',0,0,0,ss*1.4,ss*.89,ss*1.2,i%3?'#e9f6f2':'#a4d7d9',i%4?'haze':'solid'));anim.push(a=>{let f=.5+.5*sin(a*3+i);g.position.set(x+rr*cos(aa)*(1+.24*f),y+.42*f+.23*sin(aa),z+rr*sin(aa)*.56);g.scale.setScalar(.67+.45*f)})}}
for(let f of falls){""")
sub('const reverseBase=','''for(let j=0;j<42;j++){let pts=j%4?river1:river2;let ix=4+Math.floor(rand()*(pts.length-8));let g=newGroup(),off=range(-.87,.87),dr=pts[ix+2].clone().sub(pts[ix]).normalize();inGroup(g,()=>box(0,0,0,range(.05,.09),.027,range(.28,.64),'#b4f1dc','glow'));anim.push((a,u)=>{let f=mod(u*3+j*.13,1);let p=pts[ix].clone().lerp(pts[ix+2],f);g.position.set(p.x+dr.z*off,riverH(p.x,p.z)+.58,p.z-dr.x*off);g.scale.setScalar(.2+.8*sin(PI*f));g.rotation.y=Math.atan2(dr.x,dr.z)})}
const reverseBase=''')
sub('float d=ridge-v.y;float mask=smoothstep(-.004,.011,d);','float d=ridge-v.y;float mask=smoothstep(-.017,.028,d);')
sub('+.018*abs(sin(v.x*90.+k))','+.009*noise(vec2(v.x*76.+k,3.1))')
sub("vec3(.46,.62,.73),vec3(1.,.911,.782)","vec3(.40,.58,.72),vec3(1.,.938,.85)")
sub("vec3(1.,.961,.827),.65*","vec3(1.45,1.34,1.04),.8*")
sub("float mr=.044","float mr=.041")
sub("vec2(.795,.882)","vec2(.855,.866)")
sub("vec3 moon=mix","detail+=.10*smoothstep(.2,.75,noise(xy*20.))-.10*smoothstep(.2,.75,noise(xy*20.+.18));vec3 moon=mix")
sub("put('box',12.55*cos(cc)","put('box',12.55*cos(cc)")
# Extra rib details on the payload envelope and the gondola keep their profile visible at wide-shot scale.
sub('box(0,-1.74,0,4.6',"""for(let j=0;j<12;j++){let a=j*TAU/12;let pp=[];for(let k=0;k<=30;k++){let f=k*PI/30;pp.push(V(4.8*cos(f),1.405*sin(f)*cos(a),1.42*sin(f)*sin(a)))}line(pp,.026,'#c6b793','metal')}
 for(let j=0;j<7;j++)for(let s of [-1,1])box(-2.47+j*.7,-1.39,s*.64,.085,.71,.08,brass);
 box(0,-1.74,0,4.6""")
# Freshwater beach tide lines and a dock with a roof for the ferry.
at='function balloon(x,y,z,s)'
sub(at,'''{
 let x=33.1,z=15.9,y=2.22;for(let i=0;i<13;i++)box(x,y,z+i*.19,1.19,.13,.17,i%3?'#bc9766':'#d8b780');for(let s of [-1,1])for(let j=0;j<3;j++)box(x+s*.61,y-.23,z+j*1.1,.11,.78,.11,'#926c4b');
 for(let i=0;i<16;i++){let x=31+i*.68,z=14.33+.65*cos(i*.47),yy=H(x,z)+.035;if(beach(x,z)<.81)box(x,yy,z,.6,.02,.077,'#9de2d4','glow',.16*sin(i))}
}
'''+at)
p.write_text(s,encoding='utf-8')

