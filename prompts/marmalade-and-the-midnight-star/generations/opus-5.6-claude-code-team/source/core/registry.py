"""Every asset of the film: owner, kind, size, colours for its stand-in, controls, and where it stands by default.

An asset module is assets/<owner>/<asset_id>.py. Families may share one file: CRD_07 is looked up as CRD_07.py, then CRD.py;
PRP_present_12 as PRP_present_12.py, then PRP_present.py; CHR_penguin_B as CHR_penguin_B.py, then CHR_penguin.py. A family module's
build takes a second argument: build(quality, asset_id). ENV_sky may also live in lib/sky.py.
"""
import inspect
from dataclasses import dataclass, field
from pathlib import Path

from . import world

ROOT = Path(__file__).resolve().parent.parent
QUALITIES = ("proxy", "mid", "hero")

# Contract section 10, plus two additions: `dist` drives the train (metres along the rail), and `dark` (0-1) is the front of the darkness.
# A light is on where  lit_at < wave  and  lit_at > dark  (lit_at: 0 at the star or the tree, 1 at the far end). `wave` alone cannot put lights
# out from the tree outwards, because lowering it darkens the farthest lights first.
CONTROLS = {
    "PRP_greattree": {"wave": 1.0, "glow": 1.0, "dark": 0.0},
    "ENV_village": {"wave": 1.0, "glow": 1.0, "dark": 0.0},
    "ENV_forest": {"wave": 1.0, "dark": 0.0},
    "PRP_lamp": {"on": 0.0},
    "PRP_star": {"glow": 5.0, "flicker": 0.0, "crack": 0.0},
    "PRP_handlantern": {"flame": 1.0, "door": 0.0},
    "ENV_sky": {"aurora": 1.0, "aurora_hue": 0.0, "moon": 1.0, "stars": 1.0},
    "PRP_train": {"dist": 0.0},
}
RANGES = {"wave": (0, 1), "dark": (0, 1), "glow": (0, 2), "on": (0, 1), "flicker": (0, 1), "crack": (0, 1), "flame": (0, 1), "door": (0, 1),
          "aurora": (0, 2), "aurora_hue": (0, 1), "moon": (0, 1), "stars": (0, 1), "dist": (-100000, 100000)}


@dataclass
class Asset:
    id: str
    owner: int
    kind: str                       # biped, quadruped, prop, env, set, sky, lamps
    height: float = 0.0
    place: tuple = (0.0, 0.0, 0.0)  # where assemble puts it; ENV_ assets are already built in place
    look: dict = field(default_factory=dict)

    @property
    def controls(self):
        return CONTROLS.get(self.id, {})

    @property
    def family(self):
        """Names under which its module may be found, most specific first."""
        out, parts = [self.id], self.id.split("_")
        while len(parts) > 1:
            parts = parts[:-1]
            if len(parts) > 1 or parts[0] == "CRD":
                out.append("_".join(parts))
        return out

    def source(self):
        """Path of the module that builds it, or None while it does not exist."""
        if self.id == "ENV_sky" and (ROOT / "lib" / "sky.py").exists():
            return ROOT / "lib" / "sky.py"
        folder = ROOT / "assets" / f"{self.owner:02d}"
        for name in self.family:
            p = folder / f"{name}.py"
            if p.exists():
                return p
        return None

    @property
    def is_character(self):
        return self.kind in ("biped", "quadruped")


ASSETS = {}


def _add(aid, owner, kind, height=0.0, place=(0.0, 0.0, 0.0), **look):
    ASSETS[aid] = Asset(aid, owner, kind, height, tuple(place), look)


# ---- cast (look: read by core/standins.py)
_add("CHR_marmalade", 3, "biped", 1.20, world.MARMALADE_MARK, species="cat", fur="#E8862E", light="#FFF0D8", coat="#1F4A33", eye="#2FA55A",
     hat="slouch", hat_color="#C8262E", scarf="#D22B33", dark="#A8541A")
_add("CHR_pip", 4, "biped", 0.45, species="mouse", fur="#9A9CA6", light="#D9D4D6", coat="#7C8FB8", eye="#3A2A22", hat="bobble", hat_color="#2F62B5",
     hands="#D9A21E", nose="#F08FA6")
_add("CHR_bramble", 4, "biped", 2.20, species="bear", fur="#5A3520", light="#A9764C", coat="#A8322C", eye="#2A1A12", nose="#1C120D")
_add("CHR_hazel", 4, "biped", 1.15, species="rabbit", fur="#E9D3B2", light="#FFF6E6", coat="#7A9A6A", eye="#6A4422", apron="#F5F2EA", nose="#E79AA0")
_add("CHR_fergus", 4, "biped", 1.35, species="fox", fur="#C4501E", light="#FBF1E2", coat="#5B4632", eye="#C98A1C", scarf="#1E2B52", dark="#3A1E14")
for _k, _c in (("A", "#D22B33"), ("B", "#2E9A4A"), ("C", "#E0A92A")):
    _add(f"CHR_penguin_{_k}", 4, "biped", 0.70, species="penguin", fur="#26304A", light="#F7F6F2", coat="#26304A", eye="#241A16", bow=_c, nose="#F09A2C", variant=_k)
_add("CHR_hoot", 4, "biped", 0.90, species="owl", fur="#8A6440", light="#E4CBA2", coat="#23262E", eye="#E8A020", nose="#D9A24A")
_add("CHR_juniper", 4, "quadruped", 1.60, species="reindeer", fur="#8C6243", light="#D9BC98", coat="#C22A30", eye="#2A1A14", nose="#3A2420")

