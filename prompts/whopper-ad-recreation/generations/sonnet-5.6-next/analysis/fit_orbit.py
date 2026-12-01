"""Bundle adjustment for the final tray orbit (frames 582-640).
Shared unknowns: lens fov, tray depth, 4 burger positions / radii / crown heights.
Per key frame: camera distance, elevation, look-at target and tray yaw.
Observations are hand-marked pixel positions (crown centre, crown width, heel bottom, tray extremes)."""
import numpy as np, json
from scipy.optimize import least_squares
exec(open('fit_tray.py').read().split("def fit(")[0])

ORDER = ['L', 'B', 'J', 'R']
OBS = {
 582: {'L': ((700,795),222,None), 'B': ((884,590),228,None), 'J': ((1042,840),186,None), 'R': ((1235,650),222,None),
       'top': (1050,318), 'right': (1368,650), 'left': (546,782)},
 590: {'L': ((655,505),275,(665,690)), 'B': ((886,288),258,(888,470)), 'J': ((1076,562),228,(1075,710)), 'R': ((1288,358),256,(1290,528)),
       'top': (1048,135), 'right': (1446,438), 'left': (465,575), 'bottom': (880,982)},
 596: {'L': ((605,462),340,(610,687)), 'B': ((893,314),290,(888,522)), 'J': ((1128,505),285,(1125,702)), 'R': ((1357,358),298,(1370,565)),
       'top': (1085,322), 'right': (1556,500), 'left': (360,590), 'bottom': (850,962)},
 602: {'L': ((585,468),370,(590,695)), 'B': ((897,365),302,(895,578)), 'J': ((1153,500),312,(1150,705)), 'R': ((1388,408),316,(1400,607)),
       'right': (1614,548), 'left': (302,622), 'bottom': (870,915)},
 608: {'L': ((565,495),400,(575,728)), 'B': ((900,440),315,(895,652)), 'J': ((1175,518),332,(1175,732)), 'R': ((1423,472),324,(1460,670)),
       'right': (1668,648), 'left': (250,692), 'bottom': (830,910)},
 618: {'L': ((545,540),425,(550,778)), 'B': ((902,522),329,(895,738)), 'J': ((1200,555),354,(1195,778)), 'R': ((1485,540),303,(1515,745)),
       'right': (1722,732), 'left': (200,762), 'bottom': (820,912)},
 640: {'L': ((528,568),440,(535,795)), 'B': ((897,535),336,(890,760)), 'J': ((1206,570),372,(1205,792)), 'R': ((1512,552),304,(1530,762)),
       'right': (1752,745), 'left': (172,772), 'bottom': (795,926)},
}
FR = sorted(OBS)
# shared: fov, depth, then per burger x, z, R, hc
init_sh = [18.0, 700.0] + [-260, 130, 175, 190,  -90, -170, 150, 220,  150, 150, 140, 170,  290, -120, 150, 190]
init_cam = {582: [3300, 80, 44, 0, 90, -200], 590: [2770, 57, 45, 0, 25, 30], 596: [2260, 29, 44, -20, 54, 20], 602: [2080, 17, 46, -30, 82, 13], 608: [1950, 9, 45, -35, 130, 0], 618: [1850, 4, 44, -38, 165, -10], 640: [1766, 3, 43, -40, 180, -23]}

def unpack(q):
    sh = q[:18]; cams = {f: q[18 + 6*i: 24 + 6*i] for i, f in enumerate(FR)}
    return sh, cams

def residuals(q, detail=False):
    sh, cams = unpack(q); out = []; det = {}
    fov, depth = sh[0], sh[1]
    for f in FR:
        dist, el, yaw, tx, ty, tz = cams[f]
        p = [dist, el, fov, tx, ty, tz, yaw, depth, 73, 48.3, 15]
        cam, rim, bot = model(p)
        R2 = project(rim, cam); B2 = project(bot, cam)
        pos = cam[0]; fp = 540/np.tan(np.radians(fov)/2)
        c, s = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
        o = OBS[f]
        for i, key in enumerate(ORDER):
            x, z, Rb, hc = sh[2+4*i: 6+4*i]
            wx, wz = c*x + s*z, -s*x + c*z
            cc = np.array([wx, 13.5 + hc, wz])
            ctr, w, heel = o[key]
            P = project(cc[None, :], cam)[0]
            out.extend((P - ctr) * (1.0 if f != 582 else 0.8))
            depth_v = np.linalg.norm(cc - pos)
            out.append((2*Rb*fp/depth_v - w) * 0.5)
            if heel is not None:
                d = np.array([pos[0]-wx, 0, pos[2]-wz]); d /= np.linalg.norm(d)
                hp = np.array([wx, 13.5, wz]) + d*Rb*0.94
                H2 = project(hp[None, :], cam)[0]
                out.extend((H2 - heel) * 0.8)
        for name, poly, idx in [('top', R2, np.argmin(R2[:,1])), ('right', R2, np.argmax(R2[:,0])), ('left', R2, np.argmin(R2[:,0])), ('bottom', B2, np.argmax(B2[:,1]))]:
            if name in o:
                out.extend((poly[idx] - o[name]) * 0.7)
    # priors
    out.append((sh[0] - 18) * 3.0)
    out.append((sh[1] - 700) * 0.15)
    for i in range(4):
        x, z, Rb, hc = sh[2+4*i: 6+4*i]
        out.append((Rb - [168, 160, 140, 155][i]) * 0.25)
        out.append((hc - [200, 240, 170, 215][i]) * 0.12)
    return np.array(out, float)

