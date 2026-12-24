import sys; sys.path.insert(0,'core'); from common import *
# args: S mode out_prefix
a=args(); S=a[0]; which=a[1].split(','); pre=a[2]; views=a[3].split(','); reset()
c=append_collection('publish/HANDS.blend',f'HANDS_{S}')
for o in list(c.objects):
    if o['hand'] not in which: bpy.data.objects.remove(o)
k=append_collection('publish/KATANA.blend',f'KATANA_{S}')
if 'SAYA_L' in which: append_collection('publish/KATANA.blend',f'SAYA_{S}')
V=dict(back=((-.42,.16,.02),(0,.03,-.10),60),back2=((-.30,.30,.10),(0,.03,-.06),60),palm=((.40,-.12,.02),(0,.02,-.12),60),front=((.06,-.45,.04),(0,.01,-.12),60),knk=((-.17,-.09,-.01),(-.02,.005,-.055),80),
  thumb=((-.16,-.24,-.03),(0,-.02,.02),70),thumb2=((.20,-.22,.10),(.005,-.02,.02),70),wr=((-.22,.22,-.1),(-.01,.07,-.10),80))
night_studio((0,.02,-.07),.28); 
import mathutils
for l in bpy.data.objects:
    if l.type=='LIGHT' and l.name=='FILL': l.data.energy*=3
setup_render(None,900,900,64); bpy.context.scene.view_settings.exposure=.3
for v in views: p,t,l=V[v]; camera(p,t,l,name=v); render(f'{pre}_{v}.png')
