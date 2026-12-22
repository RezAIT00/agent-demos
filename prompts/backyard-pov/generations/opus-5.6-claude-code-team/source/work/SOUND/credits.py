"""audio/CREDITS.md from the list of files the last mix really used (audio/placed.json). Run after every mix: python credits.py"""
import sys,os,json,io,contextlib; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); os.chdir(HERE); sys.argv=['x']
with contextlib.redirect_stdout(io.StringIO()): import fsd
P=json.load(open('../../audio/placed.json')); U=sorted(P['used']); I=[l.rstrip('\n').split('\t') for l in open('index.tsv',encoding='utf8')]
what={}
o=['# Sound credits: BACKYARD POV',f"\nEvery sound in `audio/mix_{P['version']}.wav` is a real recording from an online library. Nothing is synthesised or generated. No music, no speech.",
'All files were cut, filtered, levelled and placed in space by `audio/mix.py`; the list below is made by `work/SOUND/credits.py` from the files that mix really used.',
'\n**Please credit** the CC BY authors below when the film is published (a line in the description is enough). The other sources need no credit.',
'**Do not pass on the raw files:** `audio/raw/`, `audio/clips/` and the stems are for this film only. Sonniss and Adobe allow use inside a film, not handing out the sounds on their own. Sonniss also forbids using them to train AI.','']
cc=[];c0=[]
for k in U:
    if k.startswith('commons/'):
        j=json.load(open('../../audio/raw/'+os.path.dirname(k)+'/info.json')); m=json.loads(j['meta']); u=j['url']; t=__import__('urllib.parse').parse.unquote(u.split('File:')[1]).replace('_',' '); assert m['LicenseShortName'].startswith('CC BY') and 'SA' not in m['LicenseShortName']; cc.append(f"- **{t}** by {m['Artist']}, {u} ({m['LicenseShortName']}, {m['LicenseUrl']}), sound track only, cut and filtered")
    if k.startswith('fsd50k/'):
        i=k.split('/')[1]; d=fsd.D[i][1] if isinstance(fsd.D[i],(tuple,list)) else fsd.D[i]; L=fsd.lic(d); row=f"- **{d['title'].strip()}** by {d['uploader']}, https://freesound.org/s/{i}/ ({'CC0 1.0' if L=='CC0' else 'CC BY, '+d['license']})"; (c0 if L=='CC0' else cc).append(row)
o+=['## Attribution required (Creative Commons BY)']+cc+['- **Motus: A dataset of higher-order Ambisonic room impulse responses measured in a room with varying furniture** by G. Götz, S. J. Schlecht, V. Pulkki (Aalto University), https://zenodo.org/records/4923187 (CC BY 4.0). Used as the sound of the room: '+', '.join(os.path.basename(k) for k in U if k.startswith('ir/'))]
o+=['\n## Public domain (CC0)']+c0+['\nThe Freesound files above were taken from the FSD50K research set (E. Fonseca et al., https://zenodo.org/records/4060432).']
o+=['\n## Sonniss #GameAudioGDC bundles','Royalty-free, commercial use and film sync allowed, no credit needed. Licence texts: `audio/raw/sonniss_licence/`. Copies fetched from archive.org (lossless FLAC or original WAV).']
for k in U:
    if k.startswith('sonniss/'): it,path,*_=I[int(k.split('/')[1])-1]; a,_,f=path.rpartition('/'); o.append(f"- **{f.rsplit('.',1)[0]}** by {a or 'see bundle'}, https://archive.org/details/{it}")
o+=['\n## Adobe Audition sound effects','"Uncompressed, royalty-free audio sound effects", https://www.adobe.com/products/audition/offers/adobeauditiondlcsfx.html. Licence: `audio/raw/adobe/footsteps/LICENSE.pdf` (may be used, changed and distributed inside a work, not on its own).']
o+=[f"- {os.path.basename(k)[:-4]}" for k in U if k.startswith('adobe/')]
o+=['\n## Head measurements (processing only)','- **SADIE II database, subject D1 (Neumann KU100)**, University of York AudioLab, https://www.york.ac.uk/sadie-project/database.html, Apache License 2.0. C. Armstrong et al., Applied Sciences 8(11), 2018.']
open('../../audio/CREDITS.md','w',encoding='utf8').write('\n'.join(o)+'\n'); n=sum(l.startswith('- **') or l.startswith('- ') for l in o); print(len(U),'files used,',n-1,'lines (without the head set); CC BY:',len(cc),'CC0:',len(c0))
