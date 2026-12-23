"""Textured stand-in wedges until the real countries land: world/standins/<cc>.blend with WEDGE_<cc> and the contract's three collections.
blender -b --python world/standins.py -- jp eg ..."""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, wedge as wd, water as W
from ntree import material
TEX = dict(jp=("leafy_grass", (.5, .62, .36)), eg=("sand_01", (.95, .82, .62)), **{"is": ("aerial_grass_rock", (.55, .62, .42)), "in": ("sparse_grass", (.72, .70, .42))}, br=("forest_floor", (.36, .52, .28)), us=("terrain_red_01", (.85, .62, .48)), au=("red_sand", (1., .66, .46)), ke=("dry_ground_01", (.95, .80, .48)))
BAND = dict(jp=[(.05, .045, .04), (.16, .10, .07), (.09, .08, .08)], eg=[(.62, .47, .28), (.75, .66, .48), (.48, .32, .18)], us=[(.62, .55, .42), (.45, .16, .08), (.22, .14, .12)], br=[(.30, .13, .06), (.42, .30, .20), (.20, .18, .17)], au=[(.42, .12, .05), (.55, .30, .16), (.24, .16, .12)], ke=[(.40, .15, .07), (.28, .15, .10), (.12, .10, .10)], **{"is": [(.06, .055, .05), (.11, .10, .10), (.05, .05, .055)], "in": [(.36, .26, .16), (.46, .36, .24), (.26, .20, .15)]})


def img(t, name, kind, vec):
    p = os.path.join(RT, "shared", "tex", name, f"{name}_{kind}.jpg"); im = bpy.data.images.get(os.path.basename(p)) or bpy.data.images.load(p)
    if kind != "diff": im.colorspace_settings.name = "Non-Color"
    o = t.n("TexImage", image=im, projection="BOX", projection_blend=.3); t.l(vec, o.inputs[0]); return o.outputs[0]


def ground(cc):
    m, t = material(cc + "_ground"); p = t.n("TexCoord").outputs["Object"]; n, tint = TEX[cc]; a, b = t.v("SCALE", p, 1 / 23.), t.v("SCALE", p, 1 / 4.3)
    c = t.mix(.5, img(t, n, "diff", a), img(t, n, "diff", b)); c = t.mix(1., c, t.mix(t.noise(p, 1 / 90., 5, .6), tuple(v * .5 for v in tint), tuple(v * 1.25 for v in tint)), "MULTIPLY")
    sl = t.ramp(t.sep(t.n("NewGeometry").outputs["Normal"])[2], .80, .62); c = t.mix(sl, c, t.mix(1., img(t, "cliff_side", "diff", a), (.8, .72, .66), "MULTIPLY"))
    if cc == "jp": c = t.mix(t.ramp(t.add(t.sep(p)[2], t.mul(t.noise(p, 1 / 30., 5), 90.)), 230., 290.), c, (.80, .84, .90))
    t.out(t.bsdf(Base_Color=c, Roughness=.95, Normal=t.bump(img(t, n, "disp", b), .25))); return m


