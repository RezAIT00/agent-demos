"""Hand poses as MHR parameters for one side ('r'/'l'): relaxed, rest_on_arm (chair), grip (lever), pinch (leaf). Pinch is solved so the pads meet."""
import numpy as np, json, os
from body import *
HERE=os.path.dirname(os.path.abspath(__file__))
def relaxed(s): return {**curl(s,(.22,.30,.36,.42),(.42,.50,.52,.46),(.22,.26,.26,.24),(.12,.10,.10,.18,.22),(.03,0,-.02,-.04)),f"{s}_wrist_rz":.0}
def rest_on_arm(s): return {**curl(s,(.10,.14,.18,.22),(.22,.26,.30,.30),(.12,.14,.16,.16),(.05,.05,.0,.10,.12),(.07,.01,-.04,-.09)),f"{s}_wrist_rz":-.12}
def grip(s): return {**curl(s,(.62,.72,.80,.86),(1.12,1.15,1.12,1.05),(.50,.52,.52,.50),(.25,.35,.25,.35,.35),(.0,0,-.02,-.05)),f"{s}_wrist_rz":-.25}
def pinch(s):
    p=os.path.join(HERE,"pinch_solved.json"); d=json.load(open(p)) if os.path.exists(p) else {}
    b=curl(s,(.55,.62,.72,.80),(.62,.78,.88,.86),(.28,.42,.46,.44),(.3,.35,.3,.3,.25),(.0,-.02,-.05,-.08)); b.update({f"{s}_{k}":v for k,v in d.items()}); return b
POSES=dict(relaxed=relaxed,rest_on_arm=rest_on_arm,grip=grip,pinch=pinch)
