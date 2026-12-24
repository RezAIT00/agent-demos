from pathlib import Path
p=Path('sound/build.py')
s=Path('work/SOUND/v1/build.py').read_text(encoding='utf-8-sig')
def rep(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
def sub(a,b,r):
 global s
 x=s.index(a);y=s.index(b,x+1)
 s=s[:x]+r+s[y:]
sub('R=48000','def amp','from timing import R,FPS,F,shots,start,cursor,end,N,n,ev\n')
rep("resume,crack,splash=ev(10,'time_resumes'),ev(10,'mask_falls'),ev(10,'mask_splash')","""resume,crack,splash=ev(10,'time_resumes'),ev(10,'mask_crack'),ev(10,'mask_splash')
slip,fall=ev(10,'mask_slip'),ev(10,'mask_falls')
bounce,settle=ev(10,'mask_bounce'),ev(10,'mask_settle')
burst=ev(8,'bloom_peak')
through,tear=ev(6,'drop_cut_through'),ev(6,'sheets_tear')""")
rep('(.03,-21,.02,.47','(.03,-25,.02,.47')
rep('(rack,.11),(wide,1.2)','(rack,.19),(rack+.20,.89),(wide,1.14)')
rep('(rack-.18,0),(wide,1)','(rack-.18,0),(rack,.3),(rack+.24,.86),(wide,1)')
rep("mask(breath-.086,'breath2',15.34","mask(breath-.034,'breath2',15.371")
rep("(ev(2,'eye_glint'),-20,-.29,.58,1)","(ev(2,'eye_glint'),-18,.23,.79,1)")
rep("(tusk,-16,.28,.77,1),(tusk+.3,-26,.19,.84,3)","(tusk,-15,-.25,.87,1),(tusk+.28,-28,-.21,.84,3)")
rep("fx('storm',flash+.19","""fx('bead',tusk,.066,.27,.78,-19,-.29,lo=340,hi=4800,tail=.14,room=.07)
fx('storm',flash+.19""")
rep("click,.375,.55,.74,-8,-.08,lo=93,room=.065","click,.375,.486,.78,-10,.05,lo=93,room=.042")
rep("click+.005,.023,.136,.58,-12,.08,lo=185,room=.08","click+.002,.023,.123,.62,-10,.06,lo=185,room=.042")
rep("click,12.255,12.36,.69,-13,-.04,hi=6100,room=.09","click,12.255,12.348,.77,-9,.04,hi=6700,room=.044")
rep("fx('sheath',out,.26","""fx('blade',click+.001,0,.072,.42,-16,.09,lo=360,hi=3900,tail=.144,room=.05)
fx('drip',out,.061,.127,.43,-19,.04,lo=710,hi=4800,room=.065)
fx('sheath',out,.285""")
rep("foot-.61,1.49,1.98,.7,-14","foot-.61,1.49,1.98,.7,-16")
rep("foot,.195,1.056,.46,-6","foot,.195,1.056,.46,-7")
rep("foot+.02,.041,.78,.53,-10","foot+.02,.041,.78,.53,-11")
sub("fx('bead',touch","# Reflection.", """# One continuous wisp. Water movement and small metallic tails mark the necks.
fx('bead',touch,.068,.31,.56,-28,.02,lo=540,hi=4100,room=.33,tail=.22)
haze('ring',touch,free-touch+.67,.13,.58,1.23,-42,(-.11,.38),790,4300,.071,1.34,rates=[1.005,1,.994,.986,.96])
haze('pond',touch+.01,tear-touch+.39,.098,.214,.57,-44,(.08,-.26),340,2080,.06,.81,window=4096)
fx('drip',through,.061,.145,.5,-35,.03,lo=640,hi=6200,room=.32)
# A little of the actual wet attack is left in front of the steel afterimage.
for at,g,p,v in [(tear,-32,-.33,.84),(tear+(free-tear)*.52,-34,.19,1.12),
                 (free-.164,-36,-.09,1.36),(free,-29,.31,.92)]:
    fx('spray',at,.741,.888,v,g,p,lo=670,hi=6800,tail=.084,room=.49)
    fx('ring',at,.082,.566,v,g-6,p,bus='tone',lo=780,hi=4200,attack=.012,tail=.24,room=.53)
""")
rep("steel-.9,stop,6,.68,-20,[(steel-.9,0),(steel,.09)","steel-.24,stop,6,.68,-21,[(steel-.24,0),(steel,.055)")
rep("steel-.55,stop-steel+.73,.3,1.37,.78,-29","steel-.34,stop-steel+.56,.3,1.37,.78,-31")
rep(".41,-38,(.51,-.29),590,3400,.79,.07,rates=[.97,.98,1,1.04,1.06]",".41,-35,(.51,-.29),590,3400,.53,.07,rates=[.97,.98,1,1.04,1.06],curve=[(0,.18),(face-steel+.13,.42),(stop-steel,1.21)]")
rep("face-.125,3.918,6.14,.82,-8","face-.155,3.918,6.14,.82,-11")
rep("face-.12,3.918,6.14,.82,-14","face-.155,3.918,6.14,.82,-16")
rep("a=face-.125+(pulse-3.918)/.82","a=face+(pulse-4.05)/.82")
rep("a-.013,.195,.367,.9,-15+j","a,.195,.367,.9,-15+j")
rep("fx('cloth',stop-.69","""fx('sparks',ev(7,'mask_close'),4.2,4.73,.94,-26,-.12,lo=1950,room=.05)
fx('cloth',stop-.69""")
rep("fx('blade',hit,0,.71,.89,-4","""fx('blade',hit+.0005,0,.26,.39,-7,.08,lo=550,hi=4800,room=.34,drive=1.7)
fx('blade',hit,0,.71,.89,-5""")
rep("fx('wood',hit,12.255,12.37,.48,-8","fx('wood',hit,12.255,12.37,.48,-7")
rep("fx('weld',hit+.047,.19,1.57,.67,-14","fx('weld',burst,.196,1.57,.67,-12")
rep("fx('sparks',hit+.09,4.2,6.55,.84,-14","fx('sparks',burst+.025,4.2,6.55,.84,-13")
rep('for i in range(13):',"""fx('weld',burst+.265,1.41,2.53,.56,-17,(.71,-.68),lo=2200,hi=9800,attack=.021,tail=.71)
for i in range(13):""")
rep("put('tone',hit+.021,x,-30,(-.17,.41)","""# Project the actual camera angle into two opposing directions. The direct
# sound travels with the view and the second reflection crosses it in profile.
def sweep(length,at,scale):
    a,b=shots['S09']['used']
    loc=np.array([cam.loc('S09',f) for f in range(a,b+1)])
    angle=np.unwrap(np.arctan2(loc[:,0],-loc[:,1]))
    return scale*np.interp(np.arange(length),n(orbit-at)+F*np.arange(len(loc)),np.sin(angle))
put('tone',hit+.021,x,-29,sweep(len(x),hit+.021,.84)""")
rep("y,-33,(.56,-.64)","y,-32,sweep(len(y),hit+.053,-.86)")
rep("span,.29,2.41,.89,-25,(-.25,.18)","span,.29,2.41,.89,-26,(-.47,.36)")
rep("bed('rain',hit+.13","""# A second, low and hollow reflection opens up as the camera recedes.
shell=bend(suspend(cut('iron',.24,1.62,.65),resume-orbit+.54,16384),[1.03,1,.988,.979,1.002])
put('tone',orbit-.38,shell,-31,sweep(len(shell),orbit-.38,-.62),85,790,.48,.69,.48,'rms',
    [(0,.32),(profile-orbit+.38,1.32),(resume-orbit+.38,.47)])
bed('rain',hit+.13""")
sub("bed('patter',resume","def meter(x)", """bed('patter',resume,end+.89,16.5,1,-20.5,[(resume,1.23),(resume+.34,1.04),(crack-.18,.94),(crack,.35),(fall,.59),(splash,.51),(bounce,.54),(settle+.25,.97),(end,.89),(end+.32,.24)],64,17300,.97,attack=.001,tail=.62)
bed('court',resume,end+.947,3.49,1,-24,[(resume,1.13),(crack-.13,.88),(crack,.36),(splash,.49),(bounce,.6),(end,.93),(end+.51,.21)],84,14700,1.04,attack=.001,tail=.67)
bed('rain',resume,end+.81,16.67,1,-21,[(resume,1.08),(resume+.73,.62),(crack,.31),(splash,.37),(end,.46)],31,360,.7,attack=.002,tail=.76)
fx('cloth',resume,1.835,2.32,1.1,-13,(-.65,.56),lo=95,tail=.21)
fx('feet',resume,5.265,5.72,1.05,-15,.25,lo=86,tail=.22)
fx('wood',crack,12.255,12.346,.92,-9,.21,lo=180,room=.09)
fx('snap',crack+.003,.376,.46,1.09,-13,.21,room=.07)
fx('drip',slip,.061,.13,.88,-21,.24,lo=440,room=.09)
fx('snap',fall,.376,.467,.95,-16,.25,lo=270,room=.08)
fx('cloth',fall+.016,1.83,1.98,1,-21,(.25,.48),lo=285,attack=.02,tail=.065)
fx('blade2',splash+.004,.024,.19,.51,-13,.38,lo=150,hi=3500)
fx('step',splash,5.655,6.55,.94,-8,.14,room=.18,drive=1.62,tail=.51)
fx('rock',splash,.048,.82,.96,-10,.21,lo=154,room=.17,drive=1.92)
fx('pond',splash+.011,.041,.72,.91,-12,(.24,.72),lo=161,drive=1.53,tail=.49)
fx('iron',splash,0,.42,.64,-14,.06,lo=59,hi=340,tail=.58)
fx('step',bounce,.196,.55,1.13,-12,.34,lo=105,hi=7800,tail=.14,room=.15)
fx('blade2',bounce,.023,.147,.69,-16,.39,lo=214,hi=4600,tail=.13,room=.11)
fx('wood',settle,12.255,12.33,.66,-17,.42,lo=325,hi=5700,room=.13)
fx('bead',settle,.068,.301,.88,-18,.41,lo=310,hi=4400,room=.18)
bead(end+.261,-21,.14,.58,1,.31)
fx('bead',end+.263,.06,.31,.43,-24,.08,lo=160,hi=1460,tail=.41,room=.3)
reflections()
for b in buses.values():
    fade(b[:-n(.04)],.002,.14)
    b[-n(.04):]=0

""")
rep('ceiling=amp(-1.55)',"""# Reserve a little more of the peak budget for the actual strike.
    ceiling=np.full(len(x),amp(-2.38))
    ceiling[n(hit):n(hit+.13)]=amp(-1.72)""")
rep('assert tp<=-1.1','assert tp<=-1.5')
rep("('Split','Steel whisper and wet separation')","('Split','A wet filament divides and tiny beads separate')")
rep("('After','Full rain, crack as the mask falls, splash and one last drip')","('After','Full rain, mask crack, two landings, settling knock and the last drip')")
rep("notes.append(f'| {sid} {name}","notes.append(f'| {sid} {name} {shots[sid][\"used\"][0]}-{shots[sid][\"used\"][1]}")
rep('run §venv/Scripts/python.exe sound/build.py§'.replace('§',chr(96)),'run §venv/Scripts/python.exe tools/q.py run -- venv/Scripts/python.exe sound/build.py§'.replace('§',chr(96)))
p.write_text(s,encoding='utf8')

