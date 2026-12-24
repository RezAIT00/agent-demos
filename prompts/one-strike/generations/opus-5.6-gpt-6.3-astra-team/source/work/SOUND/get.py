from pathlib import Path
import re, json, subprocess, html, hashlib, concurrent.futures
base=Path('assets/SOUND')
def get(url):
 return subprocess.check_output(['curl.exe','-fLsS','--max-time','30','--max-filesize','18000000','--proto','=https',url])
def fetch(row):
 k,user,n=row.split()
 url=f'https://freesound.org/people/{user}/sounds/{n}/'
 try:
  page=get(url).decode()
  if not re.search('creativecommons.org/publicdomain/zero/1.0/',page):print(k,'license!');return
  title=html.unescape(re.search('<title>Freesound - (.*?)</title>',page,re.S)[1]).strip()
  cdn=re.search(r'https://cdn.freesound.org/previews/\d+/'+n+r'_\d+-hq.mp3',page)[0]
  blob=get(cdn)
  assert blob[:3]==b'ID3' or blob[0]==255
  (base/(k+'.mp3')).write_bytes(blob)
  (base/(k+'.json')).write_text(json.dumps(dict(title=title,author=user,url=url,source=cdn,sha256=hashlib.sha256(blob).hexdigest(),license='CC0 1.0'),indent=2))
  print(k,len(blob),title,flush=True)
 except Exception as e: print(k,str(e))
if __name__=='__main__':
 rows="""storm Audeption 698811
rain freesoundjon01 323392
blade JohnBuhr 326807
blade2 Christopherderp 342392
blade3 JohnBuhr 326802
draw colorsCrimsonTears 545695
ring cynical2207 456304
iron CHallSmith 870773
heart under_the_hood 550860
breath ValentinPetiteau 569568
breath2 AdrianoAnjos 538870
drip Mega-X-stream 546279
bead bolkmar 451126
spray SpinOpel 780868
cloth khenshom 481075
hide Vrymaa 734598
snap LampEight 400653
wood CheatinSloth 738787
rock alegemaate 364700
pond nilbul 404829
step ChristopherJngs 861370
feet launemax 249911""".splitlines()
 with concurrent.futures.ThreadPoolExecutor(4) as pool: list(pool.map(fetch,rows))
