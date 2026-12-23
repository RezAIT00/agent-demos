"""Openings of Egypt's big deep features (numpy only; read by terrain.py and deep.py). Frame of shared/gen/deepkit.py: x along the face, z up."""
import numpy as np
from deepsd import box, ramp, vault, blob, rough, hall, crack
# ---- entry face: a royal tomb. x = 960 - r, z = height. Way in at r 1130, down to the burial hall and a shaft to the water table
def tomb_parts(x, z):
    p = dict(way=ramp(x, z, -170, 5.2, -25, -68, 4.6), hall=box(x, z, -25, 25, -68, -58.6), way2=ramp(x, z, 25, -68, 55, -84, 5.), burial=vault(x, z, 55, 110, -84, -75, 13.5), side=box(x, z, 113.2, 137, -84, -77.2), upper=box(x, z, -10, 16, -55.5, -49.6), shaft=box(x, z, 80.2, 84.8, -152, -83), cell1=box(x, z, 86.6, 101, -116, -110.4), cell2=box(x, z, 62, 78.4, -137, -131), deep=box(x, z, 60, 106, -157, -149.4)); p["door1"] = box(x, z, 109, 114, -84, -80); p["door2"] = box(x, z, 84, 87.5, -116, -112.6); p["door3"] = box(x, z, 77.5, 81, -137, -133.6); return p
def tomb(x, z): return rough(np.minimum.reduce(list(tomb_parts(x, z).values())), x, z, .30, 1.6, 3)
# ---- exit face: a spiral well like Bir Yusuf in Cairo and the lake that feeds it. x = r - 1010
TURNS = np.arange(-82., -2., 7.4)
def well_parts(x, z):
    p = dict(shaft=box(x, z, -2.7, 2.7, -88, 4.2), wheel=vault(x, z, -14, 14, -47, -41, 5.5), low=box(x, z, -2.7, 2.7, -100, -80)); L = np.full(np.shape(x), 1e9)
    for q in TURNS:
        if not -53 < q < -33: L = np.minimum(L, box(x, z, -7.8, -3.9, q, q + 3.7))
        if not -56 < q + 3.7 < -33: L = np.minimum(L, box(x, z, 3.9, 7.8, q + 3.7, q + 7.4))
    p["ramp"] = L; p["lake"] = np.maximum(blob(x, z, 4, -108, 50, 13.5, 11, .34, .10), -111.4 - z); return p
def well(x, z): return rough(np.minimum.reduce(list(well_parts(x, z).values())), x, z, .30, 1.7, 5)
# ---- rim: the gallery of the sacred bulls. x = -150 - r
NICHE = np.arange(-54, 55, 10.8)
def bulls_parts(x, z): return dict(hall=vault(x, z, -62, 62, -62, -55.5, 3.2), way=ramp(x, z, -186, 14.2, -60, -62, 4.4), store=box(x, z, 66, 92, -62, -55.4), door=box(x, z, 61, 67, -62, -58.2))
def bulls(x, z): return rough(np.minimum.reduce(list(bulls_parts(x, z).values())), x, z, .30, 1.5, 7)
# ---- exit face, under the village: a station of the Cairo metro. x = r - 560. And the alabaster cave of Wadi Sannur with the quarry shaft that found it. x = r - 826
UP, CROWN, MZ = (-138, 24.4, -58, -20.), 14.5, -18.          # everything in the station's own frame, which hangs MZ metres below the zero level: floor -62, vault from -42 up to -27.5
def vaultz(x): return -42. + CROWN * np.sqrt(np.clip(1 - (np.asarray(x, float) / 76.) ** 2, 0, 1))
def metro_parts(x, z): return dict(hall=vault(x, z, -76, 76, -62, -42, CROWN), tunl=vault(x, z, -166, -70, -62, -58.2, 2.6), tunr=vault(x, z, 70, 158, -62, -58.2, 2.6), ticket=box(x, z, -62, -6, -20, -13.6), lift=box(x, z, -38, -30, -31, -19.5), up=ramp(x, z, *UP, 4.4))
def metro(x, z): return rough(np.minimum.reduce(list(metro_parts(x, z).values())), x, z, .16, 1.6, 9)
def cave_parts(x, z): return dict(cave=np.maximum(blob(x, z, 0, -76, 55, 15.5, 21, .32, .10), -84.6 - z), shaft=box(x, z, -36.8, -31.2, -80, 12))
def cave(x, z): return rough(np.minimum.reduce(list(cave_parts(x, z).values())), x, z, .30, 1.7, 13)
# ---- the giants (CONTRACT 11), builders in big.py. n = natural cavern, b = built passages with their depth
BIG = dict(
    tura=dict(n=lambda x, z: hall(x, z, 84, 23, -104, 51), b=[(lambda x, z: ramp(x, z, 76, -103, 126, -80, 5.), 7.), (lambda x, z: box(x, z, -119, -78, -102, -95.6), 9.)]),
    temple=dict(n=lambda x, z: hall(x, z, 95, 54, -234, 53, .5, 2.2), b=[(lambda x, z: ramp(x, z, -90, -221, -150, -196, 6.), 8.)]),
    crystal=dict(n=lambda x, z: np.minimum.reduce([hall(x, z, 88, 35, -216, 57), crack(x, z, [(-78, -204), (-104, -194), (-130, -199)], 2.8), crack(x, z, [(72, -192), (98, -176), (124, -181)], 2.4), crack(x, z, [(10, -186), (22, -168), (16, -150)], 1.9)]), b=[]),
    ships=dict(n=lambda x, z: hall(x, z, 86, 24, -92, 61, .45, 3.1), b=[(lambda x, z: ramp(x, z, -84, -91, -118, -66, 4.8), 7.), (lambda x, z: vault(x, z, 80, 112, -92, -87.6, 3.), 9.)]),
    salt=dict(n=lambda x, z: hall(x, z, 84, 21, -101, 67, .6, 3.4), b=[(lambda x, z: box(x, z, 78, 118, -99, -93), 8.)]))
def bigsd(k): return lambda x, z: np.minimum.reduce([BIG[k]["n"](x, z)] + [rough(g(x, z), x, z, .3, 1.6, 17) for g, _ in BIG[k]["b"]])
DEEP = [dict(side="in", r=960., z=0., sd=tomb, kind="tomb"), dict(side="out", r=1010., z=0., sd=well, kind="well"), dict(side="rim", r=-150., z=0., sd=bulls, kind="bulls"), dict(side="out", r=560., z=MZ, sd=metro, kind="metro"), dict(side="out", r=826., z=0., sd=cave, kind="cave"),
        dict(side="in", r=690., z=0., sd=bigsd("tura"), kind="tura"), dict(side="in", r=545., z=0., sd=bigsd("temple"), kind="temple"), dict(side="out", r=700., z=0., sd=bigsd("crystal"), kind="crystal"), dict(side="rim", r=230., z=0., sd=bigsd("ships"), kind="ships"), dict(side="rim", r=-185., z=0., sd=bigsd("salt"), kind="salt")]
