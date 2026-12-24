"""02. SH060, SH070, SH080: mixes of layers.py with t_dark.py. One small warm flame, one teal edge, a night in blue, teal and violet."""
SKY = lambda k: dict(t_sky_top=(0.10 * k, "#6C5CFF"), t_sky_north=(0.08 * k, "#3FD8D0"), t_sky_east=(0.07 * k, "#4CC8E8"), t_sky_south=(0.07 * k, "#8A86FF"), t_sky_west=(0.10 * k, "#9A62FF"))
def who(p, flame, low, l, r, top, front, warm="#FFC48A", rim="#4FD0E0"):
    return {f"t_flame_{p}": (flame, warm), f"t_low_{p}": (low, warm), f"t_rim_l_{p}": (l, rim), f"t_rim_r_{p}": (r, rim), f"t_rim_top_{p}": (top, "#6F9CFF"), f"t_front_{p}": (front, "#8FA8FF")}
MIX = {
    "now": {},
    "a": dict(who("m", 0.25, 0.10, 0.5, 2.0, 0.6, 0.03), key_marmalade=0.5, rim_marmalade=0.5, **SKY(0.5)),
    "b": dict(who("m", 0.45, 0.20, 0.8, 3.5, 1.0, 0.05), key_marmalade=0.3, rim_marmalade=0.3, **SKY(1.0)),
}
MIX.update({
    "c8": dict(who("m", 0.9, 0.35, 0.8, 2.2, 0.9, 0.12, rim="#5AB0F0"), key_marmalade=0.3, rim_marmalade=0.5, **SKY(1.2)),
    "d8": dict(who("m", 1.3, 0.5, 1.2, 3.2, 1.4, 0.20, warm="#FFB878", rim="#5AB0F0"), key_marmalade=0.3, rim_marmalade=0.5, moon=1.3, **SKY(1.8)),
    "c7": dict(who("m", 0.6, 0.25, 0.3, 0.7, 0.8, 0.05, rim="#5AB0F0"), **{**who("pip", 0.4, 0.15, 0.3, 0.6, 0.6, 0.05, rim="#5AB0F0")}, key_marmalade=0.4, **SKY(1.0)),
    "d7": dict(who("m", 0.45, 0.45, 0.5, 1.1, 1.2, 0.08, rim="#6CA8FF"), **{**who("pip", 0.4, 0.15, 0.3, 0.6, 0.6, 0.05, rim="#6CA8FF")}, key_marmalade=0.2, moon=1.3, **SKY(1.6)),
})
B7 = {k: v for k, v in MIX["c7"].items()}
MIX.update({
    "h7a": B7,
    "h7b": dict(B7, _hold=dict(fur=(0.16, 0.14), turn=0.15, rest=(0.30, 0.42))),
    "h7c": dict(B7, _hold=dict(fur=(0.05, 0.15), turn=0.22, rest=(0.30, 0.42), deep=(0.0, 0.42))),
    "h7d": dict(B7, _hold=dict(fur=(0.05, 0.15), turn=0.30, rest=(0.35, 0.50), deep=(0.10, 0.42), air=(0., 0.), air_pure=(0., 0.)), t_front_m=(0.10, "#8FA8FF"), t_flame_m=(0.75, "#FFC48A")),
})
MIX.update({
    "c6": dict(who("m", 0.35, 0.10, 0.4, 0.8, 0.6, 0.04, rim="#5AB0F0"), **{**who("pip", 0.30, 0.10, 0.4, 0.4, 0.5, 0.04, rim="#5AB0F0")}, key_marmalade=0.5, key_pip=0.5, **SKY(1.0)),
    "d6": dict(who("m", 0.70, 0.20, 0.6, 1.2, 0.9, 0.06, rim="#5AB0F0"), **{**who("pip", 0.60, 0.20, 0.6, 0.6, 0.8, 0.06, rim="#5AB0F0")}, key_marmalade=0.3, key_pip=0.3, moon=1.2, **SKY(1.6)),
})
