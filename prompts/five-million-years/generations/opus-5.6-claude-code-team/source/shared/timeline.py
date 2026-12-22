"""Five Million Years: the one clock everybody uses. Plain Python + numpy, no Blender.

Everything is a function of film time t in seconds (0..24). Metres, Z up, sea level z = 0,
first vent at the origin, +X east, +Y north. Angles called "azimuth" are maths angles:
0 = east (+X), 90 = north (+Y), 180 = west, 270 = south.

THE SHOT IN SHORT
  camera starts WSW of the island (looking ENE into the dawn) and swings 80 deg
  anticlockwise to the south (looking north). So it always sees the SW and S sides:
  that is the swell side, the windward (rain) side and the side the waterfalls belong on.
  Sun rises ESE (right of frame, behind the plume), stands in the south behind the camera
  at noon, passes on the left and sets in view, left of the middle, at 23.4 s.
  Wind blows toward NNW (WIND_TO), i.e. plume and cloud drift left and away from camera.
  Swell runs toward the north-east (SWELL_TO): it breaks on the side we look at.

BRIGHTNESS: exposure is already included. Sun and sky strengths are given for a camera
exposure of 0 EV at every t (the film's iris is baked in), view transform AgX.
A sunlit white card is about 1.0 in scene-linear by day, and only about 0.02 to 0.04 before dawn.
Self-lit things (lava, lightning, fire) must multiply their emission by glow(t).
Aim for emission x glow of about 8 to 40 in a white-hot lava core, 1 to 6 for orange, 0.05 to 0.5 dull red.
"""
import numpy as np

FPS = 60            # may become 30: never count frames, always use t
DURATION = 24.0
SEED = 1842         # Darwin's year
RES = (1080, 1350)

DOMAIN = 4096.0     # land square is x, y in [-DOMAIN, +DOMAIN]
PEAK = 900.0
SENSOR = 36.0       # mm, along the TALL side (sensor_fit VERTICAL): a full-frame camera held upright

# chapter marks (s)
T_REALTIME_END = 2.5
T_SUNRISE = 5.4
T_CONE = 6.5
T_BREATH = (11.0, 14.5)
T_DROWNED = 20.0

WIND_TO = 112.0     # azimuth the wind blows TOWARD
WIND_SPEED = 8.5    # m/s near the sea; about 12 m/s at 1000 m
SWELL_TO = 52.0     # azimuth the main swell travels TOWARD
SWELL_PERIOD = 12.0 # s   (deep water: 225 m long, 18.7 m/s)
SWELL_HEIGHT = 2.0  # m, crest to trough
SWELL2_TO = 88.0    # weaker second swell
SWELL2_PERIOD = 8.5
SWELL2_HEIGHT = 0.8

_DT = 1.0 / 240.0


def _unit(az_deg):
    a = np.radians(az_deg)
    return np.array([np.cos(a), np.sin(a), 0.0])


def smoothstep(a, b, x):
    u = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0)
    return u * u * (3 - 2 * u)


def smootherstep(a, b, x):
    u = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0)
    return u * u * u * (u * (u * 6 - 15) + 10)


class Track:
    """Keys joined by straight lines, then blurred with a Gaussian in time: heavy, no overshoot, C-infinity."""

    def __init__(self, keys, sigma=0.9):
        k = np.array(keys, float)
        pad = 6.0
        self.t0 = -pad
        self.tt = np.arange(-pad, DURATION + pad + _DT, _DT)
        t, v = k[:, 0], k[:, 1]
        y = np.interp(self.tt, t, v)
        lo, hi = self.tt < t[0], self.tt > t[-1]        # carry on at the end speeds: never start from rest
        y[lo] = v[0] + (self.tt[lo] - t[0]) * (v[1] - v[0]) / (t[1] - t[0])
        y[hi] = v[-1] + (self.tt[hi] - t[-1]) * (v[-1] - v[-2]) / (t[-1] - t[-2])
        n = int(4 * sigma / _DT)
        g = np.exp(-0.5 * (np.arange(-n, n + 1) * _DT / sigma) ** 2)
        g /= g.sum()
        ext = np.concatenate([y[0] + (np.arange(-n, 0)) * (y[1] - y[0]), y,
                              y[-1] + np.arange(1, n + 1) * (y[-1] - y[-2])])
        self.y = np.convolve(ext, g, mode="valid")

    def __call__(self, t):
        r = np.interp(np.asarray(t, float), self.tt, self.y)
        return float(r) if np.ndim(t) == 0 else r


