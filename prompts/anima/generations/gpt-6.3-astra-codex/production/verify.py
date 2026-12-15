"""Sanity checks on the published file and the data generated from it."""
from pathlib import Path
import json,hashlib,math,re,subprocess
import numpy as np
from scipy.signal import find_peaks
def read(f):return json.load(open(f,encoding='utf-8-sig'))
def sha(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
p=read('ffprobe.json')
v,a=p['streams']
assert (v['width'],v['height'],v['codec_name'],v['profile'],v['pix_fmt'])==(1080,1350,'h264','High','yuv420p')
assert all(v[k]=='bt709' for k in ('color_space','color_transfer','color_primaries'))
assert v['sample_aspect_ratio']=='1:1' and v['nb_frames']=='2400' and v['avg_frame_rate']=='60/1'
assert (a['codec_name'],a['profile'],a['sample_rate'],a['channels'])==('aac','LC','48000',2)
assert float(v['duration'])==40 and float(a['duration'])==40 and float(p['format']['duration'])==40
assert a['duration_ts']==1920000
with open('anima.mp4','rb') as fh:prefix=fh.read(262144)
assert 0<prefix.find(b'moov')<prefix.find(b'mdat') and b'crf=15.0' in prefix
tt=np.array([float(x) for x in subprocess.check_output(['ffprobe','-v','error','-threads','4','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','csv=p=0','anima.mp4']).decode().replace(',',' ').split() if re.fullmatch('[.0-9]+',x)])
assert len(tt)==2400 and max(abs(tt-np.arange(2400)/60))<1e-6
s=read('score.json');notes=s['notes']
for n in notes:
 out=s['strings'][n['k']];assert abs(.5*math.sqrt(out['T']/out['mu'])/(n['length']*.001)-n['frequency'])<1e-9
 assert abs(n['time']*60-n['frame'])<1e-7
end=max(n['time']+n['duration'] for n in notes)
assert abs(end-40)<1e-7
col=read('hook/colour.json')
assert len(col)==400 and all(e['frame']==i*6 and sum(e['counts'])==e['qualifying_pixels'] for i,e in enumerate(col))
def stats(a):return {'bins_min':min(e['bins'] for e in a),'mean_value_min':min(e['meanV'] for e in a)}
assert all(e['bins']>=(4 if i<50 else 3) and e['meanV']>=(.30 if i<50 else .25) for i,e in enumerate(col))
luma=np.array(read('hook/luma.json'));assert len(luma)==2400
pid=find_peaks(np.tile(luma,3),prominence=.10)[0]
major=int(max(np.count_nonzero((pid>=i)&(pid<i+60)) for i in range(2400,4800)))
audio=read('audio_report/analysis.json')
assert audio['source']=='anima.mp4' and sorted(set(n['frame'] for n in notes))==[e['frame'] for e in audio['events']]
onset=max(abs(e['offset_frames']) for e in audio['events'])
assert onset<=1
raw=read('reproducibility.json')
assert raw[0][1]==raw[-1][1]==raw[-2][1]==raw[-3][1] and raw[1][1]==raw[4][1]
for t in [7.42,33,38.2]:
 assert sum(a==t for a,b in raw)>1 and len({b for a,b in raw if a==t})==1
direct=read('standalone.json')
assert direct['match'] and not direct['errors'] and direct['ready']<20000 and direct['offline']['sound']==sha('music.wav')
assert read('hook/loop.json')['mean_abs_difference_8bit']==0.0
assert sha('stills/00_soul.png')==sha('stills/12_return.png')
assert int(p['format']['size'])==Path('anima.mp4').stat().st_size
assert len(list(Path('stills').glob('[0-9]*.png')))==14 and len(list(Path('stills').glob('detail_*.png')))>=4
import struct
for name in ['hook/phone_0s.png','hook/phone_2s.png']:
 with open(name,'rb') as f:assert struct.unpack('>II',f.read(24)[16:])==(432,540)
loud=Path('audio_report/ebur128.txt').read_text(encoding='utf8').split('Summary:')[-1]
integ=float(re.search(r'I:\s*([-0-9.]+) LUFS',loud)[1])
peak=float(re.search(r'Peak:\s*([-0-9.]+) dBFS',loud)[1])
assert -15<=integ<=-13 and peak<=-1
stereo=read('audio_report/stereo_and_loop.json')
assert stereo['stereo_pairs']==1920000 and stereo['short_term_LUFS']['largest_change_3s']<8
assert len(audio['events'])==44 and len(notes)==49
play=read('playback.json');assert play['ok'] and play['duration']==40 and play['corrupt']==0 and play['total']==2400
live=read('live_check.json');assert live['readyMs']<20000 and live['track']['tracking'] and live['pause']['paused'] and live['replay']['mode']=='movie'
assert live['before']==live['after']<live['bend']['frequency']
fps=[r['fps'] for r in live['samples'] if r['mode']=='movie' and r.get('fps')]
assert min(fps)>=40
record={'checks':'pass','hashes':{f:sha(f) for f in ['anima.html','anima.mp4','music.wav','score.json']},'count':live['count'],'live_ready_ms':live['readyMs'],'callback_min':min(fps),'callback_mean':sum(fps)/len(fps),'frames_at_one_x':play['total'],'dropped':play['dropped'],'size':p['format']['size'],'audio_rate':a['bit_rate'],'opening':stats(col[:50]),'all':stats(col),'note_count':len(notes),'attack_count':len(audio['events']),'max_offset_frames':onset,'join_rgb_mad':read('hook/loop.json')['mean_abs_difference_8bit'],'luma':{'min':float(luma.min()),'max':float(luma.max()),'adjacent_max':float(max(abs(np.diff(luma)))),'max_peaks_per_s_with_0.10_prominence':major}}
record.update(dict(integrated_LUFS=integ,true_peak_dBTP=peak,corrupt=play['corrupt'],direct_file_ready_ms=direct['ready']))
print(json.dumps(record,indent=2));json.dump(record,open('checks.json','w'),indent=2)
