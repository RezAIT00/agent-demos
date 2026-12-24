"""Lamps. A lamp without shadow does not count on chance (rule of the film, 00, 22 Dec 22:00), **except a lamp one sees through glass**, such as the street lamps: the bright globe in their glass is found by chance only, and with this line it goes out.

    from core import lamps
    l.use_shadow = False
    lamps.aim_only(l)            # right behind it; takes the lamp object or its data

Cycles finds a lamp by aiming at it and by chance, and splits the light between the two. Aiming goes through everything when the lamp casts no shadow, chance is stopped by whatever stands around it: that share is lost, more of it the
more else glows in the shot (SH080: Marmalade had less than half of his lantern's light, and it would have changed from shot to shot). With this line the lamp always gives its watts. They must be set again by the picture where a shot
was lit without it. With a shadow the line is not needed. Look at every glass near the lamp afterwards."""


def aim_only(lamp):
    d = getattr(lamp, "data", None) or lamp
    d.cycles.use_multiple_importance_sampling = False
    return lamp
