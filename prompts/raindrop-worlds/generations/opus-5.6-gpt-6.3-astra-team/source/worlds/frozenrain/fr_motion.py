"""FROZENRAIN motion core. Pure numpy: camera, fold of the avenue, rain clock, ball. World: avenue along +Y, street z=0, metres.
Frames are global film frames. 916-960 plates, 961-1260 world, X_out = 1261."""
import math
import numpy as np
F0, F1 = 912, 1264
FR = np.arange(F0, F1+1); IX = lambda f: int(round(f))-F0
STOP = 1000                         # time stops on this frame
L = 26.0                            # slab length along the avenue
SMIN, SFOLD, SMAX = -312.0, 104.0, 676.0
R0, R1, FRONT1 = 125.0, 72.0, 211.9
BALL_C = np.array([0., 172., 73.]); BALL_R = 19.0

def ss(x, a=0., b=1.):
    t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*(3-2*t)
def sss(x, a=0., b=1.):
    t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*t*(t*(6*t-15)+10)
def herm(keys, f, m0=None, m1=None):
    """C1 spline through (frame, value...) keys, finite-difference tangents"""
    k = np.array(keys, float); T, V = k[:, 0], k[:, 1:]; n = len(T); d = np.diff(V, axis=0)/np.diff(T)[:, None]; M = np.zeros_like(V)
    h = np.diff(T)
    for i in range(1, n-1): M[i] = (h[i]*d[i-1]+h[i-1]*d[i])/(h[i-1]+h[i])
    M[0] = d[0] if m0 is None else m0; M[-1] = d[-1] if m1 is None else m1
    f = np.atleast_1d(np.asarray(f, float)); i = np.clip(np.searchsorted(T, f, side="right")-1, 0, n-2); H = h[i][:, None]; t = ((f-T[i])/h[i])[:, None]
    return (2*t**3-3*t**2+1)*V[i]+(t**3-2*t**2+t)*H*M[i]+(-2*t**3+3*t**2)*V[i+1]+(t**3-t**2)*H*M[i+1]
def fwd(yaw, pitch):
    y, p = np.radians(yaw), np.radians(pitch); return np.stack([np.sin(y)*np.cos(p), np.cos(y)*np.cos(p), np.sin(p)], -1)