# ---------------------------------------------------------------- geological time
# land_speed: millions of years per second of film
def land_speed(t):
    t = np.asarray(t, float)
    grow = 0.15 * smootherstep(2.3, 4.2, t)
    carve = 0.17 * smootherstep(6.0, 7.6, t)
    brake = 1.0 - 0.94 * smootherstep(9.6, 11.4, t) * (1 - smootherstep(14.1, 15.8, t))
    sink = 0.24 * smootherstep(14.1, 15.8, t)
    end = 1.0 - 0.985 * smootherstep(18.6, 20.9, t)
    r = (0.0002 + (grow + carve + sink) * brake) * end
    return float(r) if r.ndim == 0 else r


_age_t = np.arange(0, DURATION + _DT, _DT)
_age_v = np.concatenate([[0.0], np.cumsum(0.5 * (land_speed(_age_t[1:]) + land_speed(_age_t[:-1])) * _DT)])
_AGE_K = 5.0 / np.interp(DURATION, _age_t, _age_v)


def age(t):
    """Millions of years since the island broke the surface: 0 at t=0, 5.0 at t=24."""
    r = np.interp(np.asarray(t, float), _age_t, _age_v) * _AGE_K
    return float(r) if np.ndim(t) == 0 else r


# ---------------------------------------------------------------- sun: one real day at 20 N (Hawaii) near the winter solstice
_LAT, _DEC = np.radians(20.0), np.radians(-23.0)
# hour angle in degrees (-90 = about sunrise, 0 = noon, +90 = about sunset)
_hour = Track([(0, -90.0), (2.5, -86.0), (4.2, -80.0), (5.2, -74.5), (6.5, -65), (9.0, -46), (11.2, -32), (14.2, -18),
               (17.0, 8), (19.0, 38), (20.2, 56), (21.0, 64.5), (22.0, 72.5), (23.0, 79.0), (24.0, 84.5)], sigma=0.7)
# The one liberty with the sky: after the breath the sun swings this many degrees further round than at 20 N,
# so that it sets in view, left of the middle, and lays its glitter path on the sea beside the atoll.
_swing = Track([(0, 0.0), (15.0, 0.0), (17.0, 14.0), (18.5, 42.0), (20.0, 72.0), (21.0, 88.0), (22.0, 98.0), (23.0, 102.0), (24.0, 102.0)], sigma=0.6)


def sun_dir(t):
    h = np.radians(_hour(t))
    east = -np.cos(_DEC) * np.sin(h)
    north = np.sin(_DEC) * np.cos(_LAT) - np.cos(_DEC) * np.cos(h) * np.sin(_LAT)
    up = np.sin(_DEC) * np.sin(_LAT) + np.cos(_DEC) * np.cos(h) * np.cos(_LAT)
    a = -np.radians(_swing(t)) if t > 13.0 else 0.0
    d = np.array([east * np.cos(a) - north * np.sin(a), east * np.sin(a) + north * np.cos(a), up])
    return d / np.linalg.norm(d)


# direct sun for exposure 0 EV (white card facing the sun = strength / pi)
_sun_str = Track([(0, 0.0), (4.4, 0.0), (5.4, 1.0), (6.5, 2.6), (8.0, 3.4), (11, 3.4), (17, 3.4), (20.0, 3.7),
                  (21.0, 3.1), (21.7, 2.4), (22.3, 1.75), (22.8, 1.6), (23.1, 1.2), (23.4, 0.5), (23.6, 0.0), (24.0, 0.0)], sigma=0.12)


def sun(t):
    """dict: dir (unit vector TOWARD the sun), elevation, azimuth (deg), color (linear RGB), strength (Blender sun lamp)."""
    d = sun_dir(t)
    el = float(np.degrees(np.arcsin(d[2])))
    az = float(np.degrees(np.arctan2(d[1], d[0])) % 360)
    # colour of sunlight through the air mass (Rayleigh + maritime aerosol + ozone), normalised to its brightest channel
    e = max(el, -0.3)
    m = 1.0 / (np.sin(np.radians(e)) + 0.50572 * (e + 6.07995) ** -1.6364)
    tau = np.array([0.055, 0.108, 0.235]) + np.array([0.045, 0.050, 0.058])
    c = np.exp(-tau * min(m, 14.0))
    c = c / c.max()
    return {"dir": d, "elevation": el, "azimuth": az, "color": tuple(float(v) for v in c),
            "strength": max(0.0, _sun_str(t))}


_glow = Track([(0, 1.0), (2.5, 0.95), (4.2, 0.75), (5.5, 0.42), (7.0, 0.22), (9.0, 0.14), (19.0, 0.12), (21.5, 0.2),
               (22.7, 0.5), (23.4, 1.2), (24.0, 2.2)], sigma=0.4)


def glow(t):
    """Multiply every self-lit emission (lava, lightning, embers) by this: the camera's iris closes by day."""
    return max(0.0, _glow(t))


