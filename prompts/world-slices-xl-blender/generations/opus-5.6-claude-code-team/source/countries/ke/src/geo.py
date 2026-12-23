"""Kenya layout and height field, wedge-local metres"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
from geo_common import *
fbm, smooth = wd.fbm, wd.smooth
RIVER = catmull([(230, 372), (165, 398), (112, 436), (60, 476), (22, 532), (-8, 602), (-40, 664), (-52, 708), (-40, 756), (0, 812), (58, 868), (86, 938), (62, 1012), (14, 1070), (-6, 1130), (8, 1190), (14, 1260)], 24)
WZ = -1.6                              # river surface
ROAD = catmull([(6, 92), (14, 150), (36, 220), (60, 285), (88, 345), (118, 390), (151, 435), (165, 480), (152, 545), (118, 596)], 20)      # tarmac: tip, market town, bridge, savanna
TRACK = catmull([(118, 596), (100, 660), (92, 740), (118, 810), (152, 880), (168, 950), (160, 1020), (150, 1075), (175, 1120), (240, 1128), (300, 1100)], 20)      # murram: savanna, lodge, lake, tea
SPUR = catmull([(118, 596), (104, 575), (96, 548)], 10)
LTRACK = catmull([(14, 150), (-18, 215), (-52, 300), (-80, 380), (-92, 440), (-120, 500), (-150, 575), (-205, 640), (-248, 740), (-262, 830), (-270, 850)], 20)      # west track: airstrip, second village, waterhole, third village
STRIP = np.array([(-40, 208), (-130, 425)], float); STRIP_W = 9.5
BRIDGE = np.array([(123.5, 397.5), (152.0, 436.5)], float)
VILLAGE = np.array([92.0, 512.0]); V_R = 34.0
VILLAGES = [(92.0, 512.0, 34.0, 4.2), (-38.0, 448.0, 31.0, 4.6), (-272.0, 885.0, 32.0, 6.0)]
PRIDE = np.array([-166.0, 710.0])          # the lions' mound
HERD = catmull([(-330, 640), (-268, 650), (-205, 671), (-130, 692), (-84, 702), (-50, 707), (-14, 708), (40, 704), (110, 700), (190, 720), (250, 770)], 24)       # migration line
FLOWS = dict(a=[(-245, 795), (-190, 838), (-118, 868), (-52, 892), (-14, 930), (-10, 985), (-38, 1012), (-62, 975), (-82, 925), (-150, 884), (-215, 850), (-262, 812)],
             b=[(-222, 602), (-190, 582), (-134, 586), (-86, 594), (-68, 622), (-88, 648), (-134, 640), (-196, 628)],
             c=[(150, 672), (200, 666), (240, 690), (268, 732), (282, 795), (246, 834), (196, 846), (150, 812), (136, 760), (128, 706)],
             d=[(-160, 498), (-112, 470), (-86, 500), (-40, 506), (-26, 540), (-42, 582), (-90, 570), (-140, 540)],
             e=[(-20, 246), (18, 268), (22, 330), (30, 400), (60, 432), (20, 462), (-6, 398), (-30, 330), (-46, 282)])
KOP = [(-10, 128, 20, 15), (-150, 922, 30, 19), (238, 752, 26, 17), (-92, 545, 22, 14), (205, 560, 22, 13), (8, 903, 18, 11)]      # granite kopjes: x y radius height
PONDS = [(-176, 536, 13), (6, 188, 9), (196, 905, 8), (-228, 716, 7)]
LAKE = (266.0, 934.0, 88.0, 56.0, math.radians(-62)); LZ = 1.2
LODGE = np.array([124.0, 934.0]); TOWN = np.array([58.0, 285.0])
PEAKS = [(-190, 1058, 292, 86), (-166, 1046, 268, 62), (-240, 1036, 205, 62), (-134, 1074, 186, 56), (-212, 1104, 206, 58), (-276, 1082, 158, 56), (-98, 1050, 132, 50), (-204, 1010, 150, 46), (-158, 1122, 150, 52)]
TEA = [(118, 1122, 62, 24), (196, 1082, 84, 34), (284, 1070, 66, 26), (226, 1146, 66, 25), (150, 1160, 50, 18), (300, 1130, 46, 18)]
HILLS = []; FACT = (206.0, 1022.0, 40.0, 4.4)      # tea factory's levelled yard: x y radius height
HIPPO = (-24.0, 786.0, 27.0)

DIG = (706.5, -17.6, 8.0, 3.1)                       # fossil pocket in the entry face: r, z, half length, half height
BUR = (704.2, 0.75)                               # aardvark's chamber in the entry face: r, floor z
FOOT = (712.6, -7.9, 5.2, 1.35)                   # bedding plane with footprints, tilted towards the viewer: r z half length, half height
LAVA = (697.5, -27.6, 5.4, 2.3); GEODE = (717.6, -14.2, 1.25, .95); NEST = (697.2, -1.9)         # lava tube, crystal pocket, heart of the termite nest
CHAM = [(697.2, -1.9, .95, .55), (695.6, -3.1, .55, .36), (698.9, -3.3, .60, .38), (696.9, -4.3, .50, .30), (694.9, -1.2, .42, .28), (699.6, -1.6, .40, .27), (698.4, -5.1, .42, .26), (695.3, -4.9, .36, .22), (697.4, -.5, .36, .22), (700.4, -4.4, .30, .20), (694.4, -3.0, .28, .18)]      # chambers r z a b
TUN = [(0, 1), (0, 2), (0, 8), (1, 3), (1, 10), (0, 4), (2, 5), (2, 6), (3, 7), (6, 9), (3, 6), (4, 10), (5, 0), (8, 4)]
def dig(r, z):
    d, k = dig_(r, z); u = np.hypot((r-BUR[0])/1.75, (z-BUR[1]-.42)/.80) + .06*fbm(r/.6, z/.6, 3, 92); tn, _ = seg_dist(r, z, np.array([(705.4, 1.25), (707.2, 1.75), (708.6, 2.7), (709.4, 4.4)])); d = np.maximum(d, np.maximum(1.75*smooth(1.0, .60, u)**.7, .75*smooth(.46, .28, tn + .06*fbm(r/.5, z/.5, 3, 93))))
    rough = .06*fbm(r/.8, z/.5, 4, 94)
    a = np.maximum(np.abs(r-FOOT[0])/FOOT[2], np.abs(z-FOOT[1])/FOOT[3]) + .8*rough; d = np.maximum(d, smooth(1.02, .97, a)*(.66 + .80*np.clip((z-FOOT[1]+FOOT[3])/(2*FOOT[3]), 0, 1))); k = np.maximum(k, smooth(1.12, 1.04, a))                  # deeper towards the top, so the old ground faces up and out
    a = np.hypot((r-LAVA[0])/LAVA[2], np.where(z > LAVA[1]-.7, (z-LAVA[1]+.7)/(LAVA[3]+.7), (z-LAVA[1]+.7)/(LAVA[3]*.45))) + .9*rough; d = np.maximum(d, 3.9*np.clip(1 - np.clip(a, 0, 1)**5, 0, 1)**.45)
    a = np.hypot((r-GEODE[0])/GEODE[2], (z-GEODE[1])/GEODE[3]) + 1.5*rough; d = np.maximum(d, .95*np.clip(1 - np.clip(a, 0, 1)**3, 0, 1)**.5)
    near = (np.abs(r-697.4) < 5) & (z > -7) & (z < 3)
    if near.any():
        rr, zz = r[near], z[near]; q = np.full(rr.shape, 9.); wob = .05*fbm(rr/.35, zz/.35, 3, 95)
        for cr, cz, ca, cb in CHAM: q = np.minimum(q, np.where(np.hypot((rr-cr)/ca, (zz-cz)/cb) < 1.6, np.hypot((rr-cr)/ca, (zz-cz)/cb) + wob*2, 9.))
        t = np.full(rr.shape, 9.)
        for i, j in TUN: A, B = np.array(CHAM[i][:2]), np.array(CHAM[j][:2]); m = (A+B)/2 + np.array([B[1]-A[1], A[0]-B[0]])*.22; t = np.minimum(t, seg_dist(rr, zz, np.array([A, m, B]))[0])
        for sx, x0 in ((-1, 697.0), (.6, 697.8), (2.2, 698.6)): t = np.minimum(t, seg_dist(rr, zz, np.array([(x0, -1.6), (x0 + sx*.3, .4), (x0 + sx*.55, 2.6), (x0 + sx*.4, 5.0)]))[0] - .04)      # air shafts up into the mound
        e = np.maximum(.75*np.clip(1 - np.clip(q, 0, 1)**3, 0, 1)**.5, .28*smooth(.13, .06, t + wob*.4)); d2 = d[near]; d[near] = np.maximum(d2, e)
    return d, k

def dig_(r, z):
    """stepped, brushed-clean excavation. returns depth and smoothness"""
    a = np.maximum(np.abs(r-DIG[0])/DIG[2], np.abs(z-DIG[1])/DIG[3]) + .03*fbm(r/1.3, z/1.3, 4, 90); k = smooth(1.0, .95, a); k2 = smooth(1.22, 1.17, a); return 1.35*k + .65*k2 + .035*fbm(r/.5, z/.4, 4, 91)*k, k2

def box_d(x, y): return y < 0
BENCH = (-98., 1046., 68.)
def bench(x, y): return (x-BENCH[0])*.41 + (y-BENCH[1])*.91, (x-BENCH[0])*.91 - (y-BENCH[1])*.41          # along the contour, outwards
_MT = {}
def mount(x, y):
    """Mount Kenya, eroded offline by erode_ke.py. returns height, 0-1 mask, gullies (0-1: where water and snow collect)"""
    if not _MT: q = np.load(r"{{FOLDER}}\countries\ke\assets\mount2.npz"); _MT.update(z=q["z"].astype(float), fl=q["fl"].astype(float), sink=q["sink"].astype(float), rock=q["m"].astype(float), ice=q["ice"].astype(float), o=q["o"])
    x, y = np.asarray(x, float), np.asarray(y, float); a, b = (y - _MT["o"][1])/_MT["o"][2], (x - _MT["o"][0])/_MT["o"][2]; Z_ = _MT["z"]; ny, nx = Z_.shape; inside = (a > 1) & (b > 1) & (a < ny-3) & (b < nx-3); a, b = np.where(inside, a, 1.), np.where(inside, b, 1.); i, j = np.floor(a).astype(int), np.floor(b).astype(int); a, b = a-i, b-j
    w = lambda t: (((2-t)*t-1)*t/2, ((3*t-5)*t*t+2)/2, ((4-3*t)*t+1)*t/2, (t-1)*t*t/2); wa, wb = w(a), w(b); z = sum(wa[k]*wb[l]*Z_[i+k-1, j+l-1] for k in range(4) for l in range(4)); fl = _MT["fl"][i, j]; z = np.where(inside, np.maximum(z, 0), 0); fl = np.where(inside, fl, 0); m = smooth(.4, 7, z)
    if not m.any(): return z, m, fl
    return np.maximum(z, 0), m, fl
def mount_map(k, x, y):
    """rock (0-1 where the cut rock stands), sink (metres the height field steps back under it), ice (thickness)"""
    if not _MT: mount(np.zeros(1), np.zeros(1))
    a, b = (np.asarray(y, float) - _MT["o"][1])/_MT["o"][2], (np.asarray(x, float) - _MT["o"][0])/_MT["o"][2]; Z_ = _MT[k]; ny, nx = Z_.shape; ok = (a > 0) & (b > 0) & (a < ny-2) & (b < nx-2); a, b = np.where(ok, a, 0), np.where(ok, b, 0); i, j = a.astype(int), b.astype(int); a, b = a-i, b-j; return np.where(ok, (Z_[i, j]*(1-b) + Z_[i, j+1]*b)*(1-a) + (Z_[i+1, j]*(1-b) + Z_[i+1, j+1]*b)*a, 0)
def lake(x, y):
    c, s = math.cos(LAKE[4]), math.sin(LAKE[4]); dx, dy = x-LAKE[0], y-LAKE[1]; return np.hypot((dx*c + dy*s)/LAKE[2], (-dx*s + dy*c)/LAKE[3]) + .10*fbm(x/22, y/22, 4, 301) + .03*fbm(x/6, y/6, 3, 302)

def height(x, y, full=False):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.hypot(x, y); ed = (wd.HALF - np.abs(np.arctan2(x, y)))*r
    z = 3.4 + 2.6*fbm(x/170, y/170, 4, 60) + 1.0*fbm(x/45, y/45, 4, 61) + .12*fbm(x/4, y/4, 4, 62) + 5.0*smooth(.05, .5, fbm(x/120, y/120, 3, 68))*smooth(15, 60, ed)*(far := smooth(45, 110, seg_dist(x, y, HERD)[0]))
    tea = np.zeros_like(z)
    for hx, hy, hr, hh in TEA: k = np.clip(1 - ((x-hx)**2 + (y-hy)**2)/(hr*1.25)**2, 0, 1); tea = np.maximum(tea, hh*k*k*(3-2*k)*(1 + .15*fbm(x/40, y/40, 3, 63)))
    tea = tea*smooth(1.30, 2.5, lake(x, y)); fk = smooth(FACT[2]+48, FACT[2]+8, np.hypot((x-FACT[0])*.8, (y-FACT[1])*1.25)); tea = tea*(1-fk) + (FACT[3]-3.6)*fk; z = z*(1-fk) + 3.6*fk
    z = z + tea; mz, mm, mv = mount(x, y); z = z + mz; bump = np.zeros_like(z)
    for kx, ky, kr, kh in KOP: k = np.clip(1 - np.hypot(x-kx, y-ky)/(kr*1.5), 0, 1); bump = np.maximum(bump, kh*.30*k*k*(3-2*k))
    z = z + bump; d, s = seg_dist(x, y, RIVER); dn = d + 3.4*fbm(x/17, y/17, 5, 64) + 1.2*fbm(x/4.5, y/4.5, 3, 65); hw = 19 + 4*np.sin(s/60)
    hp = np.hypot(x-HIPPO[0], y-HIPPO[1]) - HIPPO[2] + 19 + 3*fbm(x/14, y/14, 4, 75); dn = np.minimum(dn, hp)                # the hippo pool: a bay in the bend
    hd, _ = seg_dist(x, y, HERD); ramp = smooth(30, 9, hd)                                   # trampled fords
    bank = smooth(hw, hw + 5 + 23*ramp, dn); bed = -4.1 + 1.3*smooth(0, hw, dn) + .5*fbm(x/9, y/9, 4, 66) + 1.5*ramp*smooth(3, hw, dn)
    gully = np.clip(1-np.abs(fbm(x/13, y/13, 3, 67))*7, 0, 1)*smooth(hw+16, hw+3, dn)*smooth(hw-2, hw+2, dn)*1.4
    z = np.where((dn < hw+40) & (far > 0), np.minimum(z, 4.5 + np.clip(dn-hw, 0, 60)*.35 + .15*np.clip(z, 0, 99)*smooth(hw, hw+40, dn)), z); z = bed*(1-bank) + (z - gully)*bank - .28*ramp*bank
    lk = lake(x, y); lm = smooth(1.28, 1.0, lk); z = z*(1-lm) + (LZ - .1 + 1.5*(np.clip(lk, .3, 1.5) - 1.0))*lm
    pd = np.full_like(z, 9.)
    for px, py, pr in PONDS: pd = np.minimum(pd, np.hypot(x-px, y-py)/pr + .12*fbm(x/6, y/6, 4, 303))
    pz = z; z = np.where(pd < 2.0, z*(smooth(1.0, 2.0, pd)) + (1-smooth(1.0, 2.0, pd))*(3.0 + np.clip(pd-1, -1, 1)*1.3), z)
    # roads: tarmac on a low bank, murram tracks with ruts, the airstrip
    rd, _ = seg_dist(x, y, ROAD); onland = dn > hw + 3; gr = smooth(11, 4.6, rd)*smooth(hw+2, hw+16, dn); rz = 4.3 + 1.2*fbm(x/90, y/90, 2, 304); z = z*(1-gr) + (rz + .25*smooth(4.5, 3.6, rd))*gr; tar = smooth(3.7, 3.45, rd)*(dn > hw+4)
    td = np.minimum(seg_dist(x, y, TRACK)[0], np.minimum(seg_dist(x, y, SPUR)[0], seg_dist(x, y, LTRACK)[0])); tr = smooth(3.2, 1.6, td)*(dn > hw + 6)*(rd > 4.5); rut = np.exp(-((np.abs(td)-.85)/.28)**2); z = z - (.1*tr + .12*rut*tr)
    a, b = STRIP; ab = b-a; L = np.hypot(*ab); ab = ab/L; u = (x-a[0])*ab[0] + (y-a[1])*ab[1]; w = np.abs((x-a[0])*ab[1] - (y-a[1])*ab[0]); out = np.maximum(w - STRIP_W, np.maximum(-u, u-L)); st = smooth(14, 1, out); z = z*(1-st) + (4.8 + .05*fbm(x/9, y/9, 3, 305))*st; strip = smooth(1.6, 0, out + 1.2*fbm(x/5, y/5, 3, 306))
    vm = np.zeros_like(z)
    for vx, vy, vr, vz in VILLAGES: k = smooth(vr+10, vr, np.hypot(x-vx, y-vy)); z = z*(1-k) + (vz + .1*fbm(x/3, y/3, 3, 70))*k; vm = np.maximum(vm, k)
    tw = smooth(62, 46, np.hypot((x-TOWN[0]-.42*(y-TOWN[1]))*1.05, (y-TOWN[1])*.60)); z = z*(1-tw) + (4.5 + .10*fbm(x/6, y/6, 3, 307))*tw*(1-tar) + z*tw*tar
    ld = smooth(40, 28, np.hypot(x-LODGE[0], (y-LODGE[1])*.9))*smooth(hw+6, hw+18, dn); z = z*(1-ld) + 5.2*ld
    pr = np.hypot((x-PRIDE[0])*.9, y-PRIDE[1]) + 1.3*fbm(x/5, y/5, 3, 74); pm = smooth(10.5, 5.0, pr); z = z + 1.6*pm
    z = np.where((ed < 40) & (dn > hw + 6), np.minimum(z, 5.5 + .5*np.clip(ed, 0, 40)), z)
    if not full: return z
    fd = np.full_like(z, 99.)
    for q in FLOWS.values(): fd = np.minimum(fd, seg_dist(x, y, np.array(q, float), True)[0])
    fl = smooth(11, 3, np.abs(fd + 5*fbm(x/14, y/14, 4, 76)))*.7*smooth(-.4, .1, fbm(x/9, y/9, 3, 77))
    wet = np.maximum(smooth(hw + 9, hw, dn), smooth(1.45, 1.1, pd)); path_ = smooth(7.5, 2.0, np.abs(hd + 5*fbm(x/15, y/15, 4, 72)))*.75*smooth(-.35, .1, fbm(x/8, y/8, 3, 73)) + ramp*smooth(hw+34, hw+12, dn)*.95
    trail = np.clip(1 - np.abs(fbm(x/60 + .3*fbm(x/15, y/15, 2, 79), y/60, 2, 78))*70, 0, 1)*.8*(1-mm)*(ed > 6)                 # game trails wander over the plain
    spoke = np.zeros_like(z)                                                                                                      # game paths that run in on every waterhole from all sides
    for i, (px, py, pr) in enumerate(PONDS):
        dx, dy = x-px, y-py; rr = np.hypot(dx, dy); near = rr < 150
        if not near.any(): continue
        q, th, bend = rr[near], np.arctan2(dy, dx)[near], fbm(x[near]/46 + 7*i, y[near]/46, 3, 91)*1.5; best = np.full(q.shape, 99.)
        for k in range(9): a = k*.698 + .5*math.sin(k*5.1 + i) + .0040*q*math.sin(k*2.3 + 2*i); t = (th + bend*np.clip(q/70, .1, 1.3) - a + math.pi) % (2*math.pi) - math.pi; best = np.minimum(best, np.abs(t)*q + (0 if k % 3 else 0) + np.where(q > 60 + 90*abs(math.sin(k*3.7 + i)), 9, 0))
        spoke[near] = np.maximum(spoke[near], smooth(2.8, .7, best)*(.55 + .45*smooth(110, 30, q)))
    big = fbm(x/165 + .35*fbm(x/40, y/40, 4, 93), y/165 + .35*fbm(x/40, y/40, 4, 94), 4, 92); keep_ = (1-mm)*(1-vm)*(1-tw)*smooth(6, 16, rd)*smooth(6, 14, td)*smooth(hw+30, hw+60, dn)*smooth(2.4, 3.6, pd)
    burn = smooth(.175, .205, big + .05*fbm(x/7, y/7, 4, 95) - .55*(1 - keep_*smooth(14, 60, hd + 26*fbm(x/24, y/24, 4, 98)))); hollow = smooth(-.10, -.30, big + .10*fbm(x/22, y/22, 4, 96))
    halo = smooth(3.8, 1.3, pd)*.95; trail = np.maximum(trail, spoke*(1-mm)*(ed > 6)); worn = np.clip(path_ + fl + tr + vm*.96 + strip + halo + trail + tw*.9 + ld*.35 + smooth(6.5, 4.0, rd)*.8*onland + smooth(hw+13, hw+3, dn)*.9 + smooth(7.5, 5.0, pr)*.8, 0, 1)
    patch = smooth(.12, .42, fbm(x/26, y/26, 5, 71)); bare = np.clip(worn + patch*.35, 0, 1); green = np.clip(smooth(hw+75, hw+12, dn)*.9 + smooth(2.6, 1.5, lk)*.5 + smooth(6, 2, pd)*.7 + hollow*.95 + smooth(.0, .35, mm)*.8, 0, 1)
    return z, dict(wet=wet, bare=bare*(1-mm), worn=worn*(1-mm), hill=np.clip(bump/2.5, 0, 1), river=1-bank, edge=np.clip(ed/40, 0, 1), mount=mm, snowy=mv, lake=lk + .22*np.clip((z-LZ-1.6)/2.0, 0, 4), green=green*(1-burn), burn=burn, tar=tar, tea=smooth(2.0, 5.0, tea)*(dn > hw+14)*(1-tr)*(ed > 14)*(1-fk))

def road_z(x, y):
    """height of the tarmac: follows the ground, spans the river on the bridge"""
    x, y = np.asarray(x, float), np.asarray(y, float)
    if not hasattr(road_z, "t"):
        P, s = resample(ROAD, 2.0); z = height(P[:, 0], P[:, 1]); d = seg_dist(P[:, 0], P[:, 1], RIVER)[0]; k = d > 41; z = np.interp(s, s[k], z[k]); z = np.convolve(np.pad(z, 6, mode="edge"), np.ones(13)/13, "valid"); road_z.t = (s, z)
    _, q = seg_dist(x, y, ROAD); return np.interp(q, *road_z.t) + .06
def free(x, y, m=0.0):
    """metres to the nearest thing that is not open savanna (negative inside it)"""
    d = seg_dist(x, y, RIVER)[0] - 27; d = np.minimum(d, np.hypot(x-HIPPO[0], y-HIPPO[1]) - HIPPO[2] - 6); d = np.minimum(d, seg_dist(x, y, ROAD)[0] - 6)
    for q in (TRACK, LTRACK, SPUR): d = np.minimum(d, seg_dist(x, y, q)[0] - 3)
    for a, b, r, _ in VILLAGES: d = np.minimum(d, np.hypot(x-a, y-b) - r - 5)
    d = np.minimum(d, np.hypot((x-TOWN[0]-.42*(y-TOWN[1]))*1.05, (y-TOWN[1])*.60) - 56); d = np.minimum(d, (lake(x, y) - 1.35)*50)
    for a, b, r in PONDS: d = np.minimum(d, np.hypot(x-a, y-b) - r*1.5)
    for a, b, r, _ in KOP: d = np.minimum(d, np.hypot(x-a, y-b) - r)
    q = np.hypot((x+190)/np.where(x < -190, 196, 186), (y-1062)/np.where(y < 1062, 142, 170)); d = np.minimum(d, (q-.97)*150)
    for a, b, r, _ in TEA: d = np.minimum(d, np.hypot(x-a, y-b) - r*1.05)
    a, b = STRIP; u = b-a; L = np.hypot(*u); u = u/L; t = (x-a[0])*u[0] + (y-a[1])*u[1]; w = np.abs((x-a[0])*u[1] - (y-a[1])*u[0]); d = np.minimum(d, np.maximum(w - STRIP_W - 2, np.maximum(-t, t-L)))
    return np.minimum(d, np.hypot(x-LODGE[0], y-LODGE[1]) - 34) - m
