"""Flat pattern of the hoodie (metres, x across, z up, origin = back neck). Shared by sim.py and tex_hoodie.py"""
import math
def outline():
    """right half, neck side down the sleeve to the hem. (points, open) open = hem and cuff edges, not sewn"""
    a=math.radians(66);d=(math.cos(a),-math.sin(a));n=(-math.sin(a),-math.cos(a));S=(.265,-.055);P=lambda l,w:(S[0]+d[0]*l+n[0]*w,S[1]+d[1]*l+n[1]*w)
    R=[(.10,0),(.18,-.022),S,P(.30,-.004),P(.545,.0),P(.56,.014),P(.63,.016),P(.63,.100),P(.56,.102),P(.545,.118),P(.30,.150),(.288,-.315),(.292,-.45),(.288,-.60),(.268,-.615),(.266,-.685)]
    H=[(.10,0),(.118,.05),(.136,.13),(.138,.22),(.118,.295),(.07,.342),(0,.355)]                      # hood, neck side up to the top
    return R,H
CUFF=(6,7)          # segment of R that is the open cuff
def full():
    R,H=outline();L=[(-x,z) for x,z in R];top=H[::-1]+[];right=R[1:];poly=[(p,"s") for p in H[::-1]]                 # top of the hood, down the right hood side to the neck
    for i,p in enumerate(right):poly.append((p,"s"))
    k=len(poly);left=[(-x,z) for (x,z) in R[::-1]];
    for p in left:poly.append((p,"s"))
    for p in [(-x,z) for x,z in H[1:-1]]:poly.append((p,"s"))
    P=[p for p,_ in poly];n=len(P);op=set()
    for i in range(n):
        a,b=P[i],P[(i+1)%n]
        if abs(a[1]+.685)<1e-6 and abs(b[1]+.685)<1e-6:op.add(i)
        for s in (1,-1):
            c,e=(s*R[6][0],R[6][1]),(s*R[7][0],R[7][1])
            if (math.dist(a,c)<1e-6 and math.dist(b,e)<1e-6) or (math.dist(a,e)<1e-6 and math.dist(b,c)<1e-6):op.add(i)
    return P,op
FACE=[(0,-.055),(.05,-.035),(.082,.03),(.090,.12),(.084,.20),(.055,.262),(0,.285),(-.055,.262),(-.084,.20),(-.090,.12),(-.082,.03),(-.05,-.035)]      # hood opening, front sheet only
POCKET=[(-.105,-.40),(.105,-.40),(.165,-.52),(.165,-.612),(-.165,-.612),(-.165,-.52)]
if __name__=="__main__":
    P,o=full();print(len(P),"points, open edges",sorted(o));assert len(o)==3
