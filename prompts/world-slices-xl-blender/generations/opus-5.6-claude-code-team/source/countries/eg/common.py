import os, sys
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [p for p in (H, ROOT + "/shared", ROOT + "/shared/gen", ROOT + "/lib") if p not in sys.path]
from a2lib import *
from a2np import *
import wscommon as ws
from wedge import build_wedge, axis
import layout as L
import facebuild
def drive(sock, prop, expr):
    d = sock.driver_add(prop).driver; d.type = "SCRIPTED"; d.expression = expr; return d
