"""python shared/a4handoff.py   writes countries/us|in/handoff.json and status/agent4.md credits from the download records"""
import json,os,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));J=lambda p:json.load(open(os.path.join(R,p),encoding='utf8')) if os.path.exists(os.path.join(R,p)) else {}
def cr(folder,uids,use):
    d=J(folder+'/credits.json');o=[]
    for u in uids:
        c=d.get(u)
        if not c: print('no credit record',folder,u);continue
        o.append(dict(asset=c['asset'],author=c['author'],license=c['license'],url=c['url'],used_for=use.get(u,'') if isinstance(use,dict) else use))
    return o
CARS={'5773ec0':'car_defender','6669766':'car_sedan','757bc6c':'car_hatch','85ea720':'car_rv','c4d66d2':'car_oldsedan','f69de13':'car_van','531f120':'car_bronco'};CARS2={'501c2fa':'car_pickup','cfaabde':'car_compact'}   # car_minivan, buses, lorries, bikes: own models (shared/a4veh.py)
cars=cr('countries/us/downloads/cars',CARS,CARS)+cr('countries/us/downloads/cars2',CARS2,CARS2);pl=J('countries/us/downloads/plants/credits.json');plants=[dict(asset=c['asset'],author=c['author'],license=c['license'],url=c['url'],used_for='desert_plants.blend') for c in pl.values() if c['asset']=='Cypress tree']   # juniper and opuntia downloads are not in the file
F={'99b25bb':'mosasaur skeleton in the entry face','d0c6209':'ammonite','a54f997':'ammonite','27f7cc9':'ammonite','6681082':'trilobite'};C={'5e16fb6':'rafts','347de9f':'tents','46b592f':'camp chairs'}
PH=dict(asset='Poly Haven textures and plants',author='Poly Haven',license='CC0',url='https://polyhaven.com',used_for='rock, soil, stone, plaster');RB=dict(asset='Microsoft Rocketbox (people, animals)',author='Microsoft',license='MIT',url='https://github.com/microsoft/Microsoft-Rocketbox',used_for='people, cows, goats, mules, horses')
TERR=dict(asset='Terrain tiles (USGS 3DEP elevation, Grand Canyon, Powell Plateau reach)',author='USGS via Mapzen/AWS Terrain Tiles',license='Public domain',url='https://registry.opendata.aws/terrain-tiles/',used_for='canyon terrain')
GUL=dict(asset='Seagull',author='Dayvable',license='CC-BY 4.0',url='https://sketchfab.com/3d-models/dc42ffc81c86480e9e7f7752fa134174',used_for='ravens (shared/birds.blend)')
BO=[dict(asset='Boat_fixed for review',author='KimTsyhanovskyi',license='CC-BY 4.0',url='https://sketchfab.com/3d-models/81bc19b3bd934f0eb1d594e5f81994b0',used_for='rowing boats'),dict(asset='Wooden Boat Remake',author='mansta9',license='CC-BY 4.0',url='https://sketchfab.com/3d-models/a6b2312774ee4caca96519b44c3143d1',used_for='rowing boats')]
I={'22f4f16':'auto-rickshaws'}
S=json.load(open(R+'/shared/a4scene.json'))
for cc,hero,cred in(('us',820,[TERR,PH,RB,GUL]+cars+plants+cr('countries/us/downloads/fossils',F,F)+cr('countries/us/downloads/camp',C,C)),('in',966,[PH,RB]+[dict(c,used_for='cypresses along the pool (shared/desert_plants.blend)') for c in plants if c['asset']=='Cypress tree']+cr('countries/in/downloads/props',I,I)+BO+[c for c in cars if c['used_for'] in('car_hatch','car_oldsedan')])):
    cam=J(f'countries/{cc}/cache/cam.json');s=S[cc];f0=cam[0]['f'];keep=[c for c in cam if (c['f']-f0)%6==0 or c is cam[-1]]
    json.dump(dict(cc=cc,blend=f'countries/{cc}/{cc}.blend',hero_frame=hero,camera=keep,sun=s['sun'],haze=s['haze'],near_frames=s['near'],sounds=s['sounds'],keep_clear=s['keep'],perf=s['perf'],credits=cred),open(f'{R}/countries/{cc}/handoff.json','w'),indent=1);print(cc,len(keep),'keys',len(cred),'credits')
L=['## Credits for shared/vehicles.blend and shared/desert_plants.blend (put these in your handoff.json if you use them)']+[f"- {c['used_for']}: \"{c['asset']}\" by {c['author']}, {c['license']}, {c['url']}" for c in cars+plants]+['- car_minivan, all buses, lorries, tractor, two-wheelers, helicopter: own models, no credit needed. Rickshaw in traffic.blend: "'+'"'.join([c['asset']+'" by '+c['author']+', '+c['license']+', '+c['url'] for c in cr('countries/in/downloads/props',I,I)]),'- sage, brush, grass bases: Poly Haven, CC0. The cypresses (cypress_a, cypress_b) are the CC-BY model by ElectroNick above and need that credit.']
p=R+'/status/agent4.md';t=open(p,encoding='utf8').read().split('## Credits for shared')[0].rstrip()+'\n\n'+'\n'.join(L)+'\n';open(p,'w',encoding='utf8').write(t)
