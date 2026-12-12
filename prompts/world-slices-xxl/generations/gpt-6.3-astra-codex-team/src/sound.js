// The Great Turn • "Two in the Glass".
// This entire function travels to a worker via Function#toString. Nothing in the
// synthesis or the score depends on frame order, playback rate or main-thread RNG.
function score(mode){
 const field=mode==='field',vertical=mode==='vertical',sr=field?24000:48000,N=sr*(vertical?24:192)
 const L=new Float32Array(N),R=field?null:new Float32Array(N),hall=field?null:new Float32Array(N)
 const {PI,abs,min,max,sin,cos,exp,sqrt,round}=Math, tau=2*PI, step=65536/sr
 const sat=x=>max(0,min(1,x)), smooth=x=>x*x*(3-2*x)
 const hz=n=>440*2**((n-69)/12), midi=f=>69+12*Math.log2(f/440)
 let seed=0x47ea2a1
 function random(){
   seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
   return (seed>>>0)/4294967296
 }
 const jitter=()=>random()*2-1
 const sine=new Float32Array(65536)
 for(let i=0;i<65536;i++)sine[i]=sin(i*tau/65536)
 function osc(p){return sine[p&65535]}
 // Equal power at centre, gentle shadow at the far ear. Motion is specified
 // separately for each physical source, including each string in the Turn.
 function mix(i,x,p,send){
   if(field){L[i]+=x;return}
   p*=1.53-.57*p*p
   let middle=x*(.707107-.211*p*p),side=x*.491*p
   L[i]+=middle-side;R[i]+=middle+side;hall[i]+=x*send
 }
 // Band-limited turbulence. Two low-pass poles, a low cut, and an independent
 // slow pressure fluctuation. Gain is compensated for the width of the band.
 function air(t,d,g,p,lo,hi,peak=.32,to=p,send=.12){
   let j=round(t*sr),len=round(d*sr),end=min(j+len,N)
   let a=1-exp(-tau*hi/sr),b=1-exp(-tau*lo/sr),u=0,v=0,w=0
   let gain=g*1.55/sqrt(a),di=1/len,da=di/peak,dr=di/(1-peak),dp=to-p
   let phase=random()*65536,speed=step*(1.7+random()*5.8)
   for(let i=j;i<end;i++){
     u+=a*(jitter()-u);v+=a*(u-v);w+=b*(v-w)
     let k=i-j,r=k*di,amp=smooth(min(k*da,(len-k)*dr))
     phase+=speed
     mix(i,(v-w)*gain*amp*(.87+.13*osc(phase)),p+dp*r,send)
   }
 }
 // Each voice morphs from the softer to the brighter spectrum with pressure.
 // The second course has its own tuning, attack phase and bow speed.
 function spectrum(partials){
   let table=new Float32Array(65536)
   for(let h=1;h<=partials.length;h++){
     let phase=(h*h*1867)&65535
     for(let i=0;i<65536;i++)table[i]+=partials[h-1]*osc(h*i+phase)
   }
   return table
 }
 const voices={
   // high partials, rise, fall, delayed vibrato, second course, breath/rosin
   bow:   [[.87,.46,.29,.20,.13,.16,.082,.063,.055,.045,.02,.021],.15,.31,.0045,.26,.047],
   viola: [[.85,.59,.34,.17,.20,.10,.063,.09,.032,.02],.29,.51,.0031,.31,.035],
   cello: [[.94,.59,.32,.23,.16,.065,.082,.04,.03],.33,.55,.0024,.24,.025],
   horn:  [[.94,.54,.26,.134,.066,.025,.012],.51,.69,.0018,.19,.02],
   reed:  [[.96,.19,.27,.056,.09,.02,.016],.10,.29,.0028,.066,.098],
   flute: [[.97,.22,.07,.03,.015],.089,.24,.0037,.055,.18],
   whale: [[.93,.42,.11,.104,.04],.48,.94,.033,.089,.016],
   stone: [[.92,.76,.34,.22,.18,.15,.092,.036,.038,.03],.65,1.14,.011,.44,.08],
   calf:  [[.94,.24,.083,.03],.16,.45,.008,.08,.34],
   glass: [[.89,.21,.11,.06,.06],.03,.056,.018,.035,.16],
 }
 function sing(t,d,n,g,p,voice='bow',bend=0,to=p,send=.32){
   const spec=voices[voice], [,rise,fall,shake,second,grain]=spec
   const wave=spec[7]||(spec[7]=spectrum(spec[0]))
   let j=round(t*sr),len=round(d*sr),end=min(N,j+len),di=1/len
   let da=1/min(len*.36,sr*rise),dr=1/min(len*.48,sr*fall)
   let slow=voice==='whale'||voice==='stone', rub=voice==='glass'
   let pitch=hz(n)*step,drift=step*(slow?.38+random()*.31:rub?16:4.75+random()*1.1)
   let detune=1+(random()>.5?1:-1)*(.0023+.0017*random())
   let a=random()*65536,b=random()*65536,v=random()*65536,q=random()*65536
   let offset=2**(bend/12)-1,glide=1/(min(slow?d*.88:.58,d*.64)*sr)
   let z=0,low=0,noiseRate=slow?.045:.29,dp=to-p
   for(let i=j;i<end;i++){
     let k=i-j,u=k*di,rise=sat(k*da),amp=smooth(min(rise,(len-k)*dr))
     v+=drift;q+=.273*drift
     let vibrato=osc(v),pressure=.83+.11*osc(q)+.055*vibrato
     let slide=1-sat(k*glide)
     z+=noiseRate*(jitter()-z);low+=noiseRate*.28*(z-low)
     let rate=pitch*(1+shake*(vibrato*rise+.32*osc(q)) + offset*slide*slide + (rub?.047:.0018)*low)
     a+=rate;b+=rate*(detune+.0009*osc(v+12469))
     let color=amp*(.63+.27*pressure)
     let s=osc(a)*(1-color)+wave[a&65535]*color+second*wave[b&65535]
     s+=grain*(z-low)*(3.6-1.9*rise)
     mix(i,g*amp*pressure*s,p+dp*smooth(u),send)
   }
 }
 // Inharmonic modes. The four upper resonances decay independently from the
 // fundamental. Wood, taut wire and bronze each get a different contact sound.
 const struck={
   // mode ratios, relative levels, attack (s), fundamental decay, contact band
   felt:  [[2.002,3.007,4.012,6.031],[.48,.31,.16,.086],.008,3.6,1330],
   gut:   [[2.001,3.003,4.016,5.034],[.36,.23,.19,.092],.004,4.4,2800],
   wire:  [[2.008,3.026,5.091,7.164],[.41,.28,.21,.12],.021,3.1,3800],
   bell:  [[1.497,2.012,2.405,3.029],[.29,.48,.21,.14],.011,3.7,1600],
   wheel: [[1.996,3.187,5.01,7.158],[.67,.31,.38,.18],.002,5.2,3250],
   knock: [[1.62,2.738,4.15,5.81],[.39,.63,.26,.18],.0017,6.8,1850],
   drop:  [[2.01,2.927,3.846,4.89],[.22,.15,.072,.06],.0017,5.4,5100],
 }
 function strike(t,d,n,g,p,type='felt',slide=0,send=.31){
   let [h,level,att,decay,cut]=struck[type],[h2,h3,h4,h5]=h,[l2,l3,l4,l5]=level
   let j=round(t*sr),len=round(d*sr),end=min(N,j+len),speed=hz(n)*step
   let da=1/min(sr*att,len*.16),dr=6/len,di=1/len
   let env=1,high=1,fall=exp(-decay*di),fast=exp(-decay*2.22*di),z=0,phase=random()*65536
   let brightness=1-exp(-tau*cut/sr),attack=type==='wheel'||type==='knock'?.63:.22
   for(let i=j;i<end;i++){
     let k=i-j,u=k*di
     phase+=speed*(1+slide*u)
     z+=brightness*(jitter()-z)
     let body=osc(phase)+env*(l2*osc(phase*h2)+l3*osc(phase*h3))
     let edge=l4*osc(phase*h4)+l5*osc(phase*h5)+attack*z
     let s=g*env*min(1,k*da,(len-k)*dr)*(body+high*edge)
     mix(i,s,p,send)
     env*=fall;high*=fast
   }
 }
 // Concrete and timber reflections are sparse, distinct from the long natural
 // decay sent to the open-air reverb: [time after direct, gain, bearing].
 function tick(t,f,g,p,d=.16,echo=[],type='knock',slide=-.08){
   strike(t,d,midi(f),g,p,type,slide,.13)
   for(const [delay,a,q] of echo)strike(t+delay,d*1.32,midi(f),g*a,q,type,slide,.27)
 }
 const chamber=[[.051,.37,-.63],[.089,.23,.79],[.159,.15,-.24],[.207,.11,.48]]
 const cabin=[[.007,.27,-.32],[.012,.23,.61],[.024,.16,-.62]]
 const bridge=[[.029,.45,.67],[.063,.28,-.48],[.113,.17,.38]]
 const canyon=[[.23,.36,-.74],[.47,.19,.7],[.746,.15,-.2]]
 function spray(t,d,g,p,to,count,echo=[]){
   air(t,d,g,p,390,5900,.22,to)
   for(let k=0;k<count;k++){
     let u=random(),s=p+(to-p)*u
     tick(t+d*u,395+random()*1130,g*(.24+.42*random())*(1.1-u*.82),
          s+jitter()*.13,.035+random()*.072,echo,'drop',.18+.93*random())
   }
 }
 function wash(t,d,g,p,to){
   air(t,d,g,p,55,575,.37,to,.18)
   air(t+d*.14,d*.92,g*.6,p,320,2600,.26,to,.23)
   spray(t+d*.22,d*.64,g*.33,p,to,15)
 }
 function wind(t,d,g){
   air(t,d,g,-.83,42,540,.29,-.47)
   air(t+.09,d*.97,g,.75,49,390,.59,.49)
   air(t+.33,d*.88,g*.34,.61,550,4900,.54,-.38)
 }
 function breath(t,d,g,p,to){
   air(t,d*.36,g*.92,p,90,1280,.16,to,.073)
   air(t+.02,d,g*.69,p,260,2450,.24,to,.13)
   air(t+d*.17,d*.77,g*.41,p,700,6100,.15,to,.1)
   air(t+d*.25,d*.83,g*.83,p,26,365,.16,to,.17)
 }
 function finger(t,d,g,p,to,bend){
   // The wet stick-slip is intermittent. A tiny second impulse follows release.
   sing(t,d,77+jitter()*2,g,p,'glass',bend,to,.029)
   air(t-.012,d*1.02,g*.78,p,650,4500,.41,to,.028)
   for(let j=0;j<d;j+=.016+random()*.027)
     tick(t+j,860+random()*380,g*(.13+.28*random()),p+(to-p)*j/d,.021,[],'drop',.22)
   tick(t+d+.013,1480,g*.28,to,.047,[],'drop',.67)
 }
 function joint(t,n,g,p,inside=false){
   strike(t,.38,n,g,p,'wheel',-.018,.09)
   tick(t+.024,86,g*.48,-.21,.19,inside?cabin:bridge)
   air(t,.102,g*.75,p,inside?215:410,inside?1380:4860,.054,-p,.047)
   tick(t+.078,inside?269:425,g*.22,-p,.085,inside?cabin:[])
 }
 function compartment(t,d,g){
   air(t,d,g,-.41,30,192,.28,.09,.071)
   air(t,d,g*.52,.69,74,380,.48,.32,.04)
   for(let k=.06;k<d-.2;k+=.12+random()*.32){
     let vol=g*(.07+random()*.11)
     tick(t+k,298+random()*180,vol,.57,.083,cabin)
     tick(t+k+.028,380+random()*190,vol*.67,.43,.067)
   }
 }
 const tune=[62,57,64,66], joints=[0,.3125,.9791667,1.5416667]
 function phrase(t,scale,g,p,voice,shift=0,to=p){
   for(let i=0;i<4;i++){
     let start=t+joints[i]*scale, n=tune[i]+shift,amp=g*[1,.77,.88,1.04][i]
     let pan=p+(to-p)*i/3
     if(voice==='wheel')joint(start,n,amp,pan,i>1)
     else if(struck[voice])strike(start,scale*(i===3?1.63:1.09),n,amp,pan,voice)
     else sing(start,[.51,.89,.8,1.19][i]*scale,n,amp,pan,voice,i===2?-.29:-.085,pan+.05)
   }
 }
 // Chord cells are open fifths with independent inner lines. The first three
 // notes move underneath the melody, which often anticipates the next harmony.
 const D=[38,45,54,64], Bm=[35,42,50,61], G=[31,43,54,59], A=[33,45,52,62]
 const Em=[40,47,55,62], Fs=[30,42,52,57], Gm=[31,43,58,64], C=[36,43,52,59]
 const Df=[30,45,50,62], Bb=[34,41,50,57], Am=[33,40,55,60], E=[40,47,56,61]
 const Asus=[33,40,50,59], F=[29,41,52,57], Dm=[38,45,53,60]
 function harmony(t,d,chord,g,spread=.65){
   for(let k=0;k<4;k++){
     let delay=[0,.154,.09,.304][k]+jitter()*.035
     sing(t+delay,d-delay,chord[k],g*[.137,.079,.063,.044][k],
          spread*[-.13,.55,-.73,.85][k],['cello','horn','viola','bow'][k])
   }
 }
 // Six eighths per two seconds, displaced attacks and held notes across bars.
 function line(t,voice,g,p,events){
   for(let [beat,n,d=5,v=1,bend=0] of events){
     let start=t+beat/3+jitter()*.012,pan=p+jitter()*.104
     if(struck[voice])strike(start,d/3,n,v*g,pan,voice,bend)
     else sing(start,d/3,n,v*g,pan,voice,bend,pan+.04)
   }
 }
 function bed(t,c1,c2,dyn=1){
   harmony(t-.39,4.72,c1,dyn)
   harmony(t+3.38,4.88,c2,dyn*.94)
 }
 function startTrain(short){
   // Rail whine falls away behind the window at 0.74 and rushes back at 2.5.
   phrase(.042,1,.217,-.43,'wheel',-12,.03)
   air(0,.93,.18,-.58,48,550,.17,.11)
   air(0,.8,.081,.5,980,5600,.12,-.68)
   sing(.012,.75,78,.039,.64,'glass',2.53,-.67,.11)
   compartment(.5,2.27,.113)
   if(!short){
     finger(.85,.28,.034,-.29,-.13,-2.8)
     finger(1.31,.39,.047,-.11,.11,4.8)
     finger(1.91,.23,.036,.12,.21,-3.3)
   }
   air(2.24,1.81,.142,.11,51,715,.39,-.8)
   air(2.51,1.23,.078,.82,790,4650,.43,-.79)
   sing(2.55,1.19,74,.034,.82,'bow',2.39,-.69,.21)
   phrase(2.48,1.07,.136,.24,'wheel',-12,-.69)
   // A catenary pole, followed by the large underwater voice across the cut.
   air(3.249,.21,.125,.9,120,1680,.35,-.9)
   wind(.03,5.99,.072)
   sing(3.41,short?2.96:4.42,45,.082,.48,'whale',3.2,-.13,.47)
 }
 function windowEnd(t,short){
   // t is the camera's arrival (186 or 18). The second drawing starts at
   // t+2.04, finishes at t+5.31 and gets its eye at +5.58. Leave the lift bare.
   compartment(t-.43,6.39,.073)
   sing(t-.35,5.94,38,.066,-.17,'cello')
   sing(t+.14,5.53,57,.042,.31,'viola')
   if(short)strike(t+.04,3.76,50,.112,-.49,'felt')
   breath(t+.015,1.08,.078,-.57,-.19)
   for(let i=0;i<2;i++)joint(t+.448+joints[i]*2.08,tune[i]-12,[.197,.163][i],-.35+i*.13,true)
   tick(t+1.827,986,.045,.1,.136,cabin,'drop',.64)
   // The pitch is in the much smaller exhalation. Match the train's metre.
   for(let i=2;i<4;i++){
     let q=t+.448+joints[i]*2.08
     breath(q-.051,i===2?.69:1.14,i===2?.084:.065,.14,.32)
     sing(q,i===2?1.26:1.86,tune[i],i===2?.094:.109,.14,'calf',i===2?-.95:.72,.31,.16)
   }
   finger(t+2.07,.22,.037,-.08,.06,-5.24)
   finger(t+2.89,.39,.042,.08,.29,3.3)
   finger(t+3.56,.14,.024,.34,.29,-2.8)
   finger(t+4.21,.276,.039,.28,.13,-4.1)
   finger(t+4.89,.319,.034,.13,-.04,2.4)
   tick(t+5.58,885,.052,-.03,.086,cabin,'drop',.51)
   air(t+5.63,.17,.024,-.02,240,2500,.27,.12,.018)
 }
 function eclipse(t,short){
   // 98..104 or 12..18. After the last strand dies, a single breath, the
   // surface drawing shut, then the mother and delayed answer through the ring.
   wind(t-.53,1.75,.057)
   air(t+.36,1.28,.061,.55,65,700,.49,-.32)
   breath(t+1.39,.96,.182,-.15,.23)
   air(t+2.19,.95,.126,-.39,74,718,.64,.17)
   spray(t+2.49,.58,.083,-.18,.44,32)
   for(let k=0;k<7;k++)tick(t+2.604+k*.039,382-k*39,.074+k*.005,.05+k*.034,.138,[],'drop',-.47)
   // The fluke crosses at t+3.12. Leave a little air before the lowest voices.
   let end=short?5.99:7.36
   air(t+3.09,end-3.09,.132,-.72,29,203,.41,.6,.46)
   air(t+3.36,end-3.36,.105,.68,60,346,.48,-.33,.36)
   for(let [dt,n,g,p,bend,to] of [[3.11,34,.162,-.21,3.6,.04],[3.44,41,.1,.56,-2.3,-.44],
        [3.66,46,.08,-.61,.87,-.2],[3.95,53,.072,.29,2.1,.71],[4.24,60,.079,-.46,-3.9,.21]]){
     sing(t+dt,end-dt,n,g,p,'whale',bend,to,.57)
   }
   spray(t+4.17,.73,.068,-.66,.12,24)
   air(t+4.67,short?1.24:2.35,.085,-.36,115,1810,.43,.7)
 }

 function turn(t,short){
   // The eight voices leave a narrow central image and move to their own
   // positions. A new articulation in each part carries the clockwise ripple.
   const voices=['cello','bow','reed','horn','viola','flute','viola','bow']
   const near=[38,57,64,45,50,69,54,62],far=[34,53,62,41,50,69,57,65]
   for(let k=0;k<8;k++){
     let p=(k-3.5)/3.87,g=[.131,.081,.05,.096,.079,.044,.063,.066][k]
     let start=t+k*(short?.091:.269),pivot=t+(short?3.05:11.71)+k*(short?.075:.236)
     let stop=t+(short?6.31:21.86)-k*(short?.03:.094)
     sing(start,pivot-start+(short?.28:.81),near[k],g,p*.08,voices[k],-.15,p*.86,.25)
     sing(pivot-.19,stop-pivot,far[k],g*1.06,p*.77,voices[k],-.28,p,.33)
     let rock=t+(short?.13:1.76)*k
     sing(rock,short?2.37:5.9,26+[0,7,12,2,7,10,5,7][k],.074,.02,'stone',1.63,p*.87,.36)
     air(rock,short?2.69:5.7,.081,0,25,191,.59,p,.37)
     for(let j=0;j<9;j++){
       let u=random()
       tick(rock+u*(short?1.67:3.54),63+random()*220,.024+random()*.019,p*u,.163,[],'knock',-.43)
     }
   }
   if(short){
     wind(t,6,.081)
     phrase(t+.49,1.63,.151,-.45,'wire',0,.41)
     sing(t+3.42,2.62,29,.114,-.12,'stone',1.5,.05)
     air(t+4.95,1.11,.104,.78,163,3250,.66,-.66)
     return
   }
   wind(t-.6,12.2,.082)
   wind(t+10.22,11.46,.106)
   line(t,'felt',.13,-.21,[[2,50,11],[6,45,8,.76],[12,52,10],[17,54,12],[24,57,9,.74],[30,62,7,.56]])
   line(t+8,'bow',.078,.18,[[.2,66,6],[4.8,64,6,.81],[9,62,12],[19,60,9],[26,57,10,.76]])
   // The platform is quiet. Wingbeats cross above a distant resonating line.
   for(let k=0;k<11;k++){
     let p=.62-.124*k
     air(t+14.76+k*.186,.32,.054,p,160,1680,.28,p-.16)
   }
   sing(t+14.43,4.61,29,.128,-.13,'stone',2.3,.19)
   strike(t+15.51,4.62,53,.126,.46,'wire')
   strike(t+17.24,4.37,57,.084,-.46,'wire')
   sing(t+17.66,4.29,36,.094,.39,'horn',-.3,-.11)
 }
 function dawn(){
   // The same fan now contracts in the opposite register. Warm light starts
   // in a single viola and spreads out to the largest ensemble of the film.
   sing(103.92,4.16,53,.061,-.09,'viola',-.12)
   harmony(104.62,5.81,Bb,.61,.9)
   harmony(109.01,4.68,F,.87,.85)
   harmony(112.73,4.76,C,1.09,.72)
   harmony(116.38,3.61,Asus,1.16,.64)
   harmony(119.11,5.07,D,1.24,.59)
   for(let k=0;k<8;k++){
     let a=106+k*1.59,pan=(k-3.5)/4
     sing(a,5.17,[41,50,57,60,52,55,50,57][k],.063,pan,k%2?'bow':'horn',.13,pan*.15)
     strike(a+.48,2.89,[53,62,69,72,64,67,62,69][k],.073,-pan,'felt')
   }
   wind(105.4,9.23,.068);wind(114.1,10.7,.079)
   line(105.6,'flute',.074,.13,[[1,62,7],[6,65,5,.84],[10,69,9],[17,67,6,.79],[21,64,8]])
   line(111.66,'viola',.09,-.26,[[1,60,7],[6,59,7],[11,55,6],[15,57,8],[21,61,6],[25,62,10]])
   phrase(115.97,2.05,.125,.31,'bow',12,-.14)
   sing(118.16,5.06,26,.092,0,'cello')
   line(119,'felt',.126,.19,[[0,50,10],[2,57,6,.71],[4.5,62,7,.68],[9,69,9,.61],[11,71,8,.55]])
 }
 function countryMusic(){
   // A • D major slowly acquires a flat sixth. The gaps in these lines are for
   // individual actions, with each transition beginning before the next face.
   bed(12,D,Bm,.91)
   phrase(12.29,2.13,.129,-.18,'bow',0,.14)
   line(16,'gut',.12,.28,[[0,54,6],[1.5,62,6,.81],[4,69,8,.68],[8,66,7,.69],[10,62,5,.6]])
   bed(20,G,Em,.83)
   line(19.82,'reed',.087,-.24,[[0,59,5],[4,62,6,.88,-.22],[8,66,4,.77],[11,64,7],[17,59,6,.8],[21,57,5,.69]])
   line(20,'gut',.142,.32,[[.1,47],[3,54,4,.78],[7,59],[10,55,6,.7],[12,47],[17,52],[18.7,55,5,.74],[21,59]])
   bed(28,Bm,Fs,.91)
   line(27.71,'horn',.109,.24,[[0,50,10],[8,49,7],[13,45,8],[20,52,8]])
   line(28.06,'bell',.089,-.26,[[0,62,11],[6,69,9,.56],[12,64,12,.86],[19,61,9,.73]])
   bed(36,G,Df,.98)
   line(35.87,'gut',.156,-.13,[[0,55],[2.5,62,5,.66],[4,59],[7,66],[9,62,4,.66],[12,54],[13.5,57,4,.76],[16,64],[20,62],[22,57,5,.61]])
   line(36.34,'flute',.074,.31,[[0,67,6],[4,71,4,.78],[7,69,4],[12,66,6],[17,64,8,.81]])
   bed(44,Em,A,.94)
   line(43.88,'cello',.129,-.07,[[0,52,8],[6,47,7],[12,50,9],[19,49,6],[23,45,7,.71]])
   line(45,'bow',.073,.26,[[0,64,5],[3,67,8],[11,69,8],[17,64,7,.7]])
   bed(52,D,Bm,.79)
   line(51.87,'gut',.119,-.21,[[0,57],[2,62,4,.71],[3,64],[4.5,66],[8,69,5,.76],[11,66],[14,62],[17.5,61],[21,57]])
   line(52.18,'flute',.076,.17,[[0,74,5],[4,69,8,.89],[10,66,6,.84],[15,64,6],[20,62,5,.69]])
   bed(60,G,A,.9)
   phrase(60.72,2.43,.192,-.69,'wire',0,.69)
   strike(66.21,2.96,57,.139,-.61,'wire')
   strike(66.49,3.12,69,.091,.61,'wire')
   bed(68,Bm,Asus,.98)
   line(67.82,'viola',.106,-.24,[[0,54,9],[7,59,8],[13,57,8],[19,52,6],[23,50,6,.8]])
   line(68,'felt',.128,.21,[[0,50],[3,57,5,.76],[6,62],[7.5,66,4,.58],[12,52],[16,59],[18,62,7,.7]])
   // B • begin on the unresolved ninth. A bridge note survives the entire
   // Turn in memory and becomes the open A the violinist is trying to tune.
   bed(124,Em,G,.89)
   line(123.74,'reed',.078,.21,[[0,64,6],[4.5,59,7],[10,62,6,.8],[15,67,7],[19,66,6,.82]])
   line(124.5,'felt',.127,-.3,[[1,55],[5,62,7,.85],[9,59],[13,54],[17,59],[20,62,8,.68]])
   bed(132,A,D,.79)
   strike(131.31,4.32,69,.084,-.63,'wire')
   sing(132.02,2.19,69,.095,.42,'bow',-.78,.13,.19)
   sing(133.93,1.04,69,.073,.11,'bow',.19,.07,.22)
   phrase(135.02,1.72,.107,.04,'bow',0,-.16)
   line(132.02,'felt',.114,-.27,[[0,45,7],[3,52,6,.8],[5,59,7,.7],[10,61],[13,50],[17,57],[20,62,7,.67]])
   bed(140,G,Gm,.84)
   line(139.77,'gut',.156,-.29,[[0,55],[2,59,4,.79],[5,62],[7,67,6,.78],[10,66],[12,64],[15,62,6,.77],[18,58],[22,55]])
   line(140.22,'reed',.072,.16,[[0,67,8],[6,69,5],[10,71,5],[14,70,6],[18,67,8,.74]])
   bed(148,Df,Bm,.86)
   line(147.56,'flute',.095,.22,[[0,66,7],[5,64,5,.86],[8,62,4],[11,57,5,.75],[16,59,6],[20,62,6],[24,66,5,.71]])
   line(148.15,'felt',.139,-.22,[[0,50],[3,57],[6,62],[9,54],[13,50],[15,57,5,.63],[21,54,7]])
   bed(156,Em,E,.95)
   line(155.86,'wire',.143,-.24,[[0,52,8],[3,59,6,.78],[6,62,8],[11,66],[13,64,7],[16,61],[18,59],[22,56]])
   line(156.23,'viola',.081,.17,[[0,55,8],[6,59,9],[13,56,8],[19,52,7,.72]])
   bed(164,Am,C,.81)
   line(163.86,'bell',.117,.21,[[0,57,7],[4,64,6,.84],[6,69,8,.62],[10,67,7],[13,64],[17,59,8],[21,55,7,.72]])
   line(164.39,'gut',.111,-.32,[[0,52],[2,57],[5,60],[9,55],[12,52],[15,55],[19,60],[21,64,6,.66]])
   bed(172,Dm,Asus,.84)
   line(171.86,'horn',.102,.18,[[0,57,10],[8,53,7],[14,52,8],[20,49,6,.75]])
   line(172,'bow',.079,-.27,[[0,65,8],[6,64,5],[10,62,8],[17,59,5],[21,61,7,.78]])
   harmony(179.41,6.62,D,.95)
   line(179.86,'felt',.146,.21,[[0,50,11],[2,57,8,.81],[5,64,8,.73],[8,66,8,.65],[12,62,9,.64]])
 }
 function boat(t,p,q,g=1){
   air(t,3.43,.093*g,p,42,388,.48,q)
   sing(t+.19,2.94,35,.062*g,p,'stone',1.57,q,.18)
   wash(t+.62,1.87,.123*g,p,q)
   tick(t+1.417,127,.14*g,.07,.34,bridge)
   tick(t+1.58,238,.078*g,.17,.18,bridge)
   spray(t+1.8,1.12,.069*g,.13,q,14)
 }
 function hoof(t,g,p,echo=[]){
   tick(t,123+jitter()*19,g,p,.15,echo)
   tick(t+.034,283+jitter()*31,g*.48,p+.03,.092)
   air(t,.186,g*.39,p,140,2670,.08)
 }
 function bird(t,f,g,p){
   sing(t,.147,midi(f),g,p,'flute',-4.61,p-.04,.22)
   sing(t+.18,.123,midi(f*.89),g*.75,p-.04,'flute',2.83,p-.061,.26)
 }
 function tyre(t,d,p,to){
   air(t,d,.113,p,135,950,.49,to)
   air(t+.17,d-.29,.055,p,1250,6200,.42,to)
   spray(t+.44,.55,.059,p*.36,to*.32,11)
 }
 function locationsA(){
   // Japan • a tiny resonant drain, wings and the passing wire under the bridge.
   air(11.54,3.85,.064,-.76,160,1640,.54,.48)
   for(let k=0;k<22;k++)tick(12.61+random()*1.72,470+random()*940,.035+random()*.017,-.47+jitter()*.097,.12,[],'drop',.62)
   tick(14.08,611,.053,.31,.13,bridge,'drop',.31)
   tick(14.618,397,.087,.29,.27,bridge,'drop',.43)
   spray(14.64,.34,.044,.36,.21,11)
   for(let k=0;k<4;k++)air(15.12+.23*k,.32,.061-k*.007,.24,270,2290,.27,.44)
   strike(16.46,2.62,69,.072,.53,'wire')
   air(16.4,.51,.091,.61,140,1470,.35,-.75)
   bird(17.24,1560,.029,-.53);bird(17.92,1750,.026,.47)
   // Egypt • canvas snaps into a tack, then a leak and the other keel.
   wash(19.19,4.72,.094,.64,-.35)
   air(21.74,1.97,.106,-.54,83,980,.45,.35)
   for(let k=0;k<5;k++)air(22.24+k*.178,.205,.063+jitter()*.017,-.36+k*.14,121,3100,.18)
   tick(22.86,178,.164,.07,.24,bridge)
   tick(22.94,347,.087,.18,.17)
   sing(23.02,.95,52,.054,.11,'viola',-2.1,.41,.21)
   tick(23.92,116,.111,.44,.24)
   spray(23.91,.52,.056,.42,.57,12)
   air(25.42,2.1,.105,.62,32,330,.44,-.67,.49)
   tick(26.037,985,.094,-.14,.162,chamber,'drop',.51)
   tick(26.679,734,.073,.23,.16,chamber,'drop',.61)
   tick(26.897,183,.101,.61,.46,chamber)
   // Iceland • trough, hiss above our head, darker behind the water, then steam.
   wash(27.27,3.16,.139,.67,-.35)
   bird(29.33,1060,.031,.51)
   air(29.29,3.24,.154,-.68,245,3620,.56,.02,.23)
   air(29.89,3.78,.166,.37,39,635,.43,-.46,.34)
   spray(30.57,1.13,.085,-.61,.31,37)
   air(31.28,2.21,.103,-.12,43,325,.42,.66,.46)
   breath(32.27,1.8,.138,-.19,.41)
   tick(34.51,78,.152,-.24,.41,chamber,'knock',.23)
   spray(34.58,1.03,.076,-.52,.69,24)
   // Rio • wet bus wheels, a hollow ball, net tension, the lift and the catch.
   tyre(35.46,1.97,-.74,.61)
   wash(36.47,3.57,.097,.62,.48)
   tick(37.406,192,.134,-.43,.197)
   air(37.63,.57,.065,-.21,180,2120,.61,.48)
   tick(38.146,134,.149,.43,.31,bridge)
   strike(38.171,.88,73,.049,.38,'wire',-.15)
   tick(38.786,172,.089,.07,.26)
   tick(39.29,179,.112,.37,.22)
   strike(39.322,1.41,62,.074,.43,'wire',-.04)
   sing(40.12,2.97,45,.069,-.51,'stone',-2.2,.51)
   tick(41.76,202,.092,-.43,.19,chamber)
   air(42.14,.625,.063,-.51,242,2200,.39,.52)
   tick(42.765,269,.091,.48,.143,chamber)
   // Arizona • a bridle, irregular pairs of hoofbeats and opposing falls.
   wind(43.46,5.16,.068)
   for(let [k,s] of [0,.164,.58,.731,1.242,1.461,1.929].entries()){
     hoof(45.39+s,.131-k*.007,-.37+.089*k,k===0||k===4?canyon:[])
   }
   strike(46.36,1.27,79,.047,-.21,'bell')
   wash(46.93,2.88,.145,-.71,.52)
   tick(47.55,152,.122,.1,.279,canyon)
   spray(47.58,.87,.097,-.62,.51,28)
   air(49.14,2.55,.158,-.74,111,3240,.51,.18,.37)
   air(49.48,2.29,.144,.72,90,1900,.38,-.13,.42)
   spray(50.56,.74,.081,-.38,.57,37)
   // Agra • cloth, thread, the quiet pool, then a stepwell with a hard return.
   bird(51.71,1430,.026,.13)
   air(52.57,2.91,.072,.37,239,3100,.59,-.34)
   for(let k=0;k<15;k++)air(53.92+random()*1.44,.124,.024,jitter()*.44,430,5490,.48)
   air(55.37,2.19,.061,-.53,160,1380,.41,.36)
   tick(54.48,797,.078,.06,.159,bridge,'drop',.76)
   for(let k=0;k<4;k++)tick(57.48+k*.367,197+jitter()*31,.092-k*.011,.31-k*.17,.127,chamber)
   tick(58.54,782,.106,-.21,.249,chamber,'drop',.6)
   // Sydney • hull and pile meet on the swell, rain beads run along a cable.
   boat(59.58,-.68,.46,1.06)
   wash(61.87,3.51,.139,-.44,.63)
   tick(63.607,104,.19,-.09,.342,bridge)
   sing(63.639,1.34,51,.071,-.19,'bow',-1.93,.11)
   spray(63.71,.69,.079,.14,-.5,19)
   for(let k=0;k<5;k++)tick(65.625+k*.082,123-k*5,.067,-.66+.28*k,.174,bridge)
   for(let k=0;k<9;k++)tick(66.15+k*.104,720+random()*441,.053,-.71+.163*k,.079,[],'drop',.66)
   // Mara • herd, slip, recovery, the muted stampede overhead and a burner.
   wind(67.52,5.74,.057)
   for(let k=0;k<40;k++)hoof(68.34+random()*3.89,.037+random()*.039,jitter()*.79)
   wash(68.87,2.96,.114,.35,-.42)
   hoof(70.08,.137,-.23);spray(70.31,.68,.107,-.22,.41,34);hoof(70.84,.117,.24)
   sing(71.14,.97,49,.063,-.19,'reed',-3.1,.39,.14)
   air(72.55,2.78,.161,.62,28,268,.54,-.46,.43)
   for(let k=0;k<17;k++)tick(72.955+random()*1.68,58+random()*48,.067,jitter()*.65,.31)
   air(74.32,1.91,.165,-.41,70,1540,.23,.35,.21)
   air(74.33,1.82,.086,-.19,517,4320,.22,.45)
 }
 function locationsB(){
   // British Columbia • propeller beating past, two breaths and salmon.
   wash(123.45,4.26,.105,.32,-.44)
   sing(124.54,4.43,40,.057,-.78,'stone',3.64,.77)
   air(124.76,3.56,.079,-.71,140,1540,.64,.83)
   breath(125.906,.71,.091,-.45,-.12)
   breath(126.766,.64,.132,-.18,.31)
   spray(127.36,.78,.068,-.27,.61,27)
   wash(128.83,2.79,.135,.61,-.32)
   for(let k=0;k<12;k++)tick(129.46+random()*1.54,52+random()*42,.091,jitter()*.62,.42)
   spray(130.31,.47,.089,-.55,.69,21)
   // Paris • wheels under the viaduct, wet tyres, ceramic contact and rebound.
   tyre(131.44,2.16,.72,-.59)
   for(let k=0;k<8;k++)tick(132.01+k*.197,103+k*2,.077,.71-k*.19,.168,bridge)
   air(133.45,3.82,.062,-.49,411,3790,.35,.39)
   tick(135.20,1034,.118,.19,.284,[],'bell',.003)
   tick(135.252,1677,.052,.14,.173,[],'bell')
   tick(135.329,481,.063,.09,.129)
   air(136.67,2.71,.079,.32,67,810,.31,-.49)
   // Xochimilco • the pole, second hull under the bridge, wings in the cenote.
   boat(139.29,.65,-.61,.85)
   tick(142.26,131,.132,-.24,.26,bridge)
   wash(142.21,2.69,.101,-.61,.76)
   tick(143.41,268,.083,-.11,.183,bridge)
   tick(145.57,794,.098,.29,.228,chamber,'drop',.52)
   air(145.72,1.71,.07,-.26,390,4100,.52,.24,.31)
   for(let k=0;k<97;k++){
     let u=random()
     air(145.89+u*1.42,.049+.076*random(),.014+random()*.017,jitter()*.77,510,4930,.4)
   }
   // Peru • a narrow stone channel, distant rail, and close humming wings.
   wind(147.53,7.8,.079)
   for(let k=0;k<16;k++)tick(149.54+2.23*random(),670+random()*735,.034,-.46+jitter()*.07,.088,[],'drop',.48)
   tick(151.34,325,.077,.29,.153,canyon)
   air(151.44,.97,.062,.44,97,2410,.45,-.4)
   for(let k=0;k<6;k++)tick(152.32+k*.327,131,.063-k*.004,-.14+k*.083,.169)
   bird(153.62,1720,.032,-.41);bird(154.48,1360,.023,.37)
   // Hong Kong • wet tyres, tram, a bucket of rain and ferry wash.
   tyre(155.37,2.17,-.75,.54)
   strike(157.33,1.78,76,.075,.43,'bell')
   strike(157.67,1.58,76,.061,.48,'bell')
   air(157.65,2.14,.082,.71,82,1030,.39,-.62)
   tick(159.12,226,.127,.38,.147,bridge)
   wash(159.16,1.07,.148,.51,-.11)
   spray(159.53,.71,.081,.39,-.37,41)
   boat(160.42,-.48,.71,.88)
   // Bali • gate dragging, surface patter, drops and the startled ducks.
   bird(163.65,1606,.029,-.45)
   air(165.24,1.68,.078,.16,160,1230,.42,-.28)
   sing(165.99,.73,56,.043,-.11,'glass',-3.49,.08)
   tick(166.53,162,.127,-.03,.24)
   wash(166.4,2.62,.118,-.08,.51)
   spray(166.71,1.28,.064,-.19,.47,32)
   for(let k=0;k<6;k++){
     let p=.54-k*.18
     sing(168.25+k*.18,.182,62+jitter()*3,.041,p,'reed',3.54,p-.08,.12)
     air(168.19+k*.18,.21,.054,p,320,2600,.35,p-.11)
   }
   bird(170.12,1270,.027,.38)
   // Lofoten • slow capstan, line under tension, ice and the two keels again.
   wind(171.23,6.23,.104)
   wash(172.18,3.68,.097,-.37,.55)
   for(let k=0;k<9;k++)tick(173.35+k*.149,191+k*6,.071,-.42+k*.066,.122)
   sing(173.76,1.16,52,.071,-.29,'bow',-4.23,.51)
   tick(174.69,137,.154,.32,.27,bridge)
   for(let k=0;k<13;k++)tick(174.79+random()*.45,450+random()*1060,.038,.18+jitter()*.23,.077)
   air(177.25,2.31,.11,-.55,29,360,.57,.61,.44)
   tick(178.31,183,.092,-.61,.46,chamber)
   tick(178.67,734,.079,-.23,.18,chamber,'drop',.61)
   // Venice • the distant bronze voice from the inverted skyline returns.
   strike(179.57,5.78,50,.166,.52,'bell')
   boat(180.32,.64,-.41,.93)
   wash(181.47,2.59,.091,-.55,.63)
   strike(182.06,4.57,57,.095,-.42,'bell')
   air(183.28,2.58,.157,-.71,31,593,.47,.23)
   air(183.6,1.76,.067,-.53,715,4230,.46,.17)
   joint(184.03,50,.123,-.52)
   joint(184.4,45,.099,-.32)
   compartment(184.71,2.01,.079)
 }
 if(field){
   // A compact, score-free bank for exploration. The otherwise empty middle
   // of this scratch bus holds one independent acoustic loop per cut.
   locationsA()
   locationsB()
   const loops=[]
   function loop(t,d,fade=.36){
     let start=round(t*sr),n=round((d-fade)*sr),cross=round(fade*sr)
     const data=L.slice(start,start+n)
     for(let i=0;i<cross;i++){
       let u=smooth(i/cross)
       data[i]=data[i]*sqrt(u)+L[start+n+i]*sqrt(1-u)
     }
     loops.push(data)
   }
   for(let i=0;i<16;i++)loop(i<8?11.62+8*i:123.62+8*(15-i),i===8?5.83:5.72)
   for(let k=0;k<8;k++){
     let t=76.4+5.81*k
     air(t,5.74,.087,0,37,390,.31)
     air(t+.28,5.25,.052,0,78,870,.67)
     if(k===0){wash(t+.39,3.39,.089,0,0);tick(t+4.12,181,.09,0,.18,bridge)}
     if(k===1){tick(t+1.21,887,.098,0,.23,chamber,'drop',.74);tick(t+3.56,133,.083,0,.4,chamber)}
     if(k===2){breath(t+1.39,1.87,.135,0,0);spray(t+3.05,1.26,.073,0,0,21)}
     if(k===3){sing(t+.43,3.79,46,.047,0,'stone',-1.7);tick(t+3.72,257,.093,0,.124,chamber)}
     if(k===4){wash(t+.1,4.6,.171,0,0);spray(t+1.32,3.97,.052,0,0,44)}
     if(k===5){tick(t+1.44,883,.089,0,.21,chamber,'drop',.69);air(t+2,2.89,.061,0,610,4570)}
     if(k===6){strike(t+.55,3.48,57,.123,0,'wire');strike(t+2.64,2.89,69,.077,0,'wire')}
     if(k===7){for(let j=0;j<28;j++)hoof(t+.24+5.12*random(),.067,0);spray(t+1.12,2.9,.061,0,0,31)}
     loop(t,5.78)
   }
   phrase(.2,1,.16,0,'wheel',-12)
   phrase(2.71,1.041,.142,0,'wheel',-12)
   air(0,5.17,.125,0,105,1530,.39)
   loop(0,5.24)
   compartment(5.42,5.53,.118)
   loop(5.42,5.57)
   sing(186,5.83,41,.093,0,'whale',3.14)
   sing(187.63,3.94,53,.076,0,'whale',-2.64)
   wash(186.28,4.93,.099,0,0)
   loop(186,5.94)
   return loops
 }
 if(vertical){
   // Four shots, arranged at native speed. Neither audio nor performance
   // envelopes are time-stretched to match the wide camera route.
   startTrain(true)
   harmony(.68,5.69,D,.82)
   phrase(1.91,1.47,.122,-.12,'bow',0,.16)
   strike(4.67,2.21,57,.106,.51,'bell')
   turn(6,true)
   eclipse(12,true)
   harmony(17.56,5.42,D,.59)
   windowEnd(18,true)
 }else{
   startTrain(false)
   harmony(2.46,5.99,D,.77)
   strike(4.93,6.43,50,.149,-.52,'bell')
   strike(6.77,4.86,57,.089,.41,'bell')
   wind(5.46,6.83,.092)
   harmony(7.29,5.06,G,1.02)
   line(7.43,'horn',.096,.11,[[0,55,7],[5,59,6],[9,57,6]])
   line(7.62,'felt',.136,-.24,[[0,50,7],[3,54],[5.5,59],[8,62],[11,69,6,.54]])
   countryMusic()
   locationsA()
   turn(76,false)
   eclipse(98,false)
   dawn()
   locationsB()
   windowEnd(186,false)
 }

 // Four incommensurate paths with an orthogonal feedback matrix. Damp the
 // returning high frequencies, preserving clarity in the direct sound.
 const a=new Float32Array(2039),b=new Float32Array(2557),c=new Float32Array(3109),d=new Float32Array(3691)
 let ia=0,ib=0,ic=0,id=0,u=0,v=0,w=0,x=0,dcL=0,dcR=0
 const block=192,peaks=new Float32Array(N/block)
 const level=vertical?1.99:1.74
 for(let i=0;i<N;i++){
   u+=.39*(a[ia]-u);v+=.36*(b[ib]-v);w+=.42*(c[ic]-w);x+=.33*(d[id]-x)
   let s=hall[i]*.52
   a[ia]=s+.387*(u+v+w+x)
   b[ib]=s+.387*(u-v+w-x)
   c[ic]=-s+.387*(u+v-w-x)
   d[id]=s+.387*(u-v-w+x)
   if(++ia===a.length)ia=0
   if(++ib===b.length)ib=0
   if(++ic===c.length)ic=0
   if(++id===d.length)id=0
   let l=L[i]+.33*(u-v-w),r=R[i]+.33*(v+w+x)
   dcL+=.0025*(l-dcL);dcR+=.0025*(r-dcR)
   let gain=level*smooth(sat(i/580))*smooth(sat((N-i-1)/14880))
   L[i]=l=gain*.965*(l-dcL);R[i]=r=gain*1.035*(r-dcR)
   let idx=(i/block)|0
   peaks[idx]=max(peaks[idx],abs(l),abs(r))
 }
 // Linked stereo gain, 4 ms blocks with look-ahead. Both endpoints of a
 // ramp obey that block's ceiling. No waveform clipping or channel pumping.
 let previous=1
 for(let i=0;i<peaks.length;i++){
   let peak=max(peaks[i],peaks[i+1]||0,peaks[i-1]||0)
   let next=min(1,.736/max(.001,peak),previous+.041*(1-previous))
   let delta=(next-previous)/block
   for(let j=0;j<block;j++){
     let k=i*block+j,g=previous+j*delta
     L[k]*=g;R[k]*=g
   }
   previous=next
 }
 return [L,R]
}