GD_C, GD_R, GD_OPEN, GD_HIT = np.array([-1., 39., 12.6]), 1.0, 1055, 1056      # the giant drop we circle and break
# ---------- camera ----------
FALL_V, FALL_PITCH, FALL_YAW = 1.3, -74.0, 12.0       # 1.3 m a frame: floors (3.2-3.9 m) and ribs (.9 m) move under .4 of their spacing, faster than that the facades blink
def _camera():
    f = FR.astype(float); n = len(f); pos = np.zeros((n, 3)); yaw = np.zeros(n); pitch = np.zeros(n); roll = np.zeros(n); lens = np.full(n, 24.)
    A = f <= 1001
    pitch[A] = FALL_PITCH+(3-FALL_PITCH)*sss(f[A], 963, 1002); yaw[A] = FALL_YAW*(1-sss(f[A], 966, 998)); roll[A] = -16*np.sin(np.pi*ss(f[A], 968, 1004))**2
    spd = FALL_V+(.46-FALL_V)*ss(f, 980, 1002)
    a = IX(1001); pos[a] = (0, 0, .25)
    v = fwd(yaw, pitch)*spd[:, None]
    for i in range(a, 0, -1): pos[i-1] = pos[i]-(v[i]+v[i-1])/2
    va = v[a]
    d = lambda ff: BALL_R*herm([(1216, 5.187), (1229, 4.58), (1241, 3.836), (1249, 2.31), (1253, 1.79), (1257, 1.384), (1260, 1.189), (1264, 1.05)], ff, m0=np.array([-.042]))[:, 0]
    P0 = np.array([0., 74., 62.5]); u = BALL_C-P0; u /= np.linalg.norm(u); D = f >= 1216
    pos[D] = BALL_C-d(f[D])[:, None]*u; pD = float(np.degrees(np.arcsin(u[2])))
    vD = pos[IX(1217)]-pos[IX(1216)]
    #        frame   x      y     z
    PK = [(1001, 0., 0., .25), (1003, .0, .62, .215), (1006, -.22, 1.65, .55), (1009, -1.5, 3.1, 1.75), (1012, -4.2, 5.0, 3.0), (1016, -9.8, 8.0, 3.45), (1019, -14.6, 10.2, 2.35), (1022, -17.6, 13.0, 1.35), (1025, -18.0, 17.2, 1.25), (1028, -16.4, 21.6, 2.9), (1031, -14.9, 25.6, 7.0), (1034, -13.3, 29.3, 10.2), (1037, -11.4, 32.6, 12.0)]
    OF = [1041, 1043, 1045, 1047, 1049, 1051, 1053, 1055]; oy = 92*(1-sss(np.array(OF, float), 1036.5, 1056.5)); op = np.interp(OF, [1041, 1055], [-3., 1.5]); od = np.interp(OF, [1041, 1047, 1055], [3.3, 2.75, 2.55])
    PK += [(q, *(GD_C-fwd(y, p)*d_)) for q, y, p, d_ in zip(OF, oy, op, od)]
    PK += [(1059, -1.1, 39.6, 12.5), (1063, -2.4, 51., 8.4), (1067, -4.8, 66., 5.6), (1070, -6.2, 74., 12.5), (1074, -7., 78., 29.), (1078, -6.6, 79., 47.5), (1082, -6.4, 78., 61.), (1086, -8., 74.5, 67.), (1091, -12.6, 67., 62.), (1096, -14.6, 60., 53.), (1102, -10.4, 53.5, 44.), (1109, -3.4, 48.5, 38.), (1118, .6, 44., 35.5), (1132, .5, 37.5, 37.5), (1146, 0., 35.5, 40.),
           (1157, -1.2, 37.5, 43.), (1166, -11.5, 43., 47.), (1173, -16.6, 50., 50.5), (1181, -14.6, 57., 54.), (1193, -6., 64.5, 58.), (1205, -1.1, 70., 60.8), (1216, *pos[IX(1216)])]
    B = (f > 1001) & (f < 1216); pos[B] = herm(PK, f[B], m0=va, m1=vD)
    #        frame  yaw  pitch  roll  lens
    AK = [(1001, 0, 3, roll[a], 24), (1003, 0, 4, -3, 22), (1007, -5, 9, -11, 18.5), (1012, -24, 11, -13, 16.5), (1016, -31, 5, -5, 16.5), (1020, -17, 9, 5, 16.5), (1024, -1, 17, 6, 16), (1028, 5, 21, 3, 16.5), (1031, 7, 18, 8, 17.5), (1034, 23, 8, 8, 20), (1037.5, 58, 2, 5, 22)]
    AK += [(q, y, p, 6*math.sin((q-1041)/14*math.pi), 24) for q, y, p in zip(OF, oy, op)]
    AK += [(1059, 0, 0, -3, 23), (1063, 3, 0, -9, 19), (1067, 10, 8, -13, 17), (1070, 17, 14, -15, 16.5), (1074, 20, 4, -9, 16.5), (1078, 15, -7, 4, 16.5), (1082, 8, -13, 10, 17), (1086, 4, -12, 4, 17), (1092, 11, -5, -13, 17), (1098, 12, 7, -15, 17), (1107, 2, 20, -7, 17), (1116, -3, 30, -4, 17), (1130, -12, 39, -6, 16.5), (1143, -28, 31, -6, 16.5), (1156, -26, 18, -1, 17), (1165, -3, 11, 14, 17), (1174, 9, 9.5, 54, 17.5), (1183, 8, 8.8, 101, 19), (1194, 3.4, 8.2, 150, 21.5), (1205, .5, pD, 177, 23.5), (1211, 0, pD, 180, 24), (1216, 0, pD, 180, 24)]
    a0 = np.array([yaw[a]-yaw[a-1], pitch[a]-pitch[a-1], roll[a]-roll[a-1], 0]); q = herm(AK, f[B], m0=a0, m1=np.zeros(4)); yaw[B], pitch[B], roll[B], lens[B] = q.T
    g_ = f >= 1157; x_ = np.clip((f[g_]-1157)/(1240-1157), 0, 1); w_ = .16; e_ = np.where(x_ < w_, x_**2/(2*w_), np.where(x_ > 1-w_, 1-w_-(1-x_)**2/(2*w_)+0*x_, x_-w_/2)); e_ = e_/e_.max(); ROLL_ = -1+361*e_       # one full slow turn while we close in, level again before the join
    yaw[D] = 0; pitch[D] = pD; roll[g_] = ROLL_; lens[D] = 24
    # the whip into the orbit round the giant drop reversed within three frames: ease it (position and view together, so the drop stays in the middle)
    k_ = np.exp(-.5*(np.arange(-9, 10)/2.3)**2); k_ /= k_.sum(); w_ = ss(f, 1025, 1032)*(1-ss(f, 1050, 1056))
    soft = lambda q: q*(1-w_)+np.convolve(np.pad(q, 9, mode="edge"), k_, "valid")*w_
    pos = np.stack([soft(pos[:, i]) for i in range(3)], 1); yaw, pitch, roll, lens = soft(yaw), soft(pitch), soft(roll), soft(lens)
    return pos, yaw, pitch, roll, lens
