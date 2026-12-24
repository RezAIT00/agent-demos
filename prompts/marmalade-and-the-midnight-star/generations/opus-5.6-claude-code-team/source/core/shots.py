"""The shot table (contract section 3) as data. 08-DP proposes changes, 01-PIPELINE applies them. Works outside Blender too."""
import json
from dataclasses import dataclass, field
from pathlib import Path

from . import world

ROOT = Path(__file__).resolve().parent.parent
_near = {}


def _far(sid, aid):
    """True if this villager and all copies of it stay 10 m or more from the lens in this shot (assets/10/near.json) and 04 has built the light version. Copies are made from the villager in the table,
    so one near copy is enough for the usual version. Looked up every time: both files change while tools are running."""
    if not aid.startswith("CRD_") or not (ROOT / "build" / "assets" / f"{aid}__light.blend").exists():
        return False
    p = ROOT / "assets" / "10" / "near.json"
    try:
        t = p.stat().st_mtime_ns
        if _near.get("time") != t:
            _near.update(time=t, table=json.loads(p.read_text("utf-8")))
    except (OSError, ValueError):                    # not there, or being written at this moment: what was read last
        pass
    who = [v for k, v in _near.get("table", {}).get(sid, {}).items() if k.startswith(aid)]
    return bool(who) and min(who) >= 10

VALLEY = ("ENV_sky ENV_terrain ENV_lake ENV_forest ENV_viaduct ENV_mountains ENV_village ENV_mainstreet ENV_square ENV_bakery "
          "ENV_clocktower ENV_gate PRP_greattree PRP_star PRP_lamp").split()
SQUARE_ONLY = [a for a in VALLEY if a not in ("ENV_mainstreet", "ENV_bakery", "ENV_gate")]       # SH120: never in the picture, and nothing misses their light (05 and 08 compared f2241, f2353, f2474 on 22 Dec)
HERO = "CHR_marmalade:hero PRP_handlantern:hero PRP_pole".split()
FRIENDS = "CHR_pip CHR_bramble CHR_hazel CHR_fergus CHR_hoot".split()
PENGUINS = "CHR_penguin_A CHR_penguin_B CHR_penguin_C".split()
TREE = "PRP_greattree:hero"        # the first mention of an asset counts, so this stands before *VALLEY (06, 22 Dec: shots in which the tree fills the picture)
CROWD = [f"CRD_{i:02d}" for i in range(1, 25)]
PRESENTS = [f"PRP_present_{i:02d}" for i in range(1, 9)]
FLAKES = [f"PRP_snowflake_{i:02d}" for i in range(1, 7)]
STREET = "PRP_sledge PRP_broom PRP_shovel PRP_snowball PRP_songbook PRP_snowman PRP_pan PRP_lollipop".split()      # small props built by 10
BAND = "PRP_tuba PRP_violin PRP_bow PRP_baton".split()


@dataclass
class Shot:
    id: str
    first: int
    last: int
    title: str
    act: str                       # wonder, trouble, climb, joy, peace (contract section 7)
    assets: list = field(default_factory=list)
    set: str = "valley"
    subjects: list = field(default_factory=list)   # (asset id, first, last): must stay in frame; checked by validate.py
    part: str = ""                 # SH150 is assembled as two files: SH150 (A) and SH150B (B)

    def __post_init__(self):
        self.folder = self.id                      # shots/<id>/; SH150B has its own folder

    @property
    def frames(self):
        return range(self.first, self.last + 1)

    @property
    def length(self):
        return self.last - self.first + 1

    @property
    def first_bar(self):
        return (self.first - 1) // world.BAR + 1

    @property
    def asset_ids(self):
        return [a.split(":")[0] for a in self.assets]

    def quality_of(self, aid, default="mid"):
        for a in self.assets:
            i, _, q = a.partition(":")
            if i == aid:
                return q or ("light" if _far(self.id, aid) else default)
        return default


