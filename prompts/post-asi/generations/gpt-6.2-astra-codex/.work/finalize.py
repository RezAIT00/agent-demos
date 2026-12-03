from pathlib import Path
p=Path(__file__).resolve().parent.parent/'post-asi.html';s=p.read_text()
s=s.replace("for(let k=0;k<3;k++){let a=TAU*k/3;line([V(-3+4.3", """for(let r of [1.15,2.97,4.65])loop(-3,daisY+.034,-7,r,r<2?.12:.063,r<2?bright('#9cefe2',1.7):gold,r<2?'glow':'metal');
 cylinder(-3,daisY+.14,-7,2.12,.25,ivory);cylinder(-3,daisY+.29,-7,1.68,.07,'#64bdb5','water');
 for(let i=0;i<48;i++){let a=TAU*i/48;rod(-3+4.43*cos(a),daisY+.038,-7+4.43*sin(a),-3+4.64*cos(a),daisY+.038,-7+4.64*sin(a),.037,brass)}
 for(let i=0;i<24;i++){let a=TAU*i/24+.24;person(-3+3.93*cos(a),daisY+.033,-7+3.93*sin(a),.61,i%8===0)}
 for(let k=0;k<3;k++){let a=TAU*k/3;line([V(-3+4.3""")
s=s.replace('for(let a of [-1,1]){for(let b of [-1,1])box(a*.44*s,.4*s,b*.25*s,.27*s,.8*s,.25*s,\'#77503b\');',"""for(let a of [-1,1]){for(let b of [-1,1]){let leg=newGroup(g);leg.position.set(a*.44*s,.76*s,b*.25*s);inGroup(leg,()=>box(0,-.36*s,0,.27*s,.8*s,.25*s,'#77503b'));anim.push(t=>leg.rotation.z=.105*a*b*sin(4*t+phase))}""")
s=s.replace('for(let i=0;i<21;i++){let g=newGroup();',"""for(let k=0;k<2;k++){let g=newGroup(),xx=x-2.34+k*5.63,h=7.8-k*.92,zz=z-1.89+k*.52;inGroup(g,()=>{box(0,0,0,.43,.28,.4,gold);rod(0,-.09,0,0,-1.38,0,.049,navy);box(0,-1.4,0,.53,.17,.51,ivory);box(0,-1.68,0,.45,.42,.45,mint)});anim.push(a=>{g.position.set(xx+(k?-1:1)*(1.55+1.02*sin(a*2+k)),y+h-.1,zz);g.scale.y=1+.21*sin(a*2+k+.6)})}
 for(let i=0;i<21;i++){let g=newGroup();""")
s=s.replace("function dodo(x,y,z,s)","""function dodo(x,y,z,s)""")
s=s.replace("for(let j=0;j<23;j++){let x=range(25.4", """// Blankets, refreshments and service robots on the common lawn.
for(let [x,z] of [[-12.8,11.7],[-9.6,18.8],[14.4,9.2],[26.1,1.9],[36.1,6.1],[-23.8,3.6]]){let y=H(x,z);box(x,y+.035,z,1.38,.051,.94,pick([rose,mint,'#d7a85c']));for(let j of [-1,1]){box(x+j*.43,y+.069,z,.075,.02,.91,ivory);person(x+j*.48,y+.08,z+.55,.66)}cylinder(x,y+.12,z,.36,.1,ivory);box(x+.11,y+.21,z,.15,.15,.15,'#dd8f4b');person(x+1.24,H(x+1.24,z),z,.82,true);box(x+1.39,y+.52,z+.12,.39,.069,.28,brass)}
for(let j=0;j<23;j++){let x=range(25.4""")
s=s.replace("box(1.03,y+.5,-.16,.17,.54,.18,'#8d6449');person", """box(1.03,y+.5,-.16,.17,.54,.18,'#8d6449');for(let k of [-1,1])line([V(.9,y+.63,-.19+k*.23),V(1.16,y+.45,-.19+k*.24),V(1.29,y+.53,-.19+k*.25)],.065,ivory);person""")
s=s.replace("let start=performance.now();function tick(n){renderAt((n-start)*.001);requestAnimationFrame(tick)}","let start=performance.now(),last=-1;function tick(n){let frame=Math.floor((n-start)*.03);if(frame!==last){renderAt((frame%480)/30);last=frame}requestAnimationFrame(tick)}")
# Keep the launch rail and the mountain materials visibly separate in the long shot.
s=s.replace("bright('#f8df9a',1.7)","bright('#ffeba9',2.2)")
p.write_text(s,encoding='utf-8')
p=p.parent/'.work'/'capture.cjs';s=p.read_text(encoding='utf-8-sig').replace('video?2880:1600','video?3840:1600').replace('video?1620:900','video?2160:900')
p.write_text(s,encoding='utf-8')

