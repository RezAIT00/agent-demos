"""encode.py film | novoice | compare | check      lossless chunks (work/seg) + sound -> out/v2/ (set OUT to choose another folder under out/)
Sound: work/au/mix.wav and mix_novoice.wav if they exist, else the finished tracks of version 1 (out/*.mp4), copied without re-encoding."""
import os, sys, subprocess, json, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); O = (R + '/out/' + os.environ.get('OUT', 'v2')).rstrip('/'); os.makedirs(O, exist_ok=True); L = R + '/work/seg/list.txt'
FF = ['ffmpeg', '-v', 'error', '-stats', '-y']; TAG = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']; AAC = ['-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2']
def run(*a): print(' '.join(a[-6:])); subprocess.run(list(a), check=True)
def snd(wav, v1):
    w = f'{R}/work/au/{wav}.wav'; return (w, AAC) if os.path.exists(w) else (f'{R}/out/{v1}.mp4', ['-c:a', 'copy'])
def lst(): s = sorted(glob.glob(R + '/work/seg/????.mkv')); assert len(s) == 45, f'{len(s)} of 45 chunks'; open(L, 'w').write(''.join(f"file '{os.path.basename(x)}'\n" for x in s))
def film():
    lst(); a, ac = snd('mix', 'laser-at-amc'); run(*FF, '-f', 'concat', '-safe', '0', '-i', L, '-i', a, '-map', '0:v', '-map', '1:a', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709', '-threads', '8', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '13', '-maxrate', '110M', '-bufsize', '160M', '-g', '48', '-aq-mode', '3', *TAG, *ac, '-movflags', '+faststart', O + '/laser-at-amc.mp4')
def novoice(): a, ac = snd('mix_novoice', 'laser-at-amc-no-voice'); run(*FF, '-i', O + '/laser-at-amc.mp4', '-i', a, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', *ac, '-movflags', '+faststart', O + '/laser-at-amc-no-voice.mp4')
def compare():                                                              # film frame n sits at reference time n/24, so the two run in sync from zero
    run(*FF, '-i', O + '/laser-at-amc.mp4', '-i', R + '/reference/X0QgqzJuhMo.mkv', '-filter_complex', '[0:v]scale=1920:804:flags=lanczos,setsar=1[a];[1:v]fps=24,scale=1920:-2:flags=lanczos,crop=1920:804,setsar=1,tpad=stop_mode=clone:stop_duration=2[b];[a][b]vstack=shortest=1,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[v]', '-map', '[v]', '-map', '0:a', '-threads', '8', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-t', '44.5', *TAG, *AAC, '-movflags', '+faststart', O + '/compare.mp4')
def check():
    for f in ('laser-at-amc', 'laser-at-amc-no-voice', 'compare'):
        p = f'{O}/{f}.mp4'
        if not os.path.exists(p): print(f, 'missing'); continue
        j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', p], capture_output=True, text=True).stdout); v, a = j['streams'][:2]
        d = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '8', '-i', p, '-f', 'null', '-'], capture_output=True, text=True).stderr.strip()
        l = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1].split(); g = lambda k: l[l.index(k) + 1]
        print(f, v['codec_name'], v['profile'], v['pix_fmt'], f"{v['width']}x{v['height']}", v['r_frame_rate'], v['nb_read_packets'], 'frames', v.get('color_primaries'), v.get('color_transfer'), v.get('color_space'), '|', a['codec_name'], a['sample_rate'], a['channels'], 'ch |', j['format']['duration'], 's', f"{int(j['format']['bit_rate'])/1e6:.1f} Mb/s", f"{int(j['format']['size'])/1e6:.0f} MB |", g('I:'), 'LUFS', g('Peak:'), 'dBTP | decode', d or 'clean')
if __name__ == '__main__':
    for c in sys.argv[1:]: {'film': film, 'novoice': novoice, 'compare': compare, 'check': check}[c]()
