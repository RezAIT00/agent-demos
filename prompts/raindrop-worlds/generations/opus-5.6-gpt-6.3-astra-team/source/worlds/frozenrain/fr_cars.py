"""cars on the avenue: lofted bodies with glass, lamps and wheels. They drive until time stops, stand still, then drive backwards"""
import bpy, numpy as np, math
import fr_motion as M, fr_nodes as N
from fr_motion import FR
P_, G_, T_, H_, R_, C_, A_ = range(7)       # paint, glass, dark trim, head lamp, tail lamp, rim, amber
def mats():
    p, t, o = N.material("FR_carpaint"); oi = t.n("ShaderNodeObjectInfo").outputs["Color"]; t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": oi, "Metallic": .35, "Roughness": .32, "Coat Weight": 1., "Coat Roughness": .03}, 0))
    g, t, o = N.material("FR_carglass"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.010, .012, .016, 1), "Roughness": .02, "IOR": 1.55, "Coat Weight": 1., "Coat Roughness": .0}, 0))
    d, t, o = N.material("FR_cartrim"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.012, .012, .013, 1), "Roughness": .45}, 0)); r, t, o = N.material("FR_carrim"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.42, .43, .45, 1), "Metallic": 1., "Roughness": .28}, 0))
    import fr_mats as X
    return [p, g, d, X.glow("carhead", (1, .90, .74), 26.), X.glow("cartail", (1, .022, .012), 9.), r, X.glow("caramber", (1, .50, .08), 6.)]
KIND = dict(sedan=(4.7, .92, .30, [(-2.35, .92), (-1.7, 1.00), (.95, .99), (1.6, .92), (2.35, .74)], [(-2.0, .9), (-1.62, 1.03), (-.85, 1.42), (-.2, 1.47), (.25, 1.42), (1.12, .97), (1.3, .9)]),
    suv=(4.8, .96, .36, [(-2.4, 1.08), (-1.6, 1.13), (1.05, 1.12), (1.7, 1.06), (2.4, .90)], [(-2.36, 1.1), (-2.1, 1.60), (-1.7, 1.74), (-.4, 1.78), (.25, 1.72), (1.15, 1.12), (1.3, 1.)]),
    hatch=(4.1, .88, .30, [(-2.05, .98), (-1.4, 1.02), (.95, 1.0), (1.45, .93), (2.05, .74)], [(-2.0, 1.0), (-1.72, 1.38), (-1.2, 1.50), (-.2, 1.53), (.2, 1.47), (1.1, .98), (1.25, .9)]),
    van=(5.4, 1.0, .36, [(-2.7, 1.15), (0, 1.18), (1.7, 1.16), (2.2, 1.08), (2.7, .88)], [(-2.69, 2.05), (-2.6, 2.18), (0, 2.22), (1.2, 2.16), (1.55, 2.0), (2.25, 1.12), (2.3, 1.)]))
