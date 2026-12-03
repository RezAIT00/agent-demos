"""Encode out/frames + out/soundtrack.wav -> out/first_light.mp4 (H.264 + AAC, faststart).
python tools/encode.py [--frames out/frames] [--audio out/soundtrack.wav] [--out out/first_light.mp4] [--crf 17]
--mux-only VIDEO.mp4 : keep the existing video stream, replace the audio."""
import argparse, subprocess, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--frames', default='out/frames')
ap.add_argument('--audio', default='out/soundtrack.wav')
ap.add_argument('--out', default='out/first_light.mp4')
ap.add_argument('--crf', default='17')
ap.add_argument('--mux-only')
a = ap.parse_args()

audio = ROOT / a.audio
out = ROOT / a.out
tmp = out.with_name(out.stem + '.tmp.mp4')
has_audio = audio.exists()

if a.mux_only:
    video_in = ['-i', str(ROOT / a.mux_only)]
    video_out = ['-c:v', 'copy']
else:
    frames = ROOT / a.frames
    n = len(list(frames.glob('f_*.png')))
    if n != 2400:
        print(f'warning: {n} frames (expected 2400)')
    video_in = ['-framerate', '60', '-i', str(frames / 'f_%05d.png')]
    video_out = [
        # RGB -> BT.709 limited range, tagged, so players do not shift the colours.
        '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', a.crf, '-profile:v', 'high', '-level:v', '4.2',
        '-maxrate', '24M', '-bufsize', '48M', '-g', '120', '-bf', '2',
        '-x264-params', 'aq-mode=3:aq-strength=0.95:deblock=-1,-1',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    ]

cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-stats', '-y', *video_in]
if has_audio:
    cmd += ['-i', str(audio), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000']
cmd += [*video_out, '-t', '40', '-movflags', '+faststart', str(tmp)]
print(' '.join(cmd))
subprocess.run(cmd, check=True)
tmp.replace(out)
print('->', out, f'{out.stat().st_size/1e6:.1f} MB', '' if has_audio else '(NO AUDIO)')