let musicCache={}
function renderSoundWorker(mode){
 return new Promise((resolve,reject)=>{
   const source='const score='+score.toString()+';onmessage=e=>{let a=score(e.data);postMessage(a,a.map(x=>x.buffer))}'
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   let worker
   function dispose(){worker?.terminate();URL.revokeObjectURL(url)}
   function failed(error){dispose();reject(error)}
   try{
     worker=new Worker(url)
     worker.onerror=worker.onmessageerror=failed
     worker.onmessage=({data})=>{dispose();resolve(data)}
     worker.postMessage(mode)
   }catch(error){failed(error)}
 })
}
window.renderAudio=async function(mode='wide'){
 mode=mode==='vertical'?'vertical':'wide'
 if(!musicCache[mode])musicCache[mode]=renderSoundWorker(mode).then(([l,r])=>{
   const out=new AudioBuffer({numberOfChannels:2,length:l.length,sampleRate:48000})
   out.copyToChannel(l,0);out.copyToChannel(r,1)
   return out
 }).catch(error=>{delete musicCache[mode];throw error})
 return musicCache[mode]
}

// Free flight. Called by interaction's ambience tick after transforms update.
// Lazy mono sources follow the actual moving frames. No nodes or buffers are
// created by a film capture. A parked train keeps only its cabin noise.
const soundFields=new WeakMap()
window.updateWorldAudio=function(ctx,on,seat=-1){
 let state=soundFields.get(ctx)
 if(!state){
   if(!on)return
   state={voices:[],right:V(),delta:V(),point:V(),prevCar:V(),inverse:new T.Matrix4(),last:NaN}
   soundFields.set(ctx,state)
   renderSoundWorker('field').then(loops=>{
     state.voices=loops.map(data=>({data,node:null,lastHeard:-1}))
   }).catch(error=>console.warn('World audio unavailable',error))
 }
 if(!state.voices.length)return
 const now=ctx.currentTime,{right,point,delta,prevCar}=state
 // Update at 30 Hz with smoothing in WebAudio. Sleeping nodes are disconnected.
 if(state.on===on&&now-state.updated<.033)return
 state.on=on;state.updated=now
 function source(i,amplitude,distance,azimuth,occluded=false,rate=1){
   const s=state.voices[i]
   if(amplitude<.009){
     if(!s.node)return
     if(now-s.lastHeard>.72){
       s.node.stop();s.node.disconnect();s.pan.disconnect();s.filter.disconnect();s.gain.disconnect()
       s.node=null
     }else s.gain.gain.setTargetAtTime(0,now,.068)
     return
   }
   s.lastHeard=now
   if(!s.node){
     if(s.data){
       s.buffer=ctx.createBuffer(1,s.data.length,24000)
       s.buffer.copyToChannel(s.data,0);s.data=null
     }
     s.node=ctx.createBufferSource();s.node.buffer=s.buffer;s.node.loop=true
     s.gain=ctx.createGain();s.gain.gain.value=0
     s.pan=ctx.createStereoPanner()
     s.filter=ctx.createBiquadFilter();s.filter.type='lowpass';s.filter.Q.value=-3
     s.node.connect(s.filter);s.filter.connect(s.gain);s.gain.connect(s.pan);s.pan.connect(ctx.destination)
     s.node.start(now,Math.abs(clock)%s.buffer.duration)
   }
   s.pan.pan.setTargetAtTime(Math.max(-.94,Math.min(.94,azimuth)),now,.061)
   s.gain.gain.setTargetAtTime(amplitude,now,.093)
   s.filter.frequency.setTargetAtTime((occluded?615:7720)/(1+distance/158)+127,now,.08)
   s.node.playbackRate.setTargetAtTime(rate,now,.11)
 }
 if(!on){
   for(let i=0;i<state.voices.length;i++)source(i,0)
   state.last=NaN
   return
 }
 right.set(1,0,0).applyQuaternion(cam.quaternion)
 let inside=seat>=0,nearest=Infinity
 for(let car of railCars){
   point.copy(cam.position).applyMatrix4(state.inverse.copy(car.matrixWorld).invert())
   if(Math.abs(point.x)<1.62&&Math.abs(point.z)<12.1&&point.y>1.05&&point.y<3.92)inside=true
   point.set(0,1,0).applyMatrix4(car.matrixWorld).sub(cam.position)
   if(point.lengthSq()<nearest){nearest=point.lengthSq();delta.copy(point)}
 }
 const dt=clock-state.last
 if(dt>.0001&&dt<.5)state.speed=prevCar.distanceTo(railCars[0].position)/dt
 else state.speed=clock>55&&clock<148?0:10
 prevCar.copy(railCars[0].position);state.last=clock
 function locate(index,range,gain,occluded=inside,rate=1){
   const d=delta.length()
   source(index,gain/(1+(d/range)**1.64),d,delta.dot(right)/(d+1.5),occluded,rate)
 }
 locate(24,63,(inside?.27:1.02)*Math.min(1,state.speed/4),inside,.82+Math.min(.52,state.speed*.019))
 source(25,inside?.94:0,0,0,true)
 for(let i=0;i<24;i++){
   let section=i>=16,j=section?i-16:i
   let views=(section?junctions[j]:countries[j])?.views
   let frame=section?blades[j]:faces[j]
   let aim=(section?views?.section:views?.action)?.[1]
   if(aim)delta.set(...aim)
   else delta.set(0,section?0:2,section?3550:3100)
   delta.applyMatrix4(frame.matrixWorld).sub(cam.position)
   if(!section&&streetPos[j]){
     point.setFromMatrixPosition(streetPos[j].matrixWorld).sub(cam.position)
     if(point.lengthSq()<delta.lengthSq())delta.copy(point)
   }
   locate(i,section?86:244,inside?.15:section?.94:.81)
 }
 delta.set(cam.position.x,0,cam.position.z)
 if(delta.lengthSq()<1)delta.set(0,0,1)
 delta.normalize().multiplyScalar(325).sub(cam.position)
 locate(26,215,inside?.1:.89)
}
