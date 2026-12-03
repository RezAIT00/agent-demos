from pathlib import Path
p=Path(__file__).resolve().parent.parent/'post-asi.html'
s=p.read_text(encoding='utf-8-sig')
def sub(a,b):
 global s
 if a not in s: raise ValueError(a)
 s=s.replace(a,b)
sub('FogExp2(0xf5dfc0,.0019)','FogExp2(0xf2dcbd,.00078)')
sub('0xd9eeff,0xd8be99,1.55','0xd2edff,0x9b8980,.97')
sub('0xffe2ae,3.6','0xffe2b3,3.35')
sub('sun.position.set(-68,96,46)','sun.position.set(-76,64,47)')
sub('0xa1eaff,.8','0x9ce4ff,.63')
sub("['#80ad59','#86b660','#94bb65','#83ad57','#97bc64','#76a854']","['#79a84d','#7ba853','#7daa51','#81ad52','#86b353','#72a349']")
sub("['#386d43','#49834a','#669947','#4a8050','#87ad57']","['#175c49','#287c53','#529346','#327653','#71a349']")
sub("['#686670','#80746a','#7f7875','#9f8970','#807472']","['#636c74','#7c7f78','#79858b','#838784','#727c81']")
sub('a?.h??-1.6','a?.h??(h-.62)')
sub('h>13.4+.85*sin(i*1.3+j)','h>11.35+1.3*sin(i*.73+j*.24)')
sub("h>7?pick(rock):'#988359'","h>11.8?pick(snow):h>7?pick(rock):'#887752'")
sub("const b=beach","const b=beach") if 'const b=beach' in s else None
sub('(x-36)/13.8,(z-20)/8.9','(x-36)/14.6,(z-20)/11.1')
sub("['#47c8bc','#39bdb2','#57cdbd']","['#23bfbf','#21b9bc','#30c4bf']")
sub("['#f3d79f','#f9e8bd','#ead49f']","['#f8e5b7','#fff2ce','#f3e1b8']")
sub("['#545764','#75696b','#966e58','#bc906e','#7f7065','#65595c','#414c59','#735e51']","['#4d514f','#865e4c','#a26954','#c69c71','#7e7065','#665a5a','#394955','#58525a']")
sub('let d=near(x,z,coast);let bottom','let d=near(x,z,coast);if(d<1.8)continue;let bottom')
sub('let top=H(x,z)-.36;box(x,(top+bottom)','let top=min(...[-1,0,1].flatMap(dx=>[-1,0,1].map(dz=>H(x+dx,z+dz))))-.73;box(x,(top+bottom)')
sub("['#58545b','#615658','#625c60','#6c615e']","['#3a4550','#504a4d','#55575b','#4d5155']")
sub("elev=.449+.025*cos(a)","elev=.552+.022*cos(a)")
sub("rotor.rotation.z=a/36","rotor.rotation.z=a/6")
sub("put('box',12.65*cos(mid)","put('box',12.65*cos(mid)")
sub("vec3(.69,.79,.84),vec3(1.,.826,.65)","vec3(.53,.68,.76),vec3(1.,.78,.57)")
sub("vec3(.63,.817,.884)","vec3(.46,.73,.845)")
sub("vec3(.26,.54,.73)","vec3(.145,.36,.61)")
sub('float curve=.80+.34*(v.x-.5)-.23*(v.x-.58)*(v.x-.58)','float curve=.87+.40*(v.x-.5)-.64*(v.x-.58)*(v.x-.58)')
sub('float sx=.215;float cy=.80+.34*(sx-.5)-.23*(sx-.58)*(sx-.58)','float sx=.27;float cy=.87+.40*(sx-.5)-.64*(sx-.58)*(sx-.58)')
sub('float ang=-.27','float ang=-.39')
sub("vec2(.781,.825)","vec2(.795,.882)")
sub('float mr=.054','float mr=.044')
sub('gl_FragColor=vec4(pow(max(c,0.),vec3(2.2)),1.);','gl_FragColor=vec4(pow(max(c,0.),vec3(2.42))*.89,1.);')
sub('vec2 mp=(v-', '''// Soft cloud banks viewed from above. Each bank has a sunlit ridge and cool self-shadow.
for(int j=0;j<4;j++){float k=float(j);vec2 q=vec2(v.x*10.5+k*17.,v.y*31.+k*7.);
float ridge=.247-.060*k+.076*fb(vec2(v.x*(9.+3.*k)+37.*k,k+.8))+.052*fb(vec2(v.x*29.+k*21.,2.))+.018*abs(sin(v.x*90.+k));
float d=ridge-v.y;float mask=smoothstep(-.004,.011,d);float n=fb(q*.67)+.28*fb(q*2.4);
float light=clamp(.6+.28*exp(-max(0.,d)*39.)+.96*(n-.57),0.,1.);vec3 shade=mix(vec3(.46,.62,.73),vec3(1.,.911,.782),light);c=mix(c,shade,mask*(.38+.13*k));}
float sunspot=length((v-vec2(.052,.416))*vec2(A,1.));c+=vec3(.17,.104,.037)*exp(-sunspot*9.);c=mix(c,vec3(1.,.961,.827),.65*(1.-smoothstep(.017,.021,sunspot)));
vec2 mp=(v-''')
sub('(.25+4*f)*cos(3*b)','(.25+4*f)*cos(3*b)')
sub('(q-1)*30','(q-1)*23')
sub("const ledgeRock=", "const ledgeRock=")
at='function vine(x,y,z,depth)'
sub(at,'''function darkBasalt(x,y,z,w,h){put('hex',x,y,z,w,h,w*.84,pick(['#344353','#4c5059','#58616a','#454752']),'solid',0,.18)}
'''+at)
at='function crystal(x,y,z,size)'
sub(at,'''// Columnar basalt breaks through the lower sedimentary beds in tapering hanging buttresses.
for(let t of tiles){if(!t.edge)continue;let {x,z,h,i,j}=t;let g=1.7+.8*sin(x*.23+z*.44);let n=1+Math.round(2*(.5+.5*sin(x*.78+z*.59)));for(let k=0;k<n;k++){let xx=x+range(-.47,.47),zz=z+range(-.42,.42),len=range(2,4)+g;darkBasalt(xx,-6.1-len*.46,zz,range(.52,1.11),len);
 if(k===1){put('cone',xx,-6.1-len-.6,zz,.66,2.1,.66,'#3c4950','solid',PI)}}}
for(let i=0;i<6;i++){let along=[.557,.603,.669,.735,.83,.912][i];for(let k=0;k<22;k++){let f=along+(k-11)*.00095,idx=Math.floor(f*(coast.length-1)),p=coast[idx].clone().lerp(coast[idx+1],f*(coast.length-1)-idx);let dir=coast[idx+1].clone().sub(coast[idx]).normalize(),outside=V(dir.z,0,-dir.x);p.addScaledVector(outside,.75);let yy=-2.55+.23*sin(k*.66+i);box(p.x,yy,p.z,.56,.077,.44,bright('#42ece9',2.8),'glow');if(k%5===1)rod(p.x,yy,p.z,p.x+.22,yy-.37,p.z+.12,.071,bright('#4aede1',2.7),'glow')}}
function shard(x,y,z,h,r,lean,az){let g=newGroup();g.position.set(x,y,z);g.rotation.set(lean*.35,az,lean);let p=[],c=[],idx=[];for(let j=0;j<4;j++){let ry=[.055,.85,1,.02][j],yy=[-.59,-.23,.27,.54][j]*h;for(let k=0;k<6;k++){let a=k*TAU/6;p.push(cos(a)*r*ry,yy,sin(a)*r*ry);let cl=col(['#aefaff','#d2ffff','#8ce4f0','#e4fff9','#9ed4e6','#f2fff8'][k]).multiplyScalar(j===0?2.05:j===2?1.45:1.15);c.push(cl.r,cl.g,cl.b)}}for(let j=0;j<3;j++)for(let k=0;k<6;k++){let a=j*6+k,b=j*6+(k+1)%6;idx.push(a,a+6,b,b,a+6,b+6)}let geo=new T.BufferGeometry;geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();let m=mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),g);inGroup(g,()=>{for(let j=0;j<6;j++){let a=j*TAU/6;line([V(0,-.59*h,0),V(cos(a)*r*.85,-.23*h,sin(a)*r*.85),V(cos(a)*r,.27*h,sin(a)*r),V(0,.54*h,0)],.046,bright('#edfffc',2.8),'glow')}})}
for(let [x,y,z,h,r] of [[-31,-8.9,16.4,9.3,1.42],[-6.8,-10.1,21.8,14.5,1.93],[31.7,-8.9,18.9,10.2,1.55],[49.4,-6.9,8.2,6.6,1]]){shard(x,y,z,h,r,-.19,.24);shard(x+1.4,y+1.5,z-.1,h*.54,r*.62,.32,1.2);shard(x-1.24,y+1.15,z+.18,h*.60,r*.55,-.43,.3)}
'''+at)
sub("for(let j=0;j<12;j++){let q=j*TAU/12;", """cylinder(xx,level-.42,zz,r*1.48,.63,'#327574','metal');cylinder(xx,level-.77,zz,r*1.55,.115,ivory);for(let k=0;k<16;k++){let q=k*TAU/16;put('box',xx+.744*r*cos(q),level-.45,zz+.744*r*sin(q),.085,.51,.08,k%3?ivory:gold,'metal',0,-q)}
 for(let j=0;j<12;j++){let q=j*TAU/12;""")
sub('if(type===\'redwood\')box','if(type===\'redwood\')put(\'cone\',x,yy+s*.11,z,w*.98,s*.38,w*.94,pick(leaf));if(type===\'redwood\')box')
sub('if(i%3===0){for(let j=-2;', """let cc=mid+.057;put('box',12.55*cos(cc),12.55*sin(cc),.947,.065,1.32,.092,'#c4ab74','metal',0,0,cc-PI/2);if(i%6===0){put('box',13.57*cos(mid),13.57*sin(mid),.07,.61,.47,1.95,gold,'metal',0,0,mid-PI/2);put('gem',13.63*cos(mid),13.63*sin(mid),1.12,.35,.4,.31,bright('#71e9db',2.7),'glow',0,0,mid)}
 if(i%3===0){for(let j=-2;""")
sub("const core=newGroup(steward);","const core=newGroup(steward);")
sub("25+mix(l.x,r.x,w)","28+mix(l.x,r.x,w)")
sub("[16,20,16][i]","[16,17,16][i]")
sub("[-53,20,53][i]","[-53,13,53][i]")
p.write_text(s,encoding='utf-8')

