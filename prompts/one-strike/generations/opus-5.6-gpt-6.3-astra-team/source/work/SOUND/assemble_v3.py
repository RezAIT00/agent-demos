from pathlib import Path
root=Path('sound')
def version(s):
    return (s.replace("WORK=ROOT/'work/SOUND'","WORK=ROOT/'work/SOUND/v3'\nWORK.mkdir(exist_ok=True)").replace('from timing import','from timing_v3 import')
        .replace("('one_strike_'+k+'.wav')","('one_strike_'+k+'_v3.wav')").replace('one_strike_mix.wav','one_strike_mix_v3.wav')
        .replace('one_strike_rain.wav','one_strike_rain_v3.wav').replace('one_strike_hits.wav','one_strike_hits_v3.wav').replace('one_strike_tone.wav','one_strike_tone_v3.wav')
        .replace('README.md','README_v3.md').replace('QC.md','QC_v3.md').replace('listening.md','listening_v3.md').replace('CREDITS.md','CREDITS_v3.md').replace('spectrogram.png','spectrogram_v3.png')
        .replace('sound/build.py','sound/build_v3.py').replace('qc.py','qc_v3.py').replace('work/SOUND and','work/SOUND/v3 and'))
def rep(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b)
def sub(a,b,r):
    global s
    x=s.index(a);y=s.index(b,x+1)
    s=s[:x]+r+s[y:]
s=(root/'timing.py').read_text(encoding='utf-8-sig')
rep('def frame(sid,name):',"""# Confirmed in graded frames, SPARKS' frozen clock and the LEGS fall bake.
shots['S03']['events'].update(reflash=13,reflash2=17,front_echo=38,fang_bead=58)
shots['S07']['events']['ember']=79
shots['S08']['events'].update(white_point=10,contact=12)
shots['S10']['events'].update(temple_flash=9,mask_slip=49,mask_falls=54,rest=72)
def frame(sid,name):""")
rep("t0=cam.time('S08',shots['S08']['events']['contact'])","t0=cam.time('S08',shots['S08']['events']['white_point'])")
rep('t=.0042+offset','t=.0032+offset')
(root/'timing_v3.py').write_text(s,encoding='utf8')
s=version((root/'build.py').read_text(encoding='utf8'))
rep("stop=hit-5/FPS","""point=ev(8,'white_point')
stop=point-5/FPS
# Keep a dry lightning layer for measuring the attacks through dense rain.
buses['light']=np.zeros((N,2))
sends['light']=np.zeros(N)
def thunder(at,source,a,b,v,g,p,upper,decay,chip):
    # First, the sharp wavefront. Follow with a rolling field recording and
    # a quieter, later reflection off the stone on the opposite side.
    fx('snap',at,chip,chip+.105,v*.52,g-4,p,bus='light',lo=100,hi=upper,room=.32,tail=.141,drive=1.4)
    fx(source,at,a,b,v,g,p,bus='light',lo=33,hi=upper,room=.36,attack=.001,tail=decay,drive=1.6)
    fx(source,at+.064,a+.025,b,v*.89,g-7,-p,bus='light',lo=48,hi=upper*.52,room=.28,attack=.021,tail=decay)
""")
rep("fx('storm',flash+.19,.64,3.63,.87,-13,.04,bus='rain',lo=32,hi=245,attack=.17,tail=.6)","""# The side flashes travel across the mask. The second strike comes from
# in front and is closer, drier and brighter. Leave the fang detail exposed.
thunder(flash,'storm',1.013,2.055,.88,-12,-.36,1120,.78,6.141)
thunder(ev(3,'reflash'),'rain',16.075,16.45,1.11,-18,-.27,1280,.25,6.607)
thunder(ev(3,'reflash2'),'storm',2.108,2.51,.98,-20,-.22,960,.27,5.837)
thunder(ev(3,'lightning2'),'rain',16.879,17.868,.83,-10,.06,3200,.93,8.413)
thunder(ev(3,'front_echo'),'storm',1.102,1.66,1.07,-18,.19,1480,.49,5.837)
fx('storm',flash+.116,6.71,8.92,1.01,-17,.04,bus='rain',lo=32,hi=196,attack=.133,tail=.93)
bead(ev(3,'fang_bead'),-20,-.09,.9,1,.09)
fx('bead',ev(3,'fang_bead')+.002,.067,.163,1.02,-25,-.12,lo=540,hi=6600,tail=.08,room=.11)""")
rep("(red+.39,-19,.63,1.14,0),(red+.8,-22,-.34,.62,2),(tusk,-15,-.25,.87,1),(tusk+.28,-28,-.21,.84,3)","(red+.77,-23,-.34,.62,2),(tusk,-18,-.25,.87,1)")
rep("fx('sparks',ev(7,'mask_close'),4.2,4.73,.94,-26,-.12,lo=1950,room=.05)","""ember=ev(7,'ember')
fx('weld',ember,.196,.36,.92,-24,.4,lo=3400,hi=11600,tail=.118,room=.07)
fx('breath',ember,.51,1.02,-1.24,-22,(.29,-.14),lo=1250,hi=7900,attack=.075,tail=.065,room=.18)
fx('knife',ember,.325,.618,-.72,-21,(.5,-.18),lo=2100,hi=8800,attack=.13,tail=.05,room=.13)
fx('sparks',ember,4.2,4.63,1.01,-23,.29,lo=2650,room=.09)""")
rep("stop-.49,.34,.635,-.53,-15","stop-.49,.34,.635,-.53,-17")
rep("# Locked blades.","""# First glint is just a quiet nick. The full crack is on the bright frame.
fx('blade',point,0,.086,1.04,-21,.04,lo=2300,hi=12700,room=.06,tail=.078,attack=.0001)
# Locked blades.""")
rep("gain=[-14,-15,-16,-17,-18,-20,-22]","gain=[-22,-18,-16,-14,-15,-17,-21]")
rep("fx('weld',burst+.265,1.41,2.53,.56,-19","fx('weld',burst+.265,1.41,2.53,.56,-16")
rep("fx('sparks',burst+.025,4.2,6.55,.84,-12,(.38,-.83),lo=1630,attack=.05,tail=.99,drive=1.4)","""fx('sparks',burst+.025,4.2,6.55,.84,-11.8,(.38,-.83),lo=1630,attack=.05,tail=.99,drive=1.4,
    curve=[(0,.28),(.38,.68),(.59,1),(.98,1.13),(1.43,.89),(2.45,.26)])""")
