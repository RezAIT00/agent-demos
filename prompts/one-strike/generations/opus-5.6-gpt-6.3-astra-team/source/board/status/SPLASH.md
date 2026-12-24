SPLASH v2 (11:15), S05 saved for the farm (rev 3 for f33-54, work/SPLASH/keyfade.py): all water is analytic/simulated once, stored as meshes per frame; every frame alone is right.
- S05 = shots/S05.py (owner SPLASH). Crown: publish/splash/S05/mNNN.ply (film frame - 4), foot contact f7, 1 ms per frame after it. Built by work/SPLASH/sheet.py. Drops past the lens f38-f50: mist05.npz.
- S09: publish/SPLASH.blend > SPLASH_CLASH, 4 standing crowns, node value SEC = seconds of creep. splash.clash(S) or S09's own standing(S).
- S10: splash.mask(S) -> two thin crowns at the strikes f57.6 (p1) and f65.4 (p2), meshes publish/splash/S10/a, b. No pool inside: stands on LEGS' ring water.
- core/splash.py: water_material, ply_sequence, mist, cut_hole. Velocity attribute gives motion blur.
