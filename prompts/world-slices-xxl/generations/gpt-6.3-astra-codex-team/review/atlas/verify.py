"""After python atlas.py, run python review/atlas/verify.py from the project root."""
from pathlib import Path
from urllib.parse import urlsplit
import base64
import json
import re
import pymupdf
from PIL import Image

root=Path(__file__).resolve().parents[2]
out=root/'atlas'
data=json.loads((root/'qa'/'atlas.json').read_text(encoding='utf-8-sig'))
ps=data['plans']
assert len(ps)==16 and len(data['sections'])==8
for p in ps:
    for key,count in [('h',p['rows']*p['cols']),('axis',1551),('detail',161*161)]:
        assert len(base64.b64decode(p[key],validate=True))==count*2
    assert all(k in p['views'] for k in ['inside','street'])
    assert all(len(f)==11 for f in p['footprints'])
    assert all(len(f) in (6,8) for f in p['roads'])
with pymupdf.open(out/'field-atlas.pdf') as doc:
    assert len(doc)==8 and len(doc.get_toc())==8
    for i,page in enumerate(doc):
        body=page.get_text()
        assert all(term in body for term in [ps[i]['name'],ps[i+8]['name'],'RADIAL SECTION','SIGHT POINT'])
        words=page.get_text('words')
        for j,u in enumerate(words):
            assert page.rect.contains(pymupdf.Rect(*u[:4])),(i+1,u)
            for v in words[j+1:]:
                if min(u[2],v[2])-max(u[0],v[0])>1 and min(u[3],v[3])-max(u[1],v[1])>4:
                    raise AssertionError(('Overlapping type',i+1,u[4],v[4]))
        png=out/(f'{i+1:02}-'+ps[i]['name'].replace(' ','-')+'-'+ps[i+8]['name']+'.png')
        with Image.open(png) as sheet:
            assert sheet.size==(3360,3008)
            sheet.verify()
        print(png.name,'OK')
for path in [out/'sources.md',out/'README.md']:
    md=path.read_text(encoding='utf8')
    refs=re.findall(r'\]\(([^()\s]+)\)',md)
    for ref in refs:
        target=urlsplit(ref)
        if not target.scheme and target.path:
            assert (path.parent/target.path).exists(),(path.name,ref)
    print(path.name,'local links OK')
print('Included',sum(row[-1]!='stone' for p in ps for row in p['footprints']),'selected static blocks,',
      sum(len(p['roads']) for p in ps),'paving polygons and',sum(len(p['trees']) for p in ps),'sampled crowns.')
print('Mexican plot footprints',len(ps[13].get('islands',[])),'(uses mapped cultivation belts when 0).')