_CROWD = [("cat", 1.05, "#7C7F88", "#3F6FA0"), ("rabbit", 1.00, "#A98A6B", "#B5493F"), ("mouse", 0.48, "#B59C84", "#4F8A58"), ("fox", 1.25, "#D2773A", "#6B4A8A"),
          ("bear", 1.80, "#7A5434", "#3E5C88"), ("cat", 1.15, "#3A3536", "#C98A2A"), ("mouse", 0.42, "#8D8F99", "#C2473F"), ("rabbit", 1.10, "#D9CBBE", "#4A5F8F"),
          ("owl", 0.80, "#9A7A58", "#7A3B4A"), ("cat", 0.70, "#E9B06A", "#5B8F6A"), ("fox", 0.80, "#B85A2A", "#3F7F86"), ("bear", 1.30, "#A67C52", "#A8443A"),
          ("rabbit", 0.65, "#EDE4DA", "#C96A8A"), ("mouse", 0.50, "#6F6A70", "#D0A030"), ("cat", 1.20, "#D8CDBE", "#6A3F5A"), ("penguin", 0.62, "#2A3348", "#2A3348"),
          ("bear", 2.00, "#3F2C22", "#6F7F4A"), ("fox", 1.30, "#8A8078", "#A8402F"), ("rabbit", 1.18, "#7B6552", "#C9A04A"), ("owl", 0.70, "#C9B08A", "#3F5A7A"),
          ("cat", 0.62, "#8A5A3A", "#B03A48"), ("mouse", 0.46, "#CDBBA8", "#5A6FB0"), ("bear", 0.95, "#B98A5E", "#4A8A7A"), ("rabbit", 1.05, "#5F5A5C", "#D8C8A8")]
CROWD_HATS = ("bobble", "none", "slouch", "none", "bobble", "none", "slouch", "none")
for _i, (_s, _h, _f, _c) in enumerate(_CROWD, 1):
    _add(f"CRD_{_i:02d}", 4, "biped", _h, species=_s, fur=_f, light="#EFE4D2", coat=_c, eye="#3A2A20", hat=CROWD_HATS[_i % 8],
         hat_color=_CROWD[(_i * 7) % 24][3], **({"scarf": _CROWD[(_i * 5) % 24][3]} if _i % 3 == 0 and _s not in ("penguin", "owl") else {}))

# ---- places
_add("ENV_sky", 2, "sky")
_add("SET_lookdev", 2, "set")
for _n in ("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_bakery", "ENV_clocktower", "ENV_gate"):
    _add(_n, 5, "env")
_add("SET_windowsill", 5, "set")
for _n in ("ENV_terrain", "ENV_lake", "ENV_forest", "ENV_viaduct", "ENV_mountains", "ENV_clouds"):
    _add(_n, 6, "env")
_add("PRP_greattree", 6, "env", 24.0)

# ---- props (built at their own origin, facing -Y)
_add("PRP_snowflake", 7, "prop", 0.10, (0, -330, 180))
for _i in range(1, 7):
    _add(f"PRP_snowflake_{_i:02d}", 7, "prop", 0.05, (0.4 * _i - 1.4, -329.0 + 0.3 * _i, 180 + 0.12 * (_i % 3)))
_add("PRP_star", 7, "prop", 1.6, world.STAR)
_add("PRP_handlantern", 7, "prop", 0.24)
_add("PRP_lamp", 7, "lamps", 3.0)
_add("PRP_pole", 7, "prop", 1.9)
_add("PRP_train", 7, "prop", 3.6)
_add("PRP_sleigh", 7, "prop", 1.3)
_add("PRP_snowglobe", 7, "prop", 0.36)
_add("PRP_tuba", 7, "prop", 1.1)
_add("PRP_violin", 7, "prop", 0.42)
_add("PRP_bow", 7, "prop", 0.44)
_add("PRP_baton", 7, "prop", 0.26)
_add("PRP_tray", 7, "prop", 0.05)
_add("PRP_gingerstar", 7, "prop", 0.12)
for _i in range(1, 21):
    _add(f"PRP_present_{_i:02d}", 7, "prop", 0.22 + 0.04 * (_i * 7 % 6))
_add("PRP_mug", 7, "prop", 0.10)
_add("PRP_banner", 7, "prop", 0.6)
_add("PRP_skates", 7, "prop", 0.06)
# small props of the ensemble scenes, built by 10 in assets/10/
for _n, _h in (("sledge", 0.35), ("broom", 1.0), ("shovel", 1.0), ("snowball", 0.09), ("songbook", 0.16), ("snowman", 1.1), ("podium", 0.22), ("pan", 0.12),
               ("lollipop", 0.30), ("tear", 0.012)):
    _add(f"PRP_{_n}", 10, "prop", _h)

# ---- working examples to copy, assets/01/. Not in the film; the self-test builds them
_add("PRP_example", 1, "prop", 0.2)
_add("CHR_example", 1, "biped", 1.0, species="mouse", fur="#7FA8C9", light="#FFFFFF", coat="#7FA8C9", eye="#15121A")
for _i in range(1, 5):                                               # used for a moment by tools/usertest.py
    _add(f"PRP_test{_i}", 1, "prop", 0.2)


def get(aid):
    try:
        return ASSETS[aid]
    except KeyError:
        import difflib
        near = difflib.get_close_matches(aid, ASSETS, 3)
        raise KeyError(f"unknown asset '{aid}'. Did you mean {', '.join(near) or 'one from core/registry.py'}? "
                       f"New assets are added to core/registry.py by 01-PIPELINE") from None


def by_owner(nn):
    return [a for a in ASSETS.values() if a.owner == int(nn)]


def call_build(module, quality, aid):
    """Call module.build with the arguments it accepts."""
    n = len(inspect.signature(module.build).parameters)
    return module.build(*((quality, aid)[:n]))