q0 = np.array(init_sh + sum([init_cam[f] for f in FR], []), float)
lb = [8, 560] + [-500, -350, 90, 90]*4 + [1500, 1, 0, -500, -250, -500]*len(FR)
ub = [40, 900] + [500, 350, 240, 330]*4 + [14000, 89, 90, 500, 450, 500]*len(FR)
best = None
for jitter in [0, 1, 2, 3]:
    q = q0.copy()
    if jitter:
        rr = np.random.default_rng(jitter)
        q += rr.normal(0, 1, q.shape) * np.array([2, 20] + [60, 60, 10, 15]*4 + [400, 6, 6, 40, 40, 40]*len(FR))
    q = np.clip(q, np.array(lb) + 1e-3, np.array(ub) - 1e-3)
    s = least_squares(residuals, q, bounds=(lb, ub), loss='soft_l1', f_scale=14, x_scale=np.array([3, 40] + [60, 60, 15, 25]*4 + [500, 8, 8, 60, 60, 60]*len(FR)), max_nfev=500)
    if best is None or s.cost < best.cost: best = s
sh, cams = unpack(best.x)
r = residuals(best.x)
print('cost', best.cost.round(1), 'rms', np.sqrt(np.mean(r[:-10]**2)).round(2))
res = {'fov': round(float(sh[0]), 3), 'depth': round(float(sh[1]), 2),
       'burgers': {k: dict(zip(['x', 'z', 'R', 'hc'], [round(float(v), 2) for v in sh[2+4*i:6+4*i]])) for i, k in enumerate(ORDER)},
       'cams': {str(f): dict(zip(['dist', 'el', 'yaw', 'tx', 'ty', 'tz'], [round(float(v), 3) for v in cams[f]])) for f in FR}}
print(json.dumps(res))
json.dump(res, open('../project/src/data/orbit.json', 'w'))
# overlay check
from PIL import Image, ImageDraw
for f in FR:
    dist, el, yaw, tx, ty, tz = cams[f]
    cam, rim, bot = model([dist, el, sh[0], tx, ty, tz, yaw, sh[1], 73, 48.3, 15])
    im = Image.open('frames/f%04d.png' % (f+1)).convert('RGB'); d = ImageDraw.Draw(im)
    for poly, col in [(rim, (0, 255, 255)), (bot, (255, 0, 255))]:
        d.line([tuple(v) for v in project(poly, cam)], fill=col, width=3)
    c, s_ = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    for i, k in enumerate(ORDER):
        x, z, Rb, hc = sh[2+4*i:6+4*i]; wx, wz = c*x+s_*z, -s_*x+c*z
        P = project(np.array([[wx, 13.5+hc, wz]]), cam)[0]
        d.ellipse([P[0]-12, P[1]-12, P[0]+12, P[1]+12], outline=(0, 0, 255), width=4)
        th = np.linspace(0, 6.283, 60)
        circ = np.stack([wx+Rb*np.cos(th), np.full(60, 13.5), wz+Rb*np.sin(th)], 1)
        d.line([tuple(v) for v in project(circ, cam)], fill=(255, 255, 0), width=3)
    im.resize((960, 540)).save('crops/orbit_%d.png' % f)
ims = [Image.open('crops/orbit_%d.png' % f) for f in FR]
sheet = Image.new('RGB', (1920, 540*((len(ims)+1)//2)), (255, 0, 255))
for i, im in enumerate(ims): sheet.paste(im, ((i % 2)*960, (i//2)*540))
sheet.save('crops/orbit.png')
