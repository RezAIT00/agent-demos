from pathlib import Path
p=Path('sound/build.py')
s=p.read_text(encoding='utf8')
def rep(a,b):
 global s
 assert a in s
 s=s.replace(a,b)
rep("mask(breath-.034","mask(breath-.050")
rep("face-.155,3.918","face-.140,3.918")
rep("fx('weld',burst,.196","""# The first spark sprays out of the upper edge of the impact.
fx('wood',burst,12.255,12.314,1.08,-11,.29,lo=5900,hi=13600,room=.12)
fx('weld',burst,.196""")
rep("fx('snap',fall,.376,.467,.95,-16","""fx('wood',fall,12.255,12.34,1.23,-16,.26,lo=770,hi=6600,room=.08)
fx('snap',fall,.376,.467,.95,-17""")
rep("splash,5.655,6.55,.94,-8,.14,room=.18,drive=1.62,tail=.51","splash,5.655,6.05,.94,-8,.14,room=.16,drive=1.62,tail=.293")
rep("splash,.048,.82,.96,-10,.21,lo=154,room=.17,drive=1.92","splash,.048,.39,.96,-10,.21,lo=154,room=.17,drive=1.92,tail=.217")
rep("splash+.011,.041,.72,.91,-12,(.24,.72),lo=161,drive=1.53,tail=.49","splash+.011,.041,.354,.91,-12,(.24,.72),lo=161,drive=1.53,tail=.22")
rep("fx('step',bounce,.196,.55,1.13,-12","""fx('iron',bounce,0,.21,.94,-17,.21,lo=128,hi=1450,tail=.18,room=.18)
fx('step',bounce,.196,.55,1.13,-11""")
rep("bounce,.023,.147,.69,-16","bounce,.023,.147,.69,-13")
rep("(crack,.35),(fall,.59),(splash,.51),(bounce,.54)","(crack,.24),(fall,.42),(splash,.43),(bounce,.36)")
rep("(crack,.36),(splash,.49),(bounce,.6)","(crack,.25),(splash,.39),(bounce,.34)")
rep("12.346,.92,-9","12.346,.92,-8")
rep("splash,0,.42,.64,-14","splash,0,.42,.64,-15")
rep("end+.261,-21","end+.303,-20")
rep("end+.263,.06,.31,.43,-24","end+.305,.06,.31,.43,-23")
p.write_text(s,encoding='utf8')
p=Path('sound/qc.py')
s=p.read_text().replace("checks=[(2,'eye_glint')","checks=[(2,'breath'),(2,'eye_glint')")
p.write_text(s)

