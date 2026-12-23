"""Which times the scene frames have in the slow film, against the fast one."""
from engine import *
A, B = Film(os.path.join(R, "renders/frames/flight.json")), Film(os.path.join(R, "slow/flight_slow.json"))
print("fast", A.n, A.sec, "| slow", B.n, B.sec, "| samples", B.L, "| scene frames rising:", bool((np.diff(B.sf) > 0).all()), "first/last", B.sf[0], B.sf[-1])
ks = [1, 31, 118, 153, 303, 453, 603, 640, 753, 903, 1053, 1203, 1353, 1366, 1448.6, 1450, 1523.7, 1600, 1622, 1629, 1655, 1750, 1752, 1800]
print("scene fast slow | speed m/s fast slow")
for k in ks: a, b = A.T(k), B.T(k); print(k, round(a, 2), round(b, 2), "|", round(float(A.at(A.v[:, None], np.array([a]))[0, 0])), round(float(B.at(B.v[:, None], np.array([b]))[0, 0])))
for n, F in (("fast", A), ("slow", B)): print(n, "speed percentiles 5 50 95", np.round(np.percentile(F.v, [5, 50, 95])), "mean 20log(v/130)", round(float(np.mean(20 * np.log10(np.maximum(F.v, 5) / 130))), 2))
