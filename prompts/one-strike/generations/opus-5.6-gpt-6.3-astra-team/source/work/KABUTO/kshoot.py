import sys; sys.path.insert(0,'core'); from common import *
C=(0,-.05,1.66); VW=lambda A:dict(front=((-.12,-1.25,1.60),(0,-.05,1.70 if A else 1.76),50),q=((-.85,-.95,1.70),(0,-.05,1.70 if A else 1.76),50),side=((1.35,-.10,1.68),(0,-.03,1.69),55),back=((.65,1.15,1.78),(0,0,1.68),52),top=((-.35,-.55,2.35),(0,-.04,1.74),60),
 visor=((-.22,-.75,1.72),(-.045,-.17,1.69),85),lace=((.75,.35,1.66),(.13,.05,1.60),95),knot=((.10,-.75,1.52),(0,-.16,1.50),80),fuk=((-.40,-.62,1.70),(-.13,-.09,1.68),95),tassel=((.18,.62,1.72),(0,.09,1.665),85),crest=((-.25,-.95,1.85),(0,-.2,1.84),60),horn=((.55,-.80,1.80),(.20,-.09,1.86),55),hornroot=((.42,-.72,1.70),(.165,-.09,1.745),120),bowlc=((-.40,-.75,1.86),(-.02,-.10,1.755),95),tehen=((-.10,-.42,2.02),(0,-.045,1.80),80))

STATE={}
def shoot(var,views,tag,neu=False,full=False,ctx=True):
    S=bpy.context.scene; setup_render(w=1920 if full else 1100,h=1080 if full else 825,spp=64 if full else 40)
    if not STATE.get('l'): night_studio((0,-.05,1.68),.42,neutral=neu); STATE['l']=1
    S.view_settings.exposure=0 if neu else .9
    if ctx and var not in STATE:
        STATE[var]=[]
        for f,n in (('publish/MASK.blend','MASK_'+var),)+((('publish/CUIRASS.blend','CUIRASS_'+var),) if 'cu' in sys.argv else ()):
            try: STATE[var]+=list(append_collection(f,n).all_objects)
            except Exception as x: print('ctx',x)
    for k in 'AB':
        c=bpy.data.collections.get('KABUTO_'+k)
        for o in (list(c.objects) if c else [])+STATE.get(k,[]): o.hide_render=k!=var
    V=VW(var=='A')
    for v in views:
        l,t,f=V[v]; o=camera(l,t,f,fstop=11,name='C_'+v); render(f'stills/KABUTO/{tag}_{var}_{v}.png')
