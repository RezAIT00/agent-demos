from ab_review import *
assert ISFULL
data=read(OUT/'birds'/'curves.json')
def dotxy(key,f):
    y=901 if key=='wing' else 981
    row=data[key]
    points=dict(zip(data['frames'],row['value']))
    points.update({k['f']:k['value'] for k in row['keys'] if 486<=k['f']<=600})
    low,high=min(points.values()),max(points.values())
    return 198+497*(f-486)/114, y+22-44*(points[f]-low)/(high-low),points[f]
def find_dot(im,key,f):
    x,y,val=dotxy(key,f)
    i,j=round(x),round(y)
    patch=im[j-6:j+7,i-6:i+7].astype(np.float32)
    score=patch.min(axis=2)
    # white cores are near-neutral, while keyframes and curves are saturated
    mass=np.clip((score-173)/40,0,1)*np.clip((63-np.ptp(patch,axis=2))/30,0,1)
    yy,xx=np.indices(mass.shape)
    u=(xx*mass).sum()/mass.sum()+i-6+.5
    v=(yy*mass).sum()/mass.sum()+j-6+.5
    return [f,key,val,x,y,u,v,mass.sum(),u-x,v-y,np.hypot(u-x,v-y)]
res=[];lamp=[];pics={};wide={};wipe=[]
with av.open(str(source)) as clip:
    st=clip.streams.video[0];st.thread_count=3
    for frame in clip.decode(st):
        f=round(float(frame.pts*frame.time_base)*24)+1
        if f>100:break
        if f not in (*range(57,71),*range(95,101)):continue
        x=round(wipes[f-1]*1920)
        im=frame.to_ndarray(format='bgr24')
        luma=c.cvtColor(im,c.COLOR_BGR2GRAY)
        wipe.append([f,x,luma[460:800,x-2:x+2].mean(),luma[941:990,x-2:x+2].mean()])
    clip.seek(int(480/24/st.time_base),stream=st)
    for frame in clip.decode(st):
        f=round(float(frame.pts*frame.time_base)*24)+1
        if f<504:continue
        im=frame.to_ndarray(format='bgr24')
        if 527<=f<=580:
            for key in ('head','wing'):res.append(find_dot(im,key,f))
        if 555<=f<=578:
            # full-frame context for the graph and pose
            left=im[362:787,375:965]
            graph=im[845:1020,70:720]
            pics[f]=np.vstack((left,c.resize(graph,(590,159),interpolation=c.INTER_AREA)))
        if 504<=f<=515:wide[f]=im[265:851,452:1124].copy()
        if 555<=f<=560:wide[f]=im[:540,1110:].copy()
        if 567<=f<=588:wide[f]=im[285:940,911:1616].copy()
        if 600<=f<=632:wide[f]=im[346:679,725:1348].copy()
        if 633<=f<=679:wide[f]=im[423:846,666:1126].copy()
        if 680<=f<=693:wide[f]=im[230:579,500:1004].copy()
        if 694<=f<=720 or f==692 or f==693:
            # lamp, using inner metal cage
            patch=im[371:480,995:1052]
            lamp.append([f,*patch.mean(axis=(0,1)),c.cvtColor(patch,c.COLOR_BGR2GRAY).mean(),c.cvtColor(im,c.COLOR_BGR2GRAY).mean()])
        if 693<=f<=720:pics[f]=im[172:763,523:1476].copy()
        if f in (560,569,619,643,656,668,684,685,689,694,720):write_img(str(f),im)
grid(wide,'fold_A',range(504,516),4,288)
grid(wide,'entry_B',range(555,561),3,335)
grid(wide,'fold_B',range(567,587),5,271)
grid(pics,'graph',range(557,577),5,288)
grid(wide,'pass',list(range(602,612,2))+list(range(614,629)),4,347)
grid(wide,'place',range(633,657),6,239)
grid(wide,'pack',range(656,680),6,239)
grid(wide,'chirp',range(682,694),4,342)
grid(pics,'flash',range(693,713),4,350)
grid(pics,'finish',range(713,721),4,332)
with (save/'markers.csv').open('w',newline='') as fp:
    w=csv.writer(fp);w.writerow(['frame','key','value','expected_x','expected_y','actual_x','actual_y','area','x_error','y_error','error']);w.writerows(res)
for key in ('head','wing'):
    a=np.array([[r[0],*r[2:]] for r in res if r[1]==key and 557<=r[0]<=576])
    print(key,'area range',a[:,6].min(),a[:,6].max(),'median/max err',np.median(a[:,-1]),np.max(a[:,-1]))
    print('Dot y RMS err vs frames -2 to +2', np.round([np.mean([(dotxy(key,r[0]+delay)[1]-r[5])**2 for r in a])**.5 for delay in (-2,-1,0,1,2)],3))
    print('frame value y_ref y_found area err')
    print(a[:,[0,1,3,5,6,-1]].round(2))
print('Frame wipe X mean through frame vs text area')
print(np.round(wipe,1))
print('Frame lamp RGB Y full')
print(np.round(lamp,1))
np.savetxt(save/'lamp.csv',np.array(lamp),header='frame,B,G,R,grey,global',delimiter=',',fmt='%.3f')