CAM_POS, CAM_YAW, CAM_PITCH, CAM_ROLL, CAM_LENS = _camera()
CAM_FWD = fwd(CAM_YAW, CAM_PITCH)
def cam_axes(f):
    i = IX(f); y, p, r = np.radians(-CAM_YAW[i]), np.radians(90+CAM_PITCH[i]), np.radians(CAM_ROLL[i])
    Rz = lambda a: np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
    return Rz(y) @ Rx @ Rz(r)       # columns: right, up, back
def screen_to_world(f, sx, sy, dist):
    """sx, sy in -1..1 of the frame (4:5), dist along the view axis"""
    k = 18./CAM_LENS[IX(f)]; return CAM_POS[IX(f)]+cam_axes(f) @ np.array([sx*k*.8*dist, sy*k*dist, -dist])
def project(P, f):
    q = (np.asarray(P)-CAM_POS[IX(f)]) @ cam_axes(f); d = -q[..., 2]; k = 18./CAM_LENS[IX(f)]
    return np.stack([q[..., 0]/(d*k*.8), q[..., 1]/(d*k), d], -1)

# ---------- rain clock ----------
RAIN_V = CAM_FWD[IX(940)]*(FALL_V*.988)
def _rain():
    w = np.where(FR < STOP, 1., 0.); acc = np.cumsum(w[::-1])[::-1]; return -acc[:, None]*RAIN_V, w
RAIN_OFF, RAIN_W = _rain()          # position at f = rest + RAIN_OFF[f]
CAM_REST = CAM_POS-RAIN_OFF          # camera path in the rest space of the rain
CAM_VEL = np.gradient(CAM_POS, axis=0)
STREAK = (RAIN_V[None]-CAM_VEL)*2.05*RAIN_W[:, None]       # time stops in the frame of the flash: lines until 999, round drops in the same places from 1000


# ---------- fold ----------
T_FOLD0, T_FOLD1, T_LOCK = 1016, 1138, 1154
def _fold_params():
    f = FR.astype(float); fL = FRONT1-np.pi*(R0-R1)/2; p = np.clip((f-T_FOLD0)/(T_FOLD1-T_FOLD0), 0, 1)
    g = .66*p**1.22+.34*sss(p); g = g/g.max()
    q = np.clip((f-(T_FOLD1-4))/(T_LOCK-T_FOLD1+4), 0, 1); q = q**2.2          # falls like a weight
    R = R0+(R1-R0)*q; front = SMAX+6-(SMAX+6-fL)*g+(FRONT1-fL)*q
    after = np.clip(f-T_LOCK, 0, None); bounce = np.where(f > T_LOCK, 2.2*np.exp(-after/5.)*np.abs(np.sin(after*.42)), 0)
    return front, R, bounce
