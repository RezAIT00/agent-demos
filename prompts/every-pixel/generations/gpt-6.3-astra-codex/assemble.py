from pathlib import Path
import json,sys
base=Path("work/base.txt").read_text(encoding="utf-8")
part=lambda a,b:base[base.index(a):base.index(b,base.index(a)+1)]
src=lambda f: Path('src/'+f+'.js').read_text(encoding="utf-8")+'\n'
a=base[:base.index("const rt=")]
a+=src("start")+part("function noiseTexture","const lib=")
a+=src("shaders")+part("const make=(v","const fx=")+src("resolve")+part("const output=","const palette=")
a+=src("helpers")+src("routes")+part("const env=[]","function setup(")
a+=src("camera")+src("textile")+src("cities")+src("face")+src("people")+src("terrain")+src("coast")+src("lantern")+src("isles")+src("waterfall")+src("sand")+src("night")+src("micro")+src("pass")
a+=src('score')+src("live")+src("metrology")
a+="init().catch(fail);</script></body></html>\n"
a=a.replace('vec2 p=px*.29;', 'vec2 p=px*.25;')
a=a.replace("opt.get('ss')||1.5","opt.get('ss')||2")
if '--lock' in sys.argv:
 values=[row['pigments'] for row in json.loads(Path('work/design.json').read_text())]
 assert len(values)==6 and all(len(v)==243 for v in values)
 a=a.replace('/*CAL*/null',json.dumps(values,separators=(',',':')))
Path("every-pixel.html").write_text(a,encoding="utf-8")
Path("work/syntax.mjs").write_text(a.split('<script type="module">')[1].split('</script>')[0],encoding="utf-8")


