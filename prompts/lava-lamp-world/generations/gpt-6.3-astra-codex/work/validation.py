import json, subprocess as sp, wave
from pathlib import Path
import numpy as np
movie=Path('lava-lamp-world.mp4')
info=json.loads(Path('work/probe.json').read_text())
video,audio=info['streams']
assert (video['codec_name'],video['profile'],video['pix_fmt'])==('h264','High','yuv420p')
assert [video.get(k) for k in ('color_transfer','color_primaries','color_space')]==['bt709']*3
assert (video['width'],video['height'],video['nb_frames'],video['avg_frame_rate'])==(1080,1350,'2400','60/1')
assert float(video['duration'])==float(audio['duration'])==40
assert (audio['codec_name'],audio['profile'],audio['sample_rate'],audio['channels'])==('aac','LC','48000',2)
packets=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts,duration','-of','json',str(movie)]))['packets']
scale=int(video['time_base'].split('/')[1])//60
assert [x['pts'] for x in sorted(packets,key=lambda x:x['pts'])]==[i*scale for i in range(2400)]
assert all(x['duration']==scale for x in packets)
with movie.open('rb') as f:
 result={};offset=0
 while offset<movie.stat().st_size:
  f.seek(offset);size=int.from_bytes(f.read(4),'big');name=f.read(4).decode('ascii')
  result[name]=offset
  if size==1:size=int.from_bytes(f.read(8),'big')
  if size==0:break
  offset+=size
assert result['moov']<result['mdat']
waveform=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-xerror','-i',str(movie),'-vn','-f','f32le','-t','40','-']),dtype='<f4').reshape(-1,2)
assert len(waveform)==1920000
st=waveform.astype(float)
mono=st.mean(axis=1)
F=np.abs(np.fft.rfft(mono))**2
def band(a,b):return round(float(10*np.log10(F[a*40:b*40].sum()/F.sum())),2)
# Track narrow high partials across half-second windows, quarter-second hops.
a=np.lib.stride_tricks.sliding_window_view(mono,24000)[::12000]
windows=abs(np.fft.rfft(a*np.hanning(24000),axis=1))/6000.
peak=float(20*np.log10(windows[:,1000:].max()))
Q={'frames_verified':len(packets),'tick_spacing':scale,'timescale':scale*60,'atoms':result,'decoded_audio_samples_per_channel':len(st),'audio_loop_step':abs(st[-1]-st[0]).tolist(),'peak_dbfs_above_2khz_500ms_hann':peak,'energy_relative_db':{'0_60Hz':band(0,60),'2_5kHz':band(2000,5000),'5_24kHz':band(5000,24000)},'LR_correlation':float(np.corrcoef(st.T)[0,1])}
print(Q)
Path('work/validation.json').write_text(json.dumps(Q,indent=2))