def _s(sid, first, last, title, act, assets, **kw):
    seen, out = set(), []
    for a in assets:
        if a.split(":")[0] not in seen:
            seen.add(a.split(":")[0])
            out.append(a)
    return Shot(sid, first, last, title, act, out, **kw)


M = "CHR_marmalade"
SHOTS = [
    _s("SH010", 1, 480, "The Snowflake", "wonder",
       ["PRP_snowflake:hero", *HERO, TREE, *VALLEY, "ENV_clouds", *FLAKES, "PRP_train", *PENGUINS, "CHR_hazel", "CHR_fergus", "PRP_tray", "PRP_gingerstar", *CROWD, *PRESENTS[:4], "PRP_mug", "PRP_banner", *STREET],
       subjects=[("PRP_snowflake", 1, 48), (M, 440, 480)]),
    _s("SH020", 481, 624, "Meet Marmalade", "wonder", [*HERO, TREE, *VALLEY, "PRP_snowflake:hero", "CRD_01", "CRD_06", "CRD_08", "CRD_24"], subjects=[(M, 481, 624)]),
    _s("SH030", 625, 816, "Lamplighter", "wonder", [*HERO, *VALLEY, "CHR_hazel", "CHR_bramble", "CHR_pip", "PRP_tray", "PRP_gingerstar", *PRESENTS, *CROWD[:10], "PRP_broom", "PRP_shovel", "PRP_sledge"],
       subjects=[(M, 625, 816)]),
    _s("SH040", 817, 1008, "The Frozen Lake", "wonder", [*HERO, *VALLEY, *PENGUINS, "CHR_fergus", "PRP_skates", "PRP_mug", *CROWD[:10]], subjects=[(M, 900, 1008)]),
    _s("SH050", 1009, 1152, "The Great Tree", "wonder", [*HERO, *VALLEY, *FRIENDS, *PENGUINS, "PRP_baton", "PRP_podium", *CROWD], subjects=[("PRP_star", 1120, 1152)]),
    _s("SH060", 1153, 1296, "The Star Goes Out", "trouble", [*HERO, *VALLEY, *FRIENDS, *PENGUINS, "PRP_podium", *CROWD], subjects=[("PRP_star", 1153, 1210)]),
    _s("SH070", 1297, 1440, "The Last Flame", "trouble", [*HERO, TREE, *VALLEY, "CHR_pip:hero", "CHR_bramble", "PRP_tear", *CROWD], subjects=[(M, 1405, 1440)]),
    _s("SH080", 1441, 1680, "The Climb", "climb", [*HERO, TREE, *VALLEY, *FRIENDS, *PENGUINS, *CROWD], subjects=[(M, 1441, 1680)]),
    _s("SH090", 1681, 1824, "The Top", "climb", [*HERO, TREE, *VALLEY], subjects=[(M, 1681, 1824), ("PRP_star", 1770, 1824)]),
    _s("SH100", 1825, 2016, "Ignition", "joy", [*HERO, *VALLEY, *FRIENDS, *PENGUINS, *CROWD], subjects=[("PRP_star", 1825, 1860)]),
    _s("SH110", 2017, 2208, "The Slide", "joy", [*HERO, TREE, *VALLEY, *FRIENDS, *PENGUINS, *CROWD], subjects=[(M, 2017, 2150)]),
    _s("SH120", 2209, 2496, "The Great Waltz", "joy", [*HERO, *SQUARE_ONLY, *FRIENDS, *PENGUINS, *BAND, "CHR_juniper", *CROWD], subjects=[]),
    _s("SH130", 2497, 2688, "The Sleigh", "joy", [*HERO, *VALLEY, "CHR_juniper:hero", "CHR_pip", "PRP_sleigh:hero", "PRP_train", *CROWD[:6]], subjects=[("PRP_sleigh", 2510, 2688)]),
    _s("SH140", 2689, 2976, "The Rooftop", "peace", [*HERO, *VALLEY, "CHR_pip:hero", *CROWD[:12]], subjects=[(M, 2689, 2976)]),
    _s("SH150", 2977, 3072, "The Globe, in the valley", "peace", [*HERO, *VALLEY, *FRIENDS, *PENGUINS, "CHR_juniper", "PRP_sleigh", "PRP_train", *CROWD], part="A"),
    _s("SH150B", 3073, 3216, "The Globe, on the windowsill", "peace",
       ["SET_windowsill:hero", "PRP_snowglobe:hero", "CHR_marmalade:hero", *[v for v in VALLEY], "PRP_train", *CROWD[:12]], set="windowsill", part="B",
       subjects=[("PRP_snowglobe", 3112, 3150)]),
    _s("SH160", 3217, 3360, "Merry Christmas", "peace", ["ENV_sky", "ENV_terrain", "ENV_village", "PRP_greattree", "PRP_star", "PRP_lamp"], set="title"),
]

