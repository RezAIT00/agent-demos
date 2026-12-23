"""water splashes, dust and small wild things for the river crossing"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
def splash(c, N=44, seed=0):
    """N poses of a burst thrown up by a hoof: a ragged crown plus flying drops (ballistic)"""
    g = np.random.default_rng(seed); pc = coll("pose_splash", c); pc.use_fake_user = True; n = mat("ke_splash"); n.out(n.mixs(.5, n.bsdf((.50, .42, .32), .12, spec=.8), n.shader("BsdfTransparent", Color=(.95, .93, .9)))); m = bpy.data.materials["ke_splash"]
    k = 900; a = g.uniform(0, 6.28, k); up = 1.0 + 4.6*g.random(k)**1.7; out = g.uniform(.2, 2.6, k)*(1 - .1*up); fw = g.uniform(-.5, 2.0, k); t0 = g.uniform(-.12, .10, k); s = .004 + .011*g.random(k)**4; ico = np.array([(0, 0, 1), (.94, 0, -.33), (-.47, .82, -.33), (-.47, -.82, -.33)]); F0 = np.array([(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)])
    oct_ = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); F8 = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    for i in range(N):
        t = (i/N)*.95 + t0; P0 = np.stack([out*np.cos(a)*t, out*np.sin(a)*t + fw*t, up*t - 4.9*t*t], 1); vz = up - 9.8*t; ok = (t > 0) & (P0[:, 2] > -.02); P1, S1, vv = P0[ok], s[ok], np.stack([out*np.cos(a), out*np.sin(a) + fw, vz], 1)[ok]; d = vv/np.linalg.norm(vv, axis=1, keepdims=True); V = P1[:, None] + oct_[None]*S1[:, None, None]; V = V + (np.einsum("ij,kj->ik", d, oct_)[..., None]*d[:, None])*S1[:, None, None]*1.6; F = (F8[None] + 6*np.arange(len(P1))[:, None, None]).reshape(-1, 3)
        th = np.linspace(0, 2*np.pi, 41); h = 0*max(0, .75*math.sin(math.pi*min(1, i/N*1.5)))*(1 + .45*np.sin(th*7+seed) + .3*np.sin(th*13)); r = .15 + 1.0*i/N; lv = np.linspace(0, 1, 5); C = np.stack([(r + .28*lv[:, None]*(1 + i/N))*np.cos(th)[None], (r + .28*lv[:, None])*np.sin(th)[None] + .5*i/N, h[None]*lv[:, None]], -1); q = [(p*41+j, p*41+j+1, (p+1)*41+j+1, (p+1)*41+j) for p in range(4) for j in range(40) if math.sin(j*2.1 + p*1.7 + seed) > -.35 + .3*p*0 - (0 if p < 2 else -.45)]
        V2 = np.concatenate([V.reshape(-1, 3), C.reshape(-1, 3)]) if h.max() > .03 else V.reshape(-1, 3); Fs = [tuple(x) for x in F] + ([tuple(x + len(P1)*6 for x in y) for y in q] if h.max() > .03 else []); 
        if not Fs: V2 = np.array([(0, 0, -5), (.01, 0, -5), (0, .01, -5)]); Fs = [(0, 1, 2)]
        ob = mesh(f"splash_{i:02d}", V2, Fs, pc, [m]); 
    return pc
def dust(name, c, line, half, h, dens=.10, col=(.62, .45, .29), step=6.0, seed=0, drift=5.):
    """dust that hangs over a line: two billowing closed bodies of EVEN density (no ray marching), soft because they run out to nothing at their edges; they slide against each other"""
    P_ = np.asarray(line, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_[:, :2], axis=0), axis=1))]; L = d[-1]; T = np.gradient(P_[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); mid = P_.mean(0); out = []
    for k, (hk, sc_, dk) in enumerate(((1.0, 13., .30), (.62, 7., .42))):
        u = np.arange(0, L + 1.5, 1.5); v = np.linspace(-1, 1, 41); U, V_ = np.meshgrid(u, v, indexing="ij"); c_ = np.stack([np.interp(u, d, P_[:, i]) for i in range(3)], 1); t_ = np.stack([np.interp(u, d, T[:, i]) for i in range(2)], 1); t_ /= np.linalg.norm(t_, axis=1, keepdims=True); X = c_[:, None, 0] + t_[:, None, 1]*V_*half; Y = c_[:, None, 1] - t_[:, None, 0]*V_*half
        q = wd.fbm(X/(sc_*2.4)+seed+3*k, Y/(sc_*2.4), 3, 71+seed+k); b = 1 - np.abs(wd.fbm(X/sc_ + 9*k, Y/sc_ + seed, 4, 73+seed+k))*1.7; rim = np.clip(1 - np.abs(V_)**2.2, 0, 1)*ss_(U, 0, 26)*ss_(U, L, L-26); H = h*hk*rim*np.clip(.55 + 1.5*q, .06, 1.5)*np.clip(b, .25, 1); lift = 1 + .22*wd.fbm(X/5, Y/5, 2, 77+seed)
        n, m = U.shape; zb = c_[:, None, 2]*np.ones(U.shape) - .35; top = np.stack([X, Y, zb + H*lift + .02], -1); bot = np.stack([X, Y, zb], -1); W = np.concatenate([top.reshape(-1, 3), bot.reshape(-1, 3)]) - mid; id_ = np.arange(n*m).reshape(n, m); quad = lambda A: np.stack([A[:-1, :-1], A[1:, :-1], A[1:, 1:], A[:-1, 1:]], -1).reshape(-1, 4); F = np.concatenate([quad(id_), quad(id_)[:, ::-1] + n*m]); E = np.r_[id_[:-1, 0], id_[-1, :-1], id_[:0:-1, -1], id_[0, :0:-1]]; F = np.concatenate([F, np.stack([E, E + n*m, np.roll(E, -1) + n*m, np.roll(E, -1)], -1)])
        nm = f"{name}_{k}"; kk = mat(nm); vo = kk.new("ShaderNodeVolumePrincipled"); kk.set(vo.inputs["Color"], col); kk.set(vo.inputs["Density"], dens*dk); kk.set(vo.inputs["Anisotropy"], .45); o = kk.new("ShaderNodeOutputMaterial"); kk.set(o.inputs[1], vo.outputs[0]); M_ = bpy.data.materials[nm]; ob = mesh(nm, W, [tuple(int(a) for a in f_) for f_ in F], c, [M_], smooth=True)
        import bmesh; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.visible_shadow = False; ob.location = mid
        for i in (0, 1): a_ = float(T[len(T)//2, i])*drift*(1 if k == 0 else -.8); dr = ob.driver_add("location", i).driver; dr.expression = f"{mid[i]:.4f}+{a_:.4f}*sin(frame*0.0034906585)"
        out.append(ob)
    return out
def herd_dust(name, c, line, Zf, cam_d, dry, col=(.97, .78, .47), g=-.18, low=(.042, 2.8, 24), tall=(.028, 7.0, 27), under=.34, step=1.5, seed=0, drift=4.):
    """dust kicked up by a herd, for a sun behind the camera. 0 = a low layer that follows the ground: a look from above crosses little of it nearby and more and more with distance, so near animals stay clear and the far herd fades. 1 = taller plumes, on the camera's course only a third as high, so it flies over them. dry(x, y) = 0 over water. low, tall = (density per metre, height, half width). EVEN density (no ray marching); the bodies slide against each other"""
    P_ = np.asarray(line, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_[:, :2], axis=0), axis=1))]; L = d[-1]; T = np.gradient(P_[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); mid = P_.mean(0); out = []; import bmesh
    for k, (dn, h, half) in enumerate((low, tall)):
        u = np.arange(0, L + step, step); v = np.linspace(-1, 1, 41); U, V_ = np.meshgrid(u, v, indexing="ij"); c_ = np.stack([np.interp(u, d, P_[:, i]) for i in range(2)], 1); t_ = np.stack([np.interp(u, d, T[:, i]) for i in range(2)], 1); t_ /= np.linalg.norm(t_, axis=1, keepdims=True); X = c_[:, None, 0] + t_[:, None, 1]*V_*half; Y = c_[:, None, 1] - t_[:, None, 0]*V_*half
        sc = (6.5, 9.)[k]; q = wd.fbm(X/(sc*2.6) + seed + 3*k, Y/(sc*2.6), 3, 171 + seed + k); b = 1 - np.abs(wd.fbm(X/sc + 9*k, Y/sc + seed, 4, 173 + seed + k))*2.6; land = ss_(dry(X, Y), 0, 1); rim = np.clip(1 - np.abs(V_)**2.2, 0, 1)*ss_(U, 0, 30)*ss_(U, L, L - 30); cd = cam_d(X, Y)
        near = .16 + .84*ss_(cd, 2, 14) if k == 0 else under + (1 - under)*ss_(cd, 7, 20)                 # thin under the lens; the plumes keep away from it
        H = h*rim*near*np.clip(.55 + 1.9*q, .05, 1.6)*np.clip(b, .12, 1)*land; G_ = Zf(X, Y)
        n, m = U.shape; top = np.stack([X, Y, G_ + H - .25*(1 - land)], -1); bot = np.stack([X, Y, G_ - .28 - .2*land], -1); W = np.concatenate([top.reshape(-1, 3), bot.reshape(-1, 3)]) - mid; id_ = np.arange(n*m).reshape(n, m); quad = lambda A: np.stack([A[:-1, :-1], A[1:, :-1], A[1:, 1:], A[:-1, 1:]], -1).reshape(-1, 4); F = np.concatenate([quad(id_), quad(id_)[:, ::-1] + n*m]); E = np.r_[id_[:-1, 0], id_[-1, :-1], id_[:0:-1, -1], id_[0, :0:-1]]; F = np.concatenate([F, np.stack([E, E + n*m, np.roll(E, -1) + n*m, np.roll(E, -1)], -1)])
        nm = f"{name}_{k}"; kk = mat(nm); vo = kk.new("ShaderNodeVolumePrincipled"); kk.set(vo.inputs["Color"], col); kk.set(vo.inputs["Density"], dn); kk.set(vo.inputs["Anisotropy"], g); o = kk.new("ShaderNodeOutputMaterial"); kk.set(o.inputs[1], vo.outputs[0]); ob = mesh(nm, W, [tuple(int(a) for a in f_) for f_ in F], c, [bpy.data.materials[nm]], smooth=True)
        bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.visible_shadow = False; ob.location = mid
        for i in (0, 1): a_ = float(T[len(T)//2, i])*drift*(1 if k else -.5); dr = ob.driver_add("location", i).driver; dr.expression = f"{mid[i]:.4f}+{a_:.4f}*sin(frame*0.0034906585)"
        out.append(ob)
    return out
def ss_(x, a, b): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
