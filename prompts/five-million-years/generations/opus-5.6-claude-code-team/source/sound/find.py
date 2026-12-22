import json,sys,urllib.parse,urllib.request,urllib.error,time
UA={"User-Agent":"SoundLicenceSearch/1.0 (generic client)"}
def q(s,n=12,kind="filetype:audio"):
    u="https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(dict(action="query",format="json",generator="search",gsrnamespace=6,gsrlimit=n,gsrsearch=s+" "+kind,prop="imageinfo",iiprop="url|extmetadata|size|mime"))
    r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30))
    for p in r.get("query",{}).get("pages",{}).values():
        i=p["imageinfo"][0]; print("  ",p["title"][5:85],"|",round(i.get("duration",0)),"s |",i["extmetadata"].get("LicenseShortName",{}).get("value"),"|",i["size"]//1024,"KB")
for a in sys.argv[1:]:
    k="filetype:audio"
    if a.startswith("v:"): a=a[2:]; k="filetype:video"
    print("##",a); 
    for go in range(4):
        try: q(a,kind=k); break
        except urllib.error.HTTPError as e:
            w=int(e.headers.get("Retry-After") or 20*(go+1)); print("  asked to wait",w,e.code,flush=True)
            if e.code!=429 or w>300: raise SystemExit("stopped: not retrying sooner than asked")
            time.sleep(w+1)
        except Exception as e: print(e); break
    sys.stdout.flush(); time.sleep(6)
