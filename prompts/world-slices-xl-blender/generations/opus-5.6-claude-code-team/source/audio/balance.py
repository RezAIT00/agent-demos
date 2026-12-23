"""Second-by-second balance of the last mix: who is loudest. python audio/balance.py -> table, dB (rough loudness, K-like weighting)"""
import os, numpy as np; from scipy import signal
H = os.path.dirname(os.path.abspath(__file__)); Z = np.load(os.path.join(H, "out", "stems.npz")); SR = 8000; W = signal.butter(2, 120, "highpass", fs=SR, output="sos"); step = 2 * SR; names = [k for k in Z.files if k != "times"]; T = Z["times"]; R = {}
for k in names: x = signal.sosfilt(W, Z[k].astype(np.float32), axis=0); n = -(-len(x) // SR); R[k] = [10 * np.log10((x[i * SR:(i + 1) * SR] ** 2).sum(1).mean() + 1e-7) for i in range(n)]
print("tip-over %.2f  eclipse %.2f  back %.2f  core %.2f  slam %.2f s" % tuple(T)); print(" sec " + "".join(f"{k:>7}" for k in names) + "   loudest over music")
for i in range(len(R["music"])): o = max((R[k][i], k) for k in names if k != "music"); print(f"{i:4d} " + "".join(f"{R[k][i]:7.0f}" if R[k][i] > -60 else "      ." for k in names) + f"   {o[1]} {o[0] - R['music'][i]:+.0f}")
