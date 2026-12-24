import requests,os,sys
H={"User-Agent":"asset-fetch/1.0"}
B="https://collectionapi.metmuseum.org/public/collection/v1/"
seen=set();n=0
for q,lim in (("katana blade",7),("tsuba openwork wheel",5),("katana mounting",6),("blade for a sword katana",5)):
    try: ids=requests.get(B.replace("v1/","v1.1/")+"search",params=dict(q=q,hasImages="true",isPublicDomain="true",departmentId=4,limit=40),headers=H,timeout=20).json().get("objectIDs") or []
    except Exception as e: print(e); continue
    k=0
    for i in ids[:25]:
        if k>=lim: break
        if i in seen: continue
        seen.add(i)
        try:
            d=requests.get(B+f"objects/{i}",headers=H,timeout=20).json()
            if not d.get("isPublicDomain") or "Japan" not in (d.get("culture") or ""): continue
            urls=[d["primaryImage"]]+d.get("additionalImages",[])[:3]
            for j,u in enumerate(urls):
                if not u: continue
                r=requests.get(u,headers=H,timeout=60); p=f"assets/katana_ref/{i}_{j}.jpg"; open(p,"wb").write(r.content)
            print(i,d["title"],d.get("objectName"),len(urls)); k+=1
        except Exception as e: print(i,e)
