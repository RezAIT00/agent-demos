"""Inside Blender, for trybuild.py --next: build one of my characters from the copy of my modules in build/04_next/ instead of assets/04/. Arguments: id quality out."""
import sys
from pathlib import Path

from core import registry

NEXT = Path(__file__).resolve().parents[3] / "build" / "04_next"
real = registry.Asset.source


def source(self):
    p = real(self)
    q = NEXT / p.name if p else None
    return q if q and q.exists() and p.parent.name == "04" else p


registry.Asset.source = source
from tools import _bl_build  # noqa: E402,F401  (it runs when it is imported)
