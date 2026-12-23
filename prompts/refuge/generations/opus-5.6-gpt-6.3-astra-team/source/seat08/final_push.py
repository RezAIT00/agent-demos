from ab_review import *
assert ISFULL
with av.open(str(source)) as clip:
    st=clip.streams.video[0];st.thread_count=3
    clip.seek(int(631/24/st.time_base),stream=st)
    crops={}
    for frame in clip.decode(st):
        f=round(float(frame.pts*frame.time_base)*24)+1
        if f<633:continue
        if f>672:break
        im=frame.to_ndarray(format='bgr24')
        crops[f]=im[566:999,760:1173].copy()
grid(crops,'firstpush',range(633,653),5,266)
grid(crops,'lastpush',range(653,673),5,266)
