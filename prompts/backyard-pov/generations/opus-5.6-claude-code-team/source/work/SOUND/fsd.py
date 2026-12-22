import zipfile,json,sys,re,csv,io
R='../../audio/raw/fsd50k_meta/'
z=zipfile.ZipFile(R+'metadata.zip'); D={}
for n in z.namelist():
    if n.endswith('clips_info_FSD50K.json'):
        s='dev' if 'dev' in n else 'eval'
        for k,v in json.load(z.open(n)).items(): v['set']=s; D[k]=v
def lic(v): 
    l=v['license']; return 'CC0' if 'zero' in l else 'BY' if '/by/' in l else 'NC' if 'by-nc' in l else 'S+'
if __name__=='__main__':
    print(len(D))
    for pat in sys.argv[1:]:
        inc,*exc=pat.split('!'); print('##',pat); n=0
        for k,v in D.items():
            t=(v['title']+' | '+' '.join(v['tags'])+' | '+v['description']).replace('\n',' ')
            if lic(v) in('CC0','BY') and all(re.search(p,t,re.I) for p in inc.split('&')) and not (exc and re.search(exc[0],t,re.I)):
                n+=1
                if n<=45: print(' ',k,v['set'],lic(v),v['uploader'][:16],'|',v['title'][:55],'|',v['description'][:150].replace('\n',' ').replace('\r',''))
        print('   n=',n)
