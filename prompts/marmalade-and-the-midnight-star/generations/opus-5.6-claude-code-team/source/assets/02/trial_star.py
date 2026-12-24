"""02's trial for 07's star glass (00, 22 Dec 19:52: f1824 is beige to brown; wanted: deep amber gold, cool blue facets at the edges). It takes the function out of assets/07/PRP_star.py and changes the
lines below, so the list EDITS is the whole difference. Only the state between dead and shining changes (glow 0.05 to 2): `half` is 0 at glow 0 and from glow 2 on."""
import os, sys, importlib
sys.path.insert(0, os.path.abspath("assets/07"))
EDITS = [
    ('    dead = M("SUBTRACT", 1.0, lit)\n', '    dead = M("SUBTRACT", 1.0, lit)\n    HALF = None\n'),
    ('    frost = node("TexNoise", Scale=14.0', '    half = M("MULTIPLY", ramp(power, 0.05, 0.50), ramp(power, 1.2, 2.0, 1.0, 0.0))              # a little flame in it: amber, no longer the grey of the dead glass\n    frost = node("TexNoise", Scale=14.0'),
    ('Color=mixc(lit, "#AEB9CB", "#FFDFA6"), IOR', 'Color=mixc(half, mixc(lit, "#AEB9CB", "#FFDFA6"), "#F0B040"), IOR'),
    ('Color=mixc(core, "#FF9A24", "#FFD88A"), Strength=M("MULTIPLY", body, M("MULTIPLY", power, 0.62))', 'Color=mixc(half, mixc(core, "#FF9A24", "#FFD88A"), mixc(core, "#C87808", "#FFD070")), Strength=M("MULTIPLY", body, M("MULTIPLY", power, M("ADD", 0.62, M("MULTIPLY", half, 0.70))))'),
    ('Base_Color=mixc(frost, "#69738A", "#C3CEDF"), Roughness=0.45)', 'Base_Color=mixc(half, mixc(frost, "#69738A", "#C3CEDF"), mixc(core, mixc(frost, "#7A4A06", "#B87C12"), "#FFC850")), Roughness=0.45)'),
    ('shine = node("BsdfGlossy", Roughness=0.06', 'shine = node("BsdfGlossy", Color=mixc(half, "#FFFFFF", "#8FB4FF"), Roughness=0.06'),
    ('    edge_light = mixs(0.45', '''    nz = node("SeparateXYZ", Vector=node("NewGeometry").outputs["True Normal"]).outputs[2]
    blue = M("MULTIPLY", M("MULTIPLY", ramp(nz, -0.02, 0.16), ramp(r, 0.26, 0.60)), M("MULTIPLY", half, 0.86))       # facets that look up mirror the night, most at the tips
    glass = mixs(blue, glass, mixs(0.45, node("Emission", Color=mixc(sw, "#163A9E", "#7FA8FF"), Strength=0.40).outputs[0], shine))
    edge_light = mixs(0.45'''),
    ('node("BsdfTranslucent", Color="#DDE9FF")', 'node("BsdfTranslucent", Color=mixc(half, "#DDE9FF", "#FFC860"))'),
    ('node("BsdfGlossy", Color="#F2F7FF", Roughness=0.35)', 'node("BsdfGlossy", Color=mixc(half, "#F2F7FF", "#FFD890"), Roughness=0.35)'),
]


def glass(c):
    P = importlib.import_module("PRP_star")
    s = open(P.__file__, encoding="utf8").read()
    s = s[s.index("def glass_material(c):"):s.index("def core_material(c):")]
    for a, b in EDITS:
        if b in s or s.count(a) == 0 and b.strip().splitlines()[0] in s:                    # 07 has put this line in
            continue
        assert s.count(a) == 1, (s.count(a), a)
        s = s.replace(a, b)
    s = s.replace("    HALF = None\n", "")
    d = dict(P.__dict__)
    exec(compile(s, "trial_star", "exec"), d)
    return d["glass_material"](c)