def strata(cc):
    m, t = material(cc + "_strata"); p = t.n("TexCoord").outputs["Object"]; z = t.sep(p)[2]; A, B, C = BAND[cc]
    w = t.add(z, t.mul(t.noise(p, 1 / 60., 4, .55), 34.), t.mul(t.noise(p, 1 / 7., 4, .6), 5.))
    lay = t.noise(t.xyz(0., 0., w), 1 / 13., 6, .72); a = t.v("SCALE", p, 1 / 19.)
    c = t.mix(t.ramp(lay, .36, .5), A, B); c = t.mix(t.ramp(lay, .52, .66), c, C); c = t.mix(.75, c, t.mix(1., c, t.mix(1., img(t, "quarry_wall", "diff", a), (3.2, 3.2, 3.2), "MULTIPLY"), "MULTIPLY"))
    c = t.mix(t.ramp(z, -5., .5), c, (.05, .032, .02)); c = t.mix(t.ramp(z, -110., -330.), c, (.022, .018, .017))
    r = t.v("LENGTH", t.xyz(t.sep(p)[0], t.sep(p)[1], 0.)); hot = t.mul(t.ramp(r, 420., 90.), t.ramp(z, -90., -330.)); v = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(p, 1 / 17., 5, .62, dist=1.2), 2., -1.)); g = t.mul(t.m("EXPONENT", t.mul(v, -75.)), hot, t.ramp(t.noise(p, 1 / 70., 2), .46, .62))
    t.out(t.bsdf(Base_Color=c, Roughness=.95, Normal=t.bump(t.add(t.mul(img(t, "quarry_wall", "disp", a), 1.1), t.mul(lay, 1.5)), 1.), Emission_Color=(1., .2, .02), Emission_Strength=t.mul(g, 5.))); m.cycles.emission_sampling = "NONE"; return m


for cc in sys.argv[sys.argv.index("--") + 1:]:
    c = ws.fresh(cc); k = ws.CODES.index(cc); f = wd.fbm; sm = wd.smooth
    def h(x, y):
        w = np.clip((ws.HALF - np.abs(np.arctan2(x, y))) * y / 60, 0, 1); z = 3 + 14 * w * f(x / 160, y / 160, 7, k); d = np.hypot(x, y - 930)
        if cc == "jp": z = z + w * (330 + 60 * f(x / 60, y / 60, 6, 3, ridged=True)) * np.clip(1 - d / 265, 0, 1) ** 1.6
        if cc == "eg":
            z = z + w * 5 * (1 - np.abs(f(x / 55 + .4 * f(x / 90, y / 90, 3), y / 22, 4, 5)))
            for px, py, s in ((-60, 900, 115), (120, 990, 105), (40, 770, 52)): z = np.maximum(z, s * 1.21 - 1.21 * np.maximum(np.abs(x - px), np.abs(y - py)))
        if cc == "us": e = np.abs(x - 60 * np.sin(y / 130) - 25 * np.sin(y / 47)) + 14 * f(x / 30, y / 30, 5, 2); z = z - w * (45 * sm(120, 95, e) + 35 * sm(80, 62, e) + 38 * sm(48, 30, e))
        if cc == "br": z = z + w * 230 * np.clip(1 - np.hypot(x + 90, (y - 800) * .9) / 170, 0, 1) ** .7 + w * 170 * np.clip(1 - np.hypot(x - 190, y - 1010) / 95, 0, 1) ** .6
        if cc == "is": z = z + w * 170 * sm(850, 1080, y + 60 * f(x / 90, y / 90, 5, 4)) * (.6 + .5 * f(x / 130, y / 130, 6, 8, ridged=True))
        if cc == "au": z = z + w * 95 * sm(110, 70, np.hypot(x, (y - 480) * 1.5) + 12 * f(x / 40, y / 40, 4, 1)) - w * 16 * sm(840, 870, y)
        if cc == "ke": z = z - w * 7 * sm(26, 14, np.abs(x - 90 * np.sin(y / 180)))
        return z
    mats = dict(terrain=ground(cc), face_in=strata(cc)); mats["face_out"] = mats["rim"] = mats["face_in"]
    parts = wd.build_wedge(cc, h, r=wd.axis(60, 1200, 3), u=wd.axis(-1, 1, 1 / 220), coll=c["MAIN"], mats=mats, seed=k, face_rows=90)
    if cc == "au": s_ = W.sheet("au_sea", np.arange(-500, 500, 4.), np.arange(800, 1200, 4.), -4., h, c["MAIN"], W.sea("au_sea"), mask=lambda x, y: (np.hypot(x, y) < 1199) & (np.abs(np.arctan2(x, y)) < ws.HALF - .004))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "standins", cc + ".blend"), compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); print("STANDIN", cc, flush=True)