FRONT, RAD, BOUNCE = _fold_params()
def ramp(x, w=.10):
    """linear 0..1 ramp with rounded ends"""
    x = np.asarray(x, float); a = np.clip(x, -w, None); y = np.where(x < -w, 0, np.where(x < w, (a+w)**2/(4*w), x)); b = 1-y; z = np.where(x > 1+w, 0, np.where(x > 1-w, (1+w-x)**2/(4*w), b)); return 1-z
SLABS = np.arange(SMIN, SMAX-1e-3, L); NS = len(SLABS); IFOLD = int(round((SFOLD-SMIN)/L))
def _slabs():
    th = np.zeros((len(FR), NS)); 
    for k in range(len(FR)): th[k] = np.pi*ramp((SLABS+L/2-FRONT[k])/(np.pi*RAD[k]))
    th[:, :IFOLD] = 0
    P = np.zeros((len(FR), NS+1, 3)); P[:, 0, 1] = SMIN
    P[:, 1:, 1] = SMIN+np.cumsum(L*np.cos(th), 1); P[:, 1:, 2] = np.cumsum(L*np.sin(th), 1)
    P[:, 1:, 2] += BOUNCE[:, None]*np.concatenate([np.zeros((len(FR), 1)), np.diff(ss(th/np.pi), axis=1)], 1).cumsum(1)
    return th, P[:, :-1]
SLAB_TH, SLAB_P = _slabs()          # per frame, per slab: tilt (rad), origin (near edge)

# ---------- second strike: shock ring through the standing rain ----------
HIT = 1067; HIT_P = np.array([4., 101., 0.]); HIT_V = 3.1       # frame, place, metres per frame
def shock_age(P): """frames since the ring passed a place, per film frame"""; return FR.astype(float)-HIT-np.hypot(P[0]-HIT_P[0], P[1]-HIT_P[1])/HIT_V

# ---------- ball ----------
def _ball():
    f = FR.astype(float); r = BALL_R*(.94*np.clip((f-1172)/16, 0, 1)**.25+.06*ss(f, 1186, 1206)); return np.where(f < 1175, 0, r*(.0+ss(f, 1173, 1181)))
BALL_RAD = _ball()

if __name__ == "__main__":
    np.set_printoptions(precision=2, suppress=True)
    for f in (916, 940, 961, 975, 985, 992, 998, 1001, 1010, 1030, 1050, 1075, 1100, 1125, 1147, 1163, 1171, 1200, 1216, 1241, 1257, 1260):
        i = IX(f); print(f, "pos", CAM_POS[i], "ypr", np.array([CAM_YAW[i], CAM_PITCH[i], CAM_ROLL[i]]), "lens %.1f" % CAM_LENS[i], "v %.2f" % np.linalg.norm(CAM_VEL[i]), "rest", CAM_REST[i], "front %.0f R %.0f" % (FRONT[i], RAD[i]), "tail", SLAB_P[i, -1][1:], "ball r %.1f w %.2f" % (BALL_RAD[i], 2*BALL_RAD[i]/(1.2*np.linalg.norm(BALL_C-CAM_POS[i]))))
    i = IX(1171); print("final overhead slabs y(center), z:"); [print(int(s), np.array([SLAB_P[i, k, 1]+np.cos(SLAB_TH[i, k])*L/2, SLAB_P[i, k, 2], np.degrees(SLAB_TH[i, k])])) for k, s in enumerate(SLABS) if s >= SFOLD]
    a = np.abs(np.diff(CAM_VEL, axis=0)).max(1); print("max accel jumps", [(int(FR[j]), round(float(a[j]), 3)) for j in np.argsort(-a)[:8]])
