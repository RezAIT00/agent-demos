f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('''        def state(R):''','''        pad = .034 if "kusazuri" in k.lower() else 0      # skirt panels lie on top of the thigh aprons
        def state(R):''')
sub('r = ra + (rb - ra) * t; dep','r = ra + (rb - ra) * t + (pad if cb.startswith("thigh") else 0); dep')
sub('''                for i, x in enumerate(src)''','''                if part == "LEGS" and key == "A_CLASH" and "LEGS_A_HI" in names: src.append("LEGS_A_HI")
                for i, x in enumerate(src)''')
sub('take(f, x, part, c, "saya" if i else None)','take(f, x, part, c, "saya" if x.startswith("SAYA") else None)')
sub('''n["part"] = part
''','''n["part"] = part
        if cn.endswith("_HI"): n["hi"] = 1; n.hide_render = n.hide_viewport = True      # macro version, the shot switches it on
''')
open(f,'w').write(s)