# a two-second test shot for tools/selftest.py; it is not part of the film
TEST = _s("TST001", 1, 48, "Self-test", "wonder", [M + ":hero", "PRP_handlantern", "ENV_sky", "ENV_terrain", "ENV_square", "PRP_greattree", "PRP_star", "PRP_lamp", "CHR_pip"],
          subjects=[(M, 1, 48)])

_BY_ID = {s.id: s for s in SHOTS + [TEST]}
IDS = [s.id for s in SHOTS]

# frames on which the picture may change brightness suddenly: (first, last, why). validate.py ignores jumps here.
LIGHT_EVENTS = [(1, 4, "start"), (45, 125, "falling through cloud"), (556, 582, "sneeze and snow"), (1130, 1145, "star flicker"), (1153, 1270, "star dies, darkness"),
                (1755, 1824, "flame enters the star, pulses"), (1825, 1995, "ignition"), (2540, 2570, "firework"), (2588, 2618, "firework"), (2636, 2666, "firework"),
                (3060, 3085, "globe switch"), (3217, 3270, "stardust writes the title"), (3337, 3360, "fade out"),
                *[(f - 2, f + 14, "lamp lit") for f, _ in world.TAPPED_LAMPS]]
CUTS = [s.first for s in SHOTS]
# where the playblast and the encoder look for sound, best first
AUDIO = ["audio/final/mix.wav", "audio/mix.wav", "audio/scratch/scratch.wav", "audio/scratch.wav"]


def shot(sid):
    sid = str(sid).upper()
    if sid.isdigit():
        sid = f"SH{int(sid):03d}"
    try:
        return _BY_ID[sid]
    except KeyError:
        raise KeyError(f"no shot '{sid}'. Shots: {', '.join(IDS)}, TST001") from None


def shot_at(frame):
    """The shot file that holds a film frame (SH150B for 3073-3216)."""
    for s in SHOTS:
        if s.first <= frame <= s.last:
            return s
    raise ValueError(f"frame {frame} is outside the film (1-{world.FRAMES})")


def light_state(frame):
    """Contract section 6 for one frame, as plain numbers for defaults and checks."""
    def ramp(a, b):
        return min(1.0, max(0.0, (frame - a) / (b - a)))
    if frame <= 1152:
        st = dict(lights=1.0, star=5.0, aurora=1.0, glow=1.0)
    elif frame <= 1200:
        st = dict(lights=1.0, star=3.0, aurora=1.0 - ramp(1153, 1264), glow=1.0)
    elif frame <= 1264:
        st = dict(lights=1.0 - ramp(1201, 1264), star=0.0, aurora=1.0 - ramp(1153, 1264), glow=1.0)
    elif frame <= 1824:
        st = dict(lights=0.0, star=0.0, aurora=0.0, glow=1.0)
    elif frame <= 2016:
        st = dict(lights=ramp(1825, 1985), star=10.0, aurora=2.0 * ramp(1825, 1960), glow=1.2)
    else:
        st = dict(lights=1.0, star=7.0, aurora=1.7, glow=1.2)
    return st


assert SHOTS[0].first == 1 and SHOTS[-1].last == world.FRAMES
assert all(a.last + 1 == b.first for a, b in zip(SHOTS, SHOTS[1:])), "gap or overlap in the shot table"
