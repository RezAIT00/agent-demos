"""drive A's front foot with exactly the motion of the fluid sim"""
import sys,os,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import step
def patch(samurai,cam):
    old=samurai.pose_at
    if getattr(old,'_splash',0): return
    def pose_at(w,shot,f,base=None,cam_=None):
        p=old(w,shot,f,base,cam_ or cam)
        if shot=='S05' and w=='A':
            T0=cam.time(shot,7)[0];t=cam.time(shot,f)[0]-T0;ts=t+step.CONTACT
            if ts<0:x,z,pi=step.pose(0);x+=step.FWD*ts;z-=step.VZ*ts*.9;pi+=min(8,-ts*300)
            else:x,z,pi=step.pose(ts)
            end=step.pose(1)[1];F,L,y,h=samurai.POSES['A_CLASH']['footR'];p['footR']=(F+x,L,y,-pi);p['liftR']=z-end
        return p
    pose_at._splash=1;samurai.pose_at=pose_at
