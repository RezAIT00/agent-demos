"""08. Writes shots/<id>/MARKS.md for every shot: where the camera is, who stands where, where they look. Numbers come from camera.py, hero_path.py and stage.py; the words are here.
    python assets/08/tools/marks.py            after every change of a camera"""
import sys
from pathlib import Path

import numpy as np

sys.path[:0] = [".", "assets/08/tools"]
from plot import load                                              # noqa: E402
from where import people                                           # noqa: E402
from core import shots                                             # noqa: E402

T = {  # words; numbers are measured
    "SH010": ("Flake, then village, then cat. One take.", [1, 48, 72, 97, 144, 192, 200, 212, 240, 288, 336, 384, 420, 449, 480],
              ["Hero flake: `lib/flight010.py` `flake(f)`. Until f449 it is keyed by camera.py, from f441 on it eases on to `ATT_PRP_snowflake` (or `hp.nose`) and stays there.",
               "Marmalade: (0, -14.5), yaw 0. The lens comes from his **left** (picture: he looks slightly left past us) and ends three-quarter, 5 m away. Until f430 he looks at the street, then at the flake, never into the lens.",
               "Train f200: I am at (-3, -186.5, 9.6), 4 m south of the rail, look west at the locomotive's face, then hop over the tender through the steam (f206-218). The penguin waves from the first carriage, south side: x 0.20 to 0.32 in the picture f186-201.",
               "Free for me: x -1.6..1.6 in the street, 1.1 m round the path on the ice."]),
    "SH020": ("One face.", [481, 552, 561, 575, 624], ["Marmalade: (0, -14.5), yaw 0. The lens stands 8 degrees to his **right**, 4.5 m away, at z 0.99. SH010 ended 21 degrees to his left and wider, so the cut changes size and side.",
              "Eyeline: flake until f561, then a look round, f606 the grin goes **into the lens**: (-0.48, -18.7, 0.98).", "Free: 1.45 m high above him, 0.9 m to both sides at his depth. In the sneeze the picture recoils 7 cm and dips 5 cm."]),
    "SH030": ("Marmalade runs towards us up the street, the lamps he has lit behind him.", [625, 641, 657, 673, 689, 713, 737, 761, 785, 800, 816],
              ["Marmalade: `hp.track('pos', 625, 816)`. The lens goes backwards in front of him, three-quarter on the side of the road (compass 102 to 146 seen from him), 4.2 m away, 3.3 m at the end: his face must be seen.",
               "The lens is low (z 0.62 to 0.80) and tilted up, so the lamp glass is in the picture on every tap.", "Hazel stays on the right of him in the picture. At f665-677 they are close: the star passes in front of him, not behind Hazel.", "Bramble comes in from the right at about f740 and ends behind him on the left. Free for me: x -0.2 to 1.9 from y -52 to -27, 0.8 m round the lens."]),
    "SH040": ("Skaters between two auroras, then one who thinks he can.", [817, 833, 850, 862, 873, 885, 897, 913, 929, 945, 965, 985, 1008],
              ["The lens is south of everybody, 24 to 60 cm above the ice, looks north. It goes through the middle of the figure eight f850-870 (penguin C passes 1.2 m away on f862), then waits for Marmalade at (-0.8, -132.8).", "Fergus is in the picture until f853.",
               "Marmalade's proud glide f862-897 comes towards the lens, 0.15 to 0.41 of the picture high. He loses it at `stage.WOBBLE`, 4.6 m from the lens, f897-945. The line leaves to the right (east) and curves back towards us.", "Eyeline: his fright goes **into the lens** about f905."]),
    "SH050": ("His ears, the crowd, then the tree, then the star.", [1009, 1030, 1045, 1066, 1090, 1115, 1137, 1152],
              ["Marmalade: mark (0, -14.5), yaw 180. We see hat and ears from behind, at the left third. Pip beside him on the right.", "Hoot stays in the picture until f1046, at the right third.", "Free: a tube of 1 m from (0.6, -18.1, 1.3) up to (0.5, -11.8, 18.5). From f1050 nobody on the ground is seen any more except as small lit faces."]),
    "SH060": ("The star over everything it lights; then the dark; then a cat with one flame.", [1153, 1201, 1212, 1222, 1232, 1242, 1252, 1262, 1274, 1296],
              ["The lens is **behind** the star and looks south, for the only time in the film. It sinks down the west side of the tree f1212-1262, 2.6 m clear of the boughs, while street, gate, lake and rim go out below (f1236-1264).",
               "Marmalade: mark (0, -14.5), yaw 180, so we see his face. He enters from below on f1252, full figure f1262-1296. Frozen until about f1258, lantern up f1262, down f1284. His right side (lantern, Pip) is on the **left** of the picture.",
               "Free for me: x -2.8..-1.2, y -11..-9.5 on the ground, and the line from there to the two. Eyes go to the dead star: up and to our left past the lens, not into it."]),
    "SH070": ("His face, Pip's face, his face, his eyes.", [1297, 1335, 1350, 1366, 1388, 1404, 1416, 1440],
              ["We look south, so +X is on the **left** of the picture: Pip and lantern left, Marmalade right of the middle.", "Marmalade (0, -14.5), Pip `stage.SQUARE_SPOTS`, both face the tree (yaw 180).", "On Pip f1345-1392, z 0.5, 2.6 m away: the left cheek with the tear is on our side.",
               "Eyelines: the dark star is above us, so eyes go up past the top of the picture, 70 degrees is too much: aim at (0, -4, 9). Flame: `hp.lantern`. f1409 ears: 3.5 m away, both ears and the hat are in the picture."]),
    "SH080": ("One small climber with a lantern, the valley sinking behind him.", [1441, 1470, 1500, 1535, 1562, 1585, 1601, 1615, 1630, 1655, 1680],
              ["Marmalade: `hp.CLIMB`. The lens is 3.5 to 4 m **ahead of him and above**, looks back and down past his face to the square; at the end it is below him, the star over him.", "Slip (f1590-1615): the lens stays on the side of the firm bough, so that he swings towards us. Asked of 09: face to compass -88 there."]),
    "SH090": ("A black cut-out on the moon, then his face.", [1681, 1712, 1735, 1755, 1777, 1801, 1812, 1824],
              ["Until f1716 Marmalade right, star left, moon behind his head. Then the lens goes 30 degrees round to the star's side and close: his face at 42 degrees on f1777, from below on f1801-1812, 40 degrees on the gasp f1824.", "Lantern and paws stay below his chin, seen from (-1.4, -3.0, 24.3)."]),
    "SH100": ("The star is born and takes the valley.", [1825, 1834, 1850, 1868, 1889, 1912, 1940, 1985, 2016],
              ["Thrown back from f1834. Front on the ground f1889, seen from 43 m up; at f1985 we hang at (-2.6, -245, 66).", "The golden light on snow and roofs is mine (`L8_dawn`, reads 07's WAVE.radius); the ring of sparks is 07's."]),
    "SH110": ("Marmalade on the red garland.", [2017, 2030, 2050, 2085, 2110, 2129, 2140, 2150, 2161, 2180, 2208],
              ["`hp.track('pos')`. The lens is **ahead of him** from the first frame, 4.8 m outside him; from f2110 it flies backwards in front of him, over Bramble's head (z 2.8-3.1), and is at rest 4.5 m behind the drift from f2168.",
               "Free for me: f2104-2150 a tube of 0.8 m from (10.6, 4, 3) over (8.7, -9.9, 2.75) and (8.1, -15, 3.05) to (7.9, -22.5, 0.8). Nobody of the crowd higher than 2.2 m under it.", "Snow of the landing must have fallen by f2168: the ear comes on f2170."]),
    "SH120": ("First the two of them, then everybody, then the two again.", [2209, 2235, 2250, 2300, 2350, 2400, 2440, 2465, 2496],
              ["Bow at `stage.HERO_BOW`, seen from the south-east, 5.8 to 4.3 m away, from 0.66 m: below the brim of his hat. He leaves the right edge of the picture on f2242 and is **not seen f2246-2360**: the jump to `stage.waltz('hero')` at f2251-2256 is safe.", "The lens runs on r = 13 to 13.4, clockwise, and rests from f2468 at (-3.9, 12.4), 3.8 m from the couple."]),
    "SH130": ("The sleigh against the sky.", [2497, 2530, 2545, 2560, 2576, 2593, 2607, 2622, 2640, 2664, 2688],
              ["Lens on Pip's side ahead of them until f2545, **behind and above the back board** f2574-2606 (4.1 m back, 3 m up: both heads low in the picture, the second burst f2593 over them), then his side: his face from f2612, 3.9 m away at the end.", "Eyelines: the village below us until f2545, the bursts, f2612-2636 the laugh to his left (that is where the lens is), a look at the train, from f2660 to us."]),
    "SH140": ("Two friends, a tree, a star. Then two faces.", [2689, 2712, 2752, 2785, 2805, 2850, 2884, 2925, 2976],
              ["`stage.ridge()`: Pip on his left, west of him, nearer to the lens at the end.", "South-west of them until f2745: moon, tree and star on the left, the two small and dark on the **right against the sky** (x 0.67, tree x 0.36), tree sharp f2722-2744, across the ridge west of them at f2803, in front of them and **below their faces** from f2850: open sky with aurora behind them, no gable.",
               "Eyelines: the star, which is behind us and above: from the final camera it is 31 degrees up. The slow blink f2949-2964 with the face towards the star, not into the lens."]),
    "SH150": ("The village leaves us.", [2977, 2992, 3010, 3025, 3040, 3058, 3072], ["The two on the ridge as at the end of SH140, seen from the south-west until about f3000, right of the tree (x 0.62).", "Same side as the start of SH140, further away: the film leaves the way it came.", "`lib/globe150.py`: positions in globe radii from (0, -60, 30), 155 m each."]),
    "SH150B": ("A globe on a sill, then an eye.", [3073, 3083, 3096, 3108, 3120, 3134, 3156, 3169, 3216],
               ["Same curve, 0.155 m a radius, from (0, 0, 0.21).", "Until f3118 the globe should be alone with the room: Marmalade far and soft in the back. He looms in f3118-3140.",
                "Wink f3169: the lens is at **(0.050, -0.614, 0.268)** and looks past the globe on its right side, so that one eye stands free beside the glass and winks (09's aim)."]),
    "SH160": ("The title.", [3217, 3270, 3336, 3360], ["Focus is a plane 2.5 m in front of the lens: the title belongs there. The picture is 1.80 m wide and 0.75 m high at that distance."]),
}

