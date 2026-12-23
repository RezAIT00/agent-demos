"""Leaf, blossom, bark materials (shared look for all of agent 2's plants)."""
from a2lib import *

def leaf(name, dark, light, trans, hue=.03, rough=.42, sat=1., tr=.38):
    g = mat(name); t = g.attr("leaf_t"); d = g.attr("leaf_d"); r = g.rand()
    c = g.mix(dark, light, g.map(t * .75 + d * .35, .15, 1.))
    c = g.hsv(c, g.map(r, 0, 1, .5 - hue, .5 + hue * .6), g.map((r * 7.3).frac(), 0, 1, sat * .82, sat * 1.08), g.map((r * 13.7).frac(), 0, 1, .72, 1.22))
    old = g.map(t, .965, .985); c = g.mix(c, (.16, .10, .025), old * .7)
    tc = g.hsv(g.mix(c, trans, .6), .5, 1.05, 1.5)
    b = g.bsdf(c, g.map(t, 0, 1, rough - .08, rough + .16), Specular_IOR_Level=.38)
    return g.out(g.mixs(b, g.shader("BsdfTranslucent", Color=tc), tr))

def blossom(name, a, b, tr=.42):
    g = mat(name); t = g.attr("leaf_t"); r = g.rand()
    c = g.mix(a, b, g.map(t, 0, 1)); c = g.mix(c, (.30, .11, .055), g.map(t, .93, .95) * .8)          # a few bronze young leaves
    c = g.hsv(c, .5, g.map(r, 0, 1, .7, 1.25), g.map((r * 5.1).frac(), 0, 1, .9, 1.06))
    return g.out(g.mixs(g.bsdf(c, .62, Specular_IOR_Level=.25), g.shader("BsdfTranslucent", Color=c), tr))

def bark(name, tid, size=1., tint=(1, 1, 1), moss=0.):
    g = mat(name); u = g.uv(); t = g.tex(tid, u, size); c = g.mix(t["col"], tint, 1., "MULTIPLY")
    if moss:
        n = g.noise(g.obj(), 1.3, 6, .6); up = g.nrm().z
        c = g.mix(c, (.045, .06, .018), n.ss(.45, .7) * moss)
    c = g.hsv(c, .5, 1., g.map(g.rand(), 0, 1, .8, 1.15))
    return g.out(g.bsdf(c, t["rough"], g.nmap(t["nor"], 1.4)))
