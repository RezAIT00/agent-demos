p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
a='hands="grip", elbowR=(-.2, -1, -.4), elbowL=(.3, .5, -1)),'; assert s.count(a)==1
s=s.replace(a,'hands="grip", grip_turn=dict(L=(-12, 0)), elbowR=(-.2, -1, -.4), elbowL=(.3, .5, -1)),')
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
