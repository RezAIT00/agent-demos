# COURT: publish/COURT.blend (round 2, black flood), under 2.5 M triangles
Collections: COURT (all) > COURT_GROUND, _WATERS, _GATE, _TORO, _SIDE, _PROPS, _MARKERS. COURT_NEAR only carries the material COURT_water_near.
Water z=0, obj["water"]=1. Stones z ~ -.034, calm (-.043) under all feet, S05 lens, S10 landing (-2.8,-2.94). Only 13 corners break the surface (max z +.016).
LOW LENS WATER (S05, S10): work/COURT/near.py. After S.env(): fl = near.prepare(S) = real ripples, meniscus, needles, petals, foam. Own water mesh: near.meniscus(obj).
Light markers: 34 empties LANTERN_* (lantern=1, power).
- big gate lantern (0,17.0,3.15) p1.5; 8 small ones y=16.6 z=3.4 x=+-4.6,3.2,6.5,7.7 p.22
- stone lanterns x=+-5.7, y=2.6 6.4 10.2 (p.26) and -4.4 -8.6 -12.8 (p.16), flame z=1.52; two are out
- pole lanterns z 3.0-3.5: x,y = -9.3,5.6 -8.9,9.9 -11.6,2.6 9.2,3.0 8.9,6.9 11.4,5.0 9.0,10.8 10.4,-1.3 11.8,.4 (p.30). NEW bell pavilion (16.2,4.2), 2 lanterns, for S09's opening angle
- side hall (camera side) x -13.4..-.6, front y=-18.6, shoji glow, marker (-7,-20.8,1.9)
Gate: columns x +-2.2 5.6 8.6, y 17..23; platform z .78, front y 15.4; lower eave y 14.2 z 6; upper eave y 15 z 11.6; ridge z 16. COURT_ROOFLIGHT is light-linked to the gate only.
Banners x=+-7..7.7 y 4.6 8.6 12.6 and y -6.7. Incense burner (-9.6,7.6). Walls x=+-22, y=+-22, 2.1 m high.
Drips, lanterns and banners: work/COURT/drips.py key_time(S), called by S.env(), CAM's slow-motion clock.
