"""08. SH130, The Sleigh. Flying with them: ahead of them on Pip's side with the tree and the star going by; then the lens comes round behind the back board and looks up past their two heads into sky, aurora and the second firework
(f2593) while the sleigh dives; it comes down on Marmalade's side, sees him laugh, the train racing below and the third firework (f2641), and closes in until he looks at us. From f2622 the lens looks behind the seat, so that Juniper's hindquarters are out of the picture from f2640 (00, 09)."""
import numpy as np

from core import allow
from lib import dp, stage

F0, F1 = 2497, 2688
# from the sleigh, level axes that turn with it: (compass from its nose, + to its right, going round behind it; metres away; metres up)
REL = [(2497, (44, 8.4, 1.5)), (2520, (49, 7.6, 1.45)), (2539, (55, 6.2, 1.5)), (2556, (84, 5.0, 1.8)), (2574, (144, 4.4, 1.95)), (2591, (200, 4.5, 1.75)), (2605, (222, 4.5, 1.50)), (2620, (262, 4.5, 1.25)),
       (2636, (292, 4.3, 1.05)), (2656, (310, 3.4, 1.05)), (2688, (318, 2.75, 1.25))]          # from f2650 between Juniper's hindquarters and the sleigh: she is out of the picture while he laughs (00)
# what the lens looks at: metres ahead of the seat, metres up
AIM = [(2497, (1.6, 1.75)), (2540, (1.2, 1.75)), (2558, (0.8, 1.70)), (2574, (1.2, 1.80)), (2590, (1.6, 1.95)), (2606, (1.4, 1.75)), (2622, (0.45, 1.55)), (2640, (-0.85, 1.55)), (2656, (-1.25, 1.55)), (2670, (-1.05, 1.52)), (2688, (-0.40, 1.45))]          # the view rises: sky, aurora and burst fill the upper half (00); from f2640 6 degrees further right, so that Juniper's tail is gone at f2648 and does not hang at the left edge (23 Dec)


def frame():
    """Smoothed place of the sleigh, its nose and its right side: the camera does not rock with it."""
    S = [stage.sleigh(f) for f in range(F0 - 24, F1 + 25)]
    P, Y = np.array([s.pos for s in S]), np.unwrap([s.yaw for s in S])
    g = np.exp(-0.5 * (np.arange(-24, 25) / 7.0) ** 2)
    g /= g.sum()
    P, Y = np.stack([np.convolve(P[:, i], g, "valid") for i in range(3)], 1), np.convolve(Y, g, "valid")
    return P, np.stack([np.sin(Y), -np.cos(Y), 0 * Y], 1), np.stack([-np.cos(Y), -np.sin(Y), 0 * Y], 1)


def move():
    P, fw, rt = frame()
    up = np.array([0, 0, 1.0])
    az, r, z = dp.curve(REL, F0, F1, 9, "spline").T[:, :, None]
    pos = P + r * (fw * np.cos(np.radians(az)) + rt * np.sin(np.radians(az))) + up * z
    lead, high = dp.curve(AIM, F0, F1, 9).T[:, :, None]
    aim = P + fw * lead + up * high
    return dp.Move(F0, F1, pos, aim, lens=[(2497, 24), (2545, 24), (2575, 26), (2606, 26), (2640, 25), (2688, 28)], fstop=5.6, focus=P + up * 1.3, roll=[(2497, -4), (2556, -3), (2594, 0), (2624, 4), (2650, 3), (2688, 1)], smooth=6)


def apply(shot, scene, objs):
    from lib import dp_shutter
    dp.apply(shot, scene, move())
    allow.add("subject", F0, F1, "the sleigh is whole in the picture (seen at f2556, f2604, f2652); the point that is measured lies under it, between the runners", who="PRP_sleigh")
    dp_shutter.key(scene, move(), [(2545, 2585)], hold=0.2)          # the lens turns 2 to 3 degrees per frame: at 0.5 the paw firework is a bundle of strokes (07)
