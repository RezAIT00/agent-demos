"""08. SH040, The Frozen Lake. 28 mm a hand above the ice, one S-curve among the skaters. We stand in the south and look north: village, tree and aurora stand behind
everybody, and once more in the ice. The penguins sweep past the lens; then Marmalade, who loses it; then the line comes towards us with him in it."""
from lib import dp, hero_path as hp

F0, F1 = 817, 1008


def move():
    pos = [(817, (5.6, -146.6, -0.34)), (840, (4.0, -145.4, -0.36)), (856, (0.9, -140.4, -0.36)), (872, (-0.9, -134.2, -0.34)), (890, (-0.7, -132.6, -0.28)), (920, (0.1, -132.3, -0.16)), (942, (0.05, -132.0, -0.10)),
           (960, (-1.2, -134.0, -0.08)), (980, (-2.2, -137.2, -0.04)), (1008, (-1.7, -139.2, 0.0))]
    aim = [(817, (-0.6, -132.0, 0.75)), (850, (-2.2, -126.0, 0.75)), (868, (-4.2, -119.6, 0.45)), (884, (-2.6, -123.6, 0.36)), (905, (-1.4, -127.0, 0.36)), (938, (-0.8, -127.6, 0.38)), (965, (0.6, -128.4, 0.38)), (985, (3.2, -130.8, 0.36)), (1008, (2.2, -133.4, 0.36))]
    m = dp.Move(F0, F1, pos, aim, lens=[(817, 28), (846, 28), (868, 45), (886, 42), (912, 28), (1008, 28)], fstop=5.6, roll=[(817, 3), (850, 4), (888, -4), (915, -3), (940, 0), (965, 3), (1008, 1)], smooth=8, aim_smooth=10,
                focus=[(817, 9.0), (846, 8.0), (866, 15.0), (884, 9.5), (904, 6.0), (920, 5.0), (944, 4.6), (962, 6.6), (985, 7.8), (1008, 7.0)])
    return m


def apply(shot, scene, objs):
    from lib import dp_shutter
    dp.apply(shot, scene, move())
    dp_shutter.key(scene, move(), smear=9, low=0.2)                 # the pan wiped out faces and houses at half a frame (08n1); it is a quarter slower too since 08n2, 34 pixels per frame at most
