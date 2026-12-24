p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a[:60]); s=s.replace(a,b)
r("    for k in lc.keys():\n        try: c[f\"{part}_{k}\"]","    for n in new.values():\n        for m in n.modifiers:\n            if m.type == 'HOOK' and m.object in new: m.object = new[m.object]\n    for k in lc.keys():\n        try: c[f\"{part}_{k}\"]")
r("low = [q for q in loc if (base @ q - pv).length > .3 * sz]","skirt = \"kusazuri\" in o.name; low = [q for q in loc if (base @ q - pv).length > (.5 if skirt else .3) * sz]")
r("sc = cnt + k * .02 * len(low) * .1","sc = cnt + k * .02 * len(low) * (.6 if skirt else .1)")
r("            o[\"hang_off\"] = best[1];","            if skirt: print(\"POSE: panel\", o.name, \"lift %d deg, contacts left %d of %d\" % (math.degrees(best[1]), best[0], len(low)))\n            o[\"hang_off\"] = best[1];")
r("    pr.keyframe_new_interpolation_type = old; return c\ndef hash_","    pr.keyframe_new_interpolation_type = old\n    if swing and shot not in (\"S05\", \"S10\"): import sleeves_motion; sleeves_motion.apply(c, shot)\n    return c\ndef hash_")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