rep("b[n(stop):n(hit)]=0","b[n(stop):n(point)]=0")
rep("fx('wood',crack+.001","""thunder(ev(10,'temple_flash'),'storm',1.013,2.33,1.07,-11,-.13,2030,.83,6.235)
fx('rain',ev(10,'temple_flash')+.08,16.069,17.29,.89,-14,.15,bus='rain',lo=37,hi=293,attack=.073,tail=.87)
fx('wood',crack+.001""")
rep("(crack,.18),(fall,.37),(splash,.43),(bounce,.36),(settle+.25,.97)","(crack,.22),(fall,.38),(splash,.27),(bounce,.29),(settle+.25,.83)")
rep("(crack,.25),(splash,.39),(bounce,.34),(end,.93)","(crack,.28),(splash,.28),(bounce,.27),(settle+.27,.83),(end,.89)")
rep("12.346,.92,-8","12.346,.92,-10")
sub("fx('blade2',splash","def meter(x)", """# Mask rim on wet stone. Excite the short hollow shell response with the
# real panel impact. Each subsequent contact is higher and more damped.
def lacquer(at,src,speed,g,p,scale):
    x=cut('snap',src,src+.064,speed)
    x=fade(x,.00018,.038)
    put('hits',at,x,g,p,131,7200,.00015,.027,.17,drive=1.35)
    x=np.pad(x,(0,n(.115)))
    y=np.zeros_like(x)
    for hz,q,weight in [(345,16,.87),(617,21,1),(1109,25,.65),(1736,26,.42),(2920,20,.17)]:
        z=signal.lfilter(*signal.iirpeak(hz*scale,q/scale,fs=R),x)
        y+=weight*z/peak(z)
    put('hits',at+.001,y,g+.5,p*.83,114,5400,.00032,.115,.24,drive=1.42)
lacquer(splash,6.141,.59,-10,.34,1)
fx('wood',splash,12.255,12.34,.67,-13,.31,lo=390,hi=7600,room=.17)
fx('step',splash+.002,5.655,6.107,.93,-10,.12,room=.16,drive=1.6,tail=.316)
fx('rock',splash+.009,.048,.35,1.04,-13,.31,lo=185,room=.19,drive=1.7,tail=.19)
fx('pond',splash+.018,.041,.403,.93,-11,(.21,.63),lo=170,drive=1.75,tail=.24)
fx('step',splash+.004,.195,.41,.64,-13,.16,lo=53,hi=326,tail=.27)
bead(splash+.115,-21,.67,.86,2,.13)
bead(splash+.199,-24,.05,1.31,0,.12)
lacquer(bounce,8.413,.74,-13.5,.43,1.18)
fx('rock',bounce+.006,.047,.221,1.19,-15,.28,lo=202,hi=8700,tail=.12,room=.14)
fx('step',bounce+.001,.196,.383,1.08,-15,.28,lo=85,hi=3630,tail=.16,room=.13)
lacquer(settle,5.837,.87,-22,.45,1.34)
fx('bead',settle+.002,.068,.225,1.3,-23,.39,lo=420,hi=4600,tail=.11,room=.08)
reflections()
light=buses.pop('light')
buses['rain']+=light
# The mask is still by frame 72. Nothing except rain after this point.
for k in ('tone','hits'):
    rest=n(ev(10,'rest'))
    fade(buses[k][:rest],0,.084)
    buses[k][rest:]=0
for b in buses.values():
    fade(b[:-n(.04)],.002,.14)
    b[-n(.04):]=0

""")
rep("sf.write(WORK/'slips.wav'","sf.write(WORK/'light.wav',light*factor[:,None],R,subtype='PCM_24')\nsf.write(WORK/'slips.wav'")
rep("for the rain and final drip","for the fading rain")
rep("Inhale, distant thunder and bead at the tusk","Two lightning sequences, close breath and a bead on the fang")
rep('A recorded pulse rises in the reflection','A recorded pulse and a metallic breath on the warm glint')
rep('Five silent frames, blade contact and welding sparks','Five silent frames, a steel nick, bright contact and swelling sparks')
rep('Full rain, mask crack, two landings, settling knock and the last drip','Temple flash, mask crack, two wet wooden knocks, then rain alone')
rep('# ONE STRIKE / sound\'','# ONE STRIKE / sound v3\'')
(root/'build_v3.py').write_text(s,encoding='utf8')

s=version((root/'qc.py').read_text(encoding='utf8'))
rep("checks.extend((8,k) for k in spark_cues)","""lights=[(3,k) for k in ('lightning','reflash','reflash2','lightning2','front_echo')]+[(10,'temple_flash')]
checks.extend(lights+[(3,'fang_bead'),(7,'ember'),(8,'white_point')])
checks.extend((8,k) for k in spark_cues)""")
rep("slips=sf.read","light=sf.read(WORK/'light.wav')[0]\nslips=sf.read")
rep("if k in spark_cues:","if (i,k) in lights:label,y='lightning',light\n    if k in spark_cues:")
rep("if k=='contact':assert","if k=='white_point':assert")
rep("Five frames of digital silence precede contact.","Five frames of digital silence precede the white point. The main strike follows on local frame 12.")
rep("assert not mix[-1920:].any()","""assert not mix[-1920:].any()
assert np.array_equal(mix[n(ev(10,'rest')):],rain[n(ev(10,'rest')):])
log('\\nFrom S10 frame 72 through the end over black, the master matches the rain stem sample for sample. The lightning check isolates the post-gain thunder layer within rain.\\n')""")
rep("print check","v3 print check")
(root/'qc_v3.py').write_text(s,encoding='utf8')

