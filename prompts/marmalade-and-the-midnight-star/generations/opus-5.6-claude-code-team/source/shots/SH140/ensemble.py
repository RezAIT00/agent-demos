"""10. SH140, The Rooftop (f2689-2976). Pip on the ridge: star, scarf, a yawn that is far too big, two nods, asleep on f2925. All of it is in lib/ensemble.py ridge_pip(), because SH150 goes on with it. The square is never in this picture (checked with see10), so nobody dances there: CRD_01 to 12 stay hidden."""
from lib import ensemble as en


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    en.ridge_pip(C)
    C.finish()