for sid, (subject, F, notes) in T.items():
    m, S = load(sid), shots.shot(sid)
    L = [f"# {sid} {S.title}, f{S.first}-{S.last}: marks", "", f"**The picture is about:** {subject}", "", "Written by `assets/08/tools/marks.py` from `camera.py`, `lib/hero_path.py` and `lib/stage.py`. Do not edit; ask 08.", ""]
    L += [f"- {n}" for n in notes] + ["", "| Frame | Camera x, y, z | Looks at | Lens | Focus | In the picture (x from the left, y from the bottom, 0-1; metres from the lens) |", "|---|---|---|---|---|---|"]
    for f in F:
        i = f - S.first
        who = []
        for n, (p, h) in people(sid, f).items():
            x, y, z = m.project(f, p)
            if n != "M.feet" and z > 0 and -0.02 < x < 1.02 and -0.05 < y < 1.05:
                who.append(f"{n.replace('M.head', 'Marmalade').replace('peng', 'penguin ')} {x:.2f}, {y:.2f} ({np.linalg.norm(np.asarray(p, float) - m.pos[i]):.1f} m)")
        d = 3 if sid == "SH150B" else 2
        L.append("| {} | {} | {} | {:.0f} | {:.2f} | {} |".format(f, ", ".join(f"{v:.{d}f}" for v in m.pos[i]), ", ".join(f"{v:.{d}f}" for v in m.aim[i]), m.lens[i], m.focus[i], "; ".join(who)))
    Path(f"shots/{sid}/MARKS.md").write_text("\n".join(L) + "\n", "utf-8")
print("written", len(T))
