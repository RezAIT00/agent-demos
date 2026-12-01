exec(open('fit_tray.py').read().split("if __name__=='__main__':")[0])
obs={
 '63':{'rim_front':[(200,782),(300,795),(450,820),(600,842),(750,850),(850,849),(960,837),(1210,800),(1410,775),(1610,745)],
   'rim_back':[(195,744),(300,739),(385,737),(1560,716),(1650,718),(1740,720)],'rim_left':[(142,765)],'rim_right':[(1780,732)],
   'bot':[(215,817),(350,860),(500,887),(650,915),(750,926),(850,927),(950,922),(960,915),(1200,875),(1460,825),(1685,790)]},
 '47':{'rim_front':[(280,752),(430,767),(597,788),(763,802),(930,798),(1097,782),(1347,757),(1597,730)],
   'rim_back':[(280,725),(430,717),(1388,698),(1597,702)],'rim_left':[(223,747)],'rim_right':[(1698,717)],
   'bot':[(288,794),(430,825),(597,861),(763,886),(930,887),(1097,862),(1347,817),(1597,769)]},
 '75':{'rim_front':[(120,790),(240,808),(440,835),(640,865),(840,868),(1040,850),(1240,825),(1540,782),(1740,755)],
   'rim_back':[(120,768),(210,758),(1790,740)],'rim_left':[(67,782)],'rim_right':[(1855,752)],
   'bot':[(135,837),(240,868),(440,917),(640,955),(840,962),(1040,942),(1240,908),(1490,858),(1740,812)]},
}
frames=list(obs)
def unpack(q):
    fov=q[0]; shape=q[1:5]; per={}
    for i,f in enumerate(frames):
        d,el,tx,ty,tz,yaw=q[5+6*i:11+6*i]
        per[f]=[d,el,fov,tx,ty,tz,yaw,*shape]
    return per
def res(q):
    per=unpack(q); out=[]
    for f in frames:
        cam,rim,bot=model(per[f]); R=project(rim,cam); B=project(bot,cam)
        for kind,pts in obs[f].items():
            pts=np.array(pts,float)
            if kind in ('rim_front','rim_back'): out.append(segdist(pts,R).ravel())
            elif kind=='bot': out.append(segdist(pts,B).ravel())
            elif kind=='rim_left': out.append((R[np.argmin(R[:,0])]-pts[0])*2)
            elif kind=='rim_right': out.append((R[np.argmax(R[:,0])]-pts[0])*2)
    fov,depth,rc,hr,slope=q[:5]
    out.append(np.array([(fov-24)*0.8,(rc-90)*0.04,(slope-30)*0.1,(hr-45)*0.08,(depth-700)*0.01]))
    return np.concatenate(out)
q0=[23.3,659,103,40,26]
for f in frames: q0+= [1805,8,-37,170,-50,44.8]
q0=np.array(q0,float)
lb=[8,300,30,18,5]; ub=[50,1200,250,90,90]
for f in frames: lb+=[500,3,-800,-400,-600,10]; ub+=[20000,50,800,400,600,80]
best=None
for el0 in [8,14,22]:
    q=q0.copy(); q[6::6][:]=el0
    s=least_squares(res,np.clip(q,np.array(lb)+1e-3,np.array(ub)-1e-3),bounds=(lb,ub),loss='soft_l1',f_scale=4,max_nfev=600)
    if best is None or s.cost<best.cost: best=s
r=res(best.x)[:-5]; print('rms',np.sqrt(np.mean(r**2)))
per=unpack(best.x)
keys=['dist','el','fov','tx','ty','tz','yaw','depth','rc','hr','slope']
res_d={f:dict(zip(keys,[round(float(v),3) for v in per[f]])) for f in frames}
for f in frames: print(f,res_d[f]); draw(int(f),res_d[f],'crops/fit%s.png'%f)
json.dump(res_d,open('tray_fit.json','w'),indent=1)