# ---------------------------------------------------------------- camera
_cam_az = Track([(0, 197.0), (4, 208.0), (8, 222.5), (11, 234.0), (14.5, 244.5), (18, 257.0), (21, 268.0), (24, 276.5)], 1.3)
_cam_dist = Track([(0, 2360), (2.0, 2480), (4.0, 3050), (6.5, 3800), (9.0, 3780), (11.5, 3640), (14.2, 3560),
                   (17.0, 4300), (20.0, 5900), (22.0, 6250), (24.0, 6300)], 1.0)
_cam_alt = Track([(0, 405), (2.0, 430), (4.0, 560), (6.5, 740), (9.0, 690), (11.5, 550), (14.2, 540),
                  (17.0, 1300), (20.0, 2550), (22.0, 3000), (24.0, 3120)], 1.0)
_cam_f = Track([(0, 94), (1.6, 88), (3.7, 59), (6.5, 46), (11.5, 51), (14.5, 51), (18, 41), (21, 38), (24, 38)], 1.0)
# where the horizon sits: 0 = top edge, 1 = bottom edge of the frame
_cam_hor = Track([(0, 0.275), (3, 0.255), (6.5, 0.25), (11, 0.27), (14.5, 0.265), (18, 0.17), (21, 0.14), (24, 0.165)], 1.0)


def _drift(t, k):
    """trace of real gimbal drift in degrees, about 0.03 deg, slow"""
    f = [0.11, 0.23, 0.41, 0.67]
    return sum(0.022 / (i + 1) * np.sin(2 * np.pi * f[i] * t + 1.7 * i + 2.9 * k * (i + 1)) for i in range(4))


def camera(t):
    """(position, target, focal length in mm). Sensor 36 mm on the tall side. No roll. Vectors are numpy arrays."""
    az = np.radians(_cam_az(t))
    d, z, f = _cam_dist(t), _cam_alt(t), _cam_f(t)
    p = np.array([d * np.cos(az), d * np.sin(az), z])
    pitch = -np.arctan((1 - 2 * _cam_hor(t)) * (SENSOR / 2) / f) + np.radians(_drift(t, 1))
    head = az + np.pi + np.radians(_drift(t, 2))
    look = np.array([np.cos(head) * np.cos(pitch), np.sin(head) * np.cos(pitch), np.sin(pitch)])
    return p, p + look * float(np.hypot(d, z)), f


def project(points, t):
    """World points (n,3) -> (n,3): x, y in 0..1 (0,0 = top left of the picture) and distance along the view axis."""
    p, q, f = camera(t)
    fw = (q - p) / np.linalg.norm(q - p)
    rt = np.cross(fw, [0, 0, 1.0]); rt /= np.linalg.norm(rt)
    up = np.cross(rt, fw)
    v = np.atleast_2d(points) - p
    zc = v @ fw
    s = f / (SENSOR / 2)
    return np.stack([0.5 + 0.5 * (v @ rt) / zc * s * RES[1] / RES[0], 0.5 - 0.5 * (v @ up) / zc * s, zc], 1)


def wind(t=0.0, z=10.0):
    """wind velocity vector in m/s at height z"""
    return _unit(WIND_TO) * WIND_SPEED * (max(z, 2.0) / 10.0) ** 0.08


def swell(t=0.0):
    """main swell: unit travel direction, period s, height m"""
    return {"dir": _unit(SWELL_TO), "period": SWELL_PERIOD, "height": SWELL_HEIGHT}


# ---------------------------------------------------------------- the next island, on the horizon at the end
NEXT_ISLAND = 30000.0 * _unit(87.5)      # sea-level position; right of the middle in the last frames
NEXT_ISLAND_TIMES = (21.3, 22.6)         # first smudge visible, fully there

if __name__ == "__main__":
    print("  t    age  speed | sun el   az  str  glow | cam az  dist   alt    f | peak at(x,y)  next island at")
    for t in [0, 1, 2.5, 4, 5, 6.5, 8, 9, 11, 12.5, 14.5, 16, 17, 18.5, 20, 21, 22, 23, 24]:
        s = sun(t); p, q, f = camera(t)
        a = project([[0, 0, PEAK]], t)[0]; n = project([NEXT_ISLAND], t)[0]
        print(f"{t:5.1f} {age(t):5.2f} {land_speed(t):6.3f} | {s['elevation']:5.1f} {s['azimuth']:5.0f} {s['strength']:4.2f} {glow(t):4.2f} |"
              f" {np.degrees(np.arctan2(p[1], p[0])) % 360:6.1f} {np.hypot(p[0], p[1]):5.0f} {p[2]:5.0f} {f:5.1f} | {a[0]:.2f},{a[1]:.2f}   {n[0]:.2f},{n[1]:.2f}")
    tt = np.linspace(0, 24, 481); P = np.array([camera(t)[0] for t in tt]); v = np.linalg.norm(np.diff(P, axis=0), axis=1) / 0.05
    print("camera speed m/s:", np.round(v[::40]))
