"""Tempo map of the film: 90 BPM, 3/4, 70 bars, 140 s. Frame 1 = 0 s. Beats count from 1 and may be fractional."""
SR = 48000
FPS = 24
FRAMES = 3360
SECONDS = 140.0
N = int(SR * SECONDS)
BEAT = 60.0 / 90.0
BAR = 2.0


def t(bar, beat=1.0):
    return (bar - 1) * BAR + (beat - 1) * BEAT


def f2t(frame):
    return (frame - 1) / FPS


def t2f(sec):
    return sec * FPS + 1


# contract sync points: frame -> what the ear must get there
SYNC = {97: "orchestra opens", 449: "ting, flake on nose", 561: "sneeze", 1201: "everything cuts", 1777: "flame enters the star",
        1825: "ignition", 2161: "landing", 3169: "wink ting"}
# further story beats that carry a sound
EXTRA = {465: "eyes cross", 577: "hat snow drops", 641: "lamp D", 689: "lamp F#", 737: "lamp A", 785: "lamp D", 1137: "sour note",
         1409: "idea, cello", 1585: "slip", 1601: "candy cane catch", 1801: "heartbeat", 1817: "heartbeat 2", 2129: "flies off",
         2177: "triangle", 2545: "firework", 2593: "firework", 2641: "firework", 3073: "globe switch", 3265: "title done", 3337: "fade starts"}
# shot id, first frame, last frame
SHOTS = [("SH010", 1, 480), ("SH020", 481, 624), ("SH030", 625, 816), ("SH040", 817, 1008), ("SH050", 1009, 1152), ("SH060", 1153, 1296),
         ("SH070", 1297, 1440), ("SH080", 1441, 1680), ("SH090", 1681, 1824), ("SH100", 1825, 2016), ("SH110", 2017, 2208), ("SH120", 2209, 2496),
         ("SH130", 2497, 2688), ("SH140", 2689, 2976), ("SH150", 2977, 3216), ("SH160", 3217, 3360)]
