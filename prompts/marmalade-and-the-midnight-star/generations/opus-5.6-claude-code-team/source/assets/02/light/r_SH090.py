"""02. SH090: mixes of layers.py with t_dark.py."""
Q8 = dict(cap=(.18, .50), fur=(.05, .15), turn=.08, air=(0., 0.), air_pure=(0., 0.))
RIM = lambda k: dict(t_rim_l_m=(k, "#4FC4E8"), t_rim_r_m=(k * 0.5, "#6F9CFF"), t_rim_top_m=(k * 0.35, "#4FC4E8"))
V = lambda k: dict(t_sky_top=(0.10 * k, "#6C5CFF"), t_sky_north=(0.06 * k, "#3FD8D0"), t_sky_east=(0.05 * k, "#4CC8E8"), t_sky_south=(0.06 * k, "#8A86FF"), t_sky_west=(0.10 * k, "#9A62FF"))
MIX = {
    "now": {},
    "a": dict(_hold=Q8, star=0.5, g_starglass=0.6, g_starcore=0.5, **RIM(1.5), **V(0.3)),
    "b": dict(_hold=Q8, star=0.5, g_starglass=0.6, g_starcore=0.5, **RIM(3.0), **V(0.6)),
}