def body(kind, taxi=False):
    Ln, W, z0, belt, roof = KIND[kind]; n = 97; u = np.linspace(-1, 1, n); y = np.sign(u)*(1-(1-np.abs(u))**1.25)*Ln/2*.9995; sm = lambda k, v: np.array([np.interp(v+d, *np.array(k).T) for d in np.linspace(-.13, .13, 9)]).mean(0)
    zb, zr = sm(belt, y), sm(roof, y); a = np.abs(y)/(Ln/2); w = W*(1-.13*a**5-.34*np.clip((a-.86)/.14, 0, 1)**2.4); lo = z0+.16*np.clip((a-.80)/.2, 0, 1)**2; dn = .10*np.clip((a-.90)/.10, 0, 1)**2; zb = zb-dn; H = np.maximum(zr-zb, 0); h = np.clip(H/.42, 0, 1); O = np.zeros(n)
    S = [(O, lo), (w*.90, lo), (w*.985, lo+.10), (w, lo+.24), (w*1.0, (lo+zb)/2+.08), (w*.985, zb-.13), (w*.955, zb-.035), (w*.90, zb), (w*.865, zb+.012), (w*(.84-.05*h), zb+.015+H*.50), (w*(.80-.115*h), zb+.02+H*.90), (w*(.62-.05*h), zb+.03+H*.99), (w*.3, zb+.040+H*1.012), (O, zb+.045+H*1.018)]
    k = len(S); V = []; F = []; ms = []
    for i in range(n): V += [(float(x[i]), float(y[i]), float(z[i])) for x, z in S]+[(-float(x[i]), float(y[i]), float(z[i])) for x, z in S[-2:0:-1]]
    R = 2*k-2; sl = np.abs(np.gradient(zr, y)); L2 = Ln/2; pil = [-.32 if kind != "van" else .55]
    if kind == "suv": pil.append(-1.35)
    for i in range(n-1):
        ym = (y[i]+y[i+1])/2; Hm = (H[i]+H[i+1])/2
        for j in range(R):
            q = j if j < k-1 else R-1-j; m = P_
            if q == 0 or (q == 1): m = T_
            if q in (8, 9) and Hm > .20 and all(abs(ym-p) > .055 for p in pil) and (kind != "van" or ym > -.2): m = G_
            if q >= 10 and Hm > .06 and sl[i] > .26 and ym > -L2*.985: m = G_
            j2 = (j+1) % R; F.append((i*R+j, i*R+j2, (i+1)*R+j2, (i+1)*R+j)); ms.append(m)
    F += [tuple(range(R)), tuple(range((n-1)*R+R-1, (n-1)*R-1, -1))]; ms += [P_, P_]
    def box(lo_, hi_, m):
        b = len(V); (x0, y0, zz0), (x1, y1, zz1) = lo_, hi_; V.extend([(x0, y0, zz0), (x1, y0, zz0), (x1, y1, zz0), (x0, y1, zz0), (x0, y0, zz1), (x1, y0, zz1), (x1, y1, zz1), (x0, y1, zz1)]); F.extend([tuple(b+q for q in f) for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]); ms.extend([m]*6)
    def disc(x, yy, z, r0, r1, wd, m, seg=28):        # wheel ring facing +-x
        sg = np.sign(x); b = len(V)
        for r_, xx in ((r0, x), (r1, x), (r1, x-sg*wd)): V.extend([(xx, yy+r_*math.cos(t), z+r_*math.sin(t)) for t in np.arange(seg)/seg*2*np.pi])
        for a_ in range(2): F.extend([(b+a_*seg+s, b+a_*seg+(s+1) % seg, b+(a_+1)*seg+(s+1) % seg, b+(a_+1)*seg+s) for s in range(seg)]); ms.extend([m]*seg)
    yf = lambda q: float(y[np.nonzero(w >= q)[0].max()]); fz, tz = zb[-6]-.14, zb[5]-.13; fy, ty = L2, -L2; ws = W*.80
    for sd in (-1, 1):
        for i in range(5): xx = sd*(ws-.03-i*.085); yy = min(fy, yf(abs(xx)+.03)+.045); box((xx-.036, yy-.09, fz-.045), (xx+.036, yy, fz+.050), H_)       # five little lamps per side
        box((min(sd*.36, sd*(ws+.03)), ty+.035, tz-.03), (max(sd*.36, sd*(ws+.03)), ty+.10, tz+.045), R_); box((min(sd*(ws-.02), sd*(ws+.115)), ty+.09, tz-.05), (max(sd*(ws-.02), sd*(ws+.115)), ty+.26, tz+.055), R_)
        for wy in (Ln*.298, -Ln*.300): disc(sd*(W+.006), wy, .335, .0, .405, .05, T_); disc(sd*(W+.016), wy, .325, .0, .325, .22, T_); disc(sd*(W+.022), wy, .325, .05, .215, .01, C_)
        iy = np.interp(.78, y, np.arange(n)); zz = float(np.interp(.78, y, zb)); box((sd*(W*.90) if sd > 0 else sd*(W+.17), .70, zz+.02), (sd*(W+.17) if sd > 0 else sd*(W*.90), .84, zz+.17), P_)
        for yy in (-.32, .82, -1.25): box((sd*W-.004, yy-.006, lo[n//2]+.12), (sd*W+.004, yy+.006, float(np.interp(yy, y, zb))-.10), T_)
    box((-W*.50, fy-.10, lo[n//2]+.10), (W*.50, fy+.006, fz-.09), T_); box((-W*.62, ty+.03, lo[n//2]+.12), (W*.62, ty+.05, tz-.16), T_)
    if taxi: zt = float(zr.max())+.02; box((-.34, -.36, zt), (.34, -.16, zt+.17), A_)
    me = bpy.data.meshes.new("FR_car_"+kind+("t" if taxi else "")); me.from_pydata(V, [], F); me.polygons.foreach_set("material_index", np.array(ms, "i4")); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); me.update(); me.set_sharp_from_angle(angle=math.radians(38)); return me
PAINT = [(.012, .013, .016), (.012, .013, .016), (.13, .135, .15), (.05, .055, .065), (.20, .006, .010), (.008, .025, .10), (.30, .30, .29), (.012, .055, .06)]
def cars(E, coll, obj, log):
    c = coll("FR_cars"); r = np.random.default_rng(21); import fr_car2; lib = fr_car2.library()
    keys = ["sedan", "suv", "hatch", "van", "sedant"]; f = FR.astype(float); back = np.where(f < 1171, 0, -(f-1171)*M.ss(f, 1171, 1185)); fr0 = np.where(f < M.STOP, f-M.STOP, 0.); nl = nc = 0; C = M.CAM_POS
    for k in range(M.NS):
        s0 = M.SLABS[k]; near = -80 < s0 < 105; far = s0 > 430
        if 200 < s0 < 420: continue                              # the bend itself stays empty: only light runs over it
        for sd in (-1, 1):
            for x in (2.7, 6.1, 9.5):
                y = r.uniform(0, 7)
                while y < M.L-3:
                    if r.random() < (.80 if near or far else .55):
                        kd = keys[int(r.choice(5, p=[.27, .24, .18, .09, .22]))]; px = sd*x+r.normal(0, .12); wy = s0+y
                        d = np.min(np.linalg.norm(C-np.array([px, wy, .7]), axis=1)); dn = np.min(np.linalg.norm(C[M.IX(1002):M.IX(1036)]-np.array([px, wy, .7]), axis=1)); d = 0 if dn < 6.5 else d
                        if not (-14 < wy < 11.5 and x < 3) and not (-6 < wy < 9.5 and x < 7) and d > 3.1:
                            o = obj("FR_car", lib[kd], c, E[k], None, (0, 0, 0 if sd > 0 else math.pi)); o.color = (*((.62, .30, .012) if kd.endswith("t") else PAINT[int(r.integers(len(PAINT)))]), 1); v = r.uniform(.30, .42)*sd
                            o.location = (px, y, .0); N.key_path(o, "location", FR, y+v*(fr0+back), 1); nc += 1
                            if -30 < s0 < 105 and abs(wy-101) < 120:          # the second strike throws them up; they hang there, tilted, until time runs back
                                q = M.shock_age((px, wy)); q = np.clip(q, 0, None); H = 7.5*math.exp(-math.hypot(px-4, wy-101)/38)*r.uniform(.5, 1.3); e = (1-np.exp(-q/3.2))*(1+.22*np.exp(-q/8.)*np.sin(q*.55))*(1-M.ss(f, 1170, 1186)); N.key_path(o, "location", FR, H*e, 2)
                                for ax, am in ((0, .34), (1, .46)): N.key_path(o, "rotation_euler", FR, r.normal()*am*e+.02*np.sin(q*.12+ax)*(q > 0)*e, ax)
                            if near or far:
                                ld = bpy.data.lights.new("FR_beam", "SPOT"); ld.spot_size = 1.25; ld.spot_blend = .8; ld.shadow_soft_size = .10; ld.energy = 2600 if far else 1500; ld.color = (1, .86, .66); lo = obj("FR_beam", ld, c, o, (0, 2.6, .72), (math.radians(82), 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False; nl += 1
                                if -45 < wy < 45:          # near the lens the lamps throw real light on the wet road (from 962 on, the plates before stay as they are)
                                    N.key_path(ld, "energy", FR, 1500+2600*M.ss(f, 962, 972)); lt = bpy.data.lights.new("FR_taill", "AREA"); lt.shape = "RECTANGLE"; lt.size, lt.size_y = 1.5, .12; lt.color = (1, .03, .015); tl = obj("FR_taill", lt, c, o, (0, -2.62, .80), (math.radians(-68), 0, 0)); tl.visible_camera = tl.visible_glossy = tl.visible_transmission = False; N.key_path(lt, "energy", FR, 75*M.ss(f, 962, 972))
                    y += r.uniform(6.6, 12.)
    log("cars", nc, "beams", nl)
