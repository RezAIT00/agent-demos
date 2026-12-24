p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
a="            hd = a.mean(0) - pv; hd /= max(1e-6, np.linalg.norm(hd)); nrm"; assert s.count(a)==1
s=s.replace(a,"            low = a[a[:, 2] < pv[2] - .06] if 'chincord' in o.name else a      # chin cord: only its two tails hang, not the loop round the jaw\n            hd = low.mean(0) - pv; hd /= max(1e-6, np.linalg.norm(hd)); nrm")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
