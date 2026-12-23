"""Write the audio section while preserving other departments' credits."""
from pathlib import Path
import json,os
d=Path(__file__).resolve().parent
target=d.parent/'final/CREDITS.md'
source=json.loads((d/'out/recordings.json').read_text())
start='<!-- REFUGE SOUND BEGIN -->'
end='<!-- REFUGE SOUND END -->'
old=target.read_text(encoding='utf-8-sig') if target.exists() else '# REFUGE credits\n'
if start in old and end in old:
    old=old.split(start)[0].rstrip()+'\n'+old.split(end)[1]
art_start='<!-- REFUGE PICTURE BEGIN -->'
art_end='<!-- REFUGE PICTURE END -->'
if art_start in old and art_end in old:
    old=old.split(art_start)[0].rstrip()+'\n'+old.split(art_end)[1]
picture="""## Picture

REFUGE is a single 30-second camera move rendered in Blender 5.2.3 with Cycles. The animated meshes supply the wireframe. The three overlays follow the hose vertex, camera path and keyed wing and head motion.

### Terrain textures

Both maps come from [Poly Haven](https://polyhaven.com/license) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The production used 1K copies.

- [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) by Rob Tuytel, with a minor adjustment by Rico Cilliers. Diffuse and height maps.
- [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02) by Rob Tuytel. Diffuse map.

The captions use Arial. The hose lettering uses Bahnschrift."""
old=old.rstrip()+'\n\n'+art_start+'\n'+picture+'\n'+art_end
notes=[k for k,m in source.items() if m['artist']=='Alexander Holm']
s=[start,'## Sound and original music','',
'“Under the Visor” was composed for REFUGE. The piano is the [Salamander Grand Piano](https://github.com/Tonejs/audio/blob/master/salamander/README) by Alexander Holm, a recorded Yamaha C5, used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The performance uses transposition, filtering, envelopes and stereo delays. A filtered low string supplies the work light hum.','',
'The individual piano samples are '+', '.join('[%s](%s)'%(k,source[k]['media']) for k in notes)+'.','',
'### Field recordings and Foley','',
'Each recording below is available under the [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). Public Freesound previews were trimmed, layered, panned, filtered or retimed to the animation.','',
'| Use | Recording | Recordist |','|---|---|---|']
purpose={'drip':'Droplet release, impact and low boom','wind':'Distant air','grove':'Forest birds','creak':'Growth and settling nest','leaves':'Wind through leaves','straw':'Moss texture, landings and nest work','wings':'Wing beat Foley','wings_b':'First arrival','flap':'Second arrival','switch':'Claw taps and lamp switch','trill':'Closing chirp','chirp':'Closing chirp'}
for k,m in source.items():
    if k in notes:continue
    assert m['licence']=='CC0 1.0'
    name=m['artist'] if k!='wings' else 'Peter Brucker (XfiXy8)'
    s.append('| %s | [%s](%s) | %s |'%(purpose[k],m['title'].replace('|','/'),m['page'],name))
s.extend(['',end,''])
tmp=target.with_suffix('.sound.tmp')
tmp.write_text(old.rstrip()+'\n\n'+'\n'.join(s),encoding='utf8')
os.replace(tmp,target)
