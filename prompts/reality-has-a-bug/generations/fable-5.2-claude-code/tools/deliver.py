# out/film.mp4 (near-lossless picture) + soundtrack.wav -> reality_bug.mp4 and reality_bug_x.mp4
import subprocess, os, sys
src, wav = 'out/film.mp4', 'soundtrack.wav'
col = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
def run(a): print(' '.join(a[-6:])); subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *a], check=True)
run(['-i', src, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', *col, '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', 'reality_bug.mp4'])
kb = 9700 # 68 s * (9700 + 256) kbit/s = 84.6 MB
run(['-i', src, '-an', '-c:v', 'libx264', '-preset', 'slow', '-b:v', f'{kb}k', '-maxrate', '16000k', '-bufsize', '24000k', *col, '-pass', '1', '-passlogfile', 'out/p2', '-f', 'null', 'NUL'])
run(['-i', src, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-b:v', f'{kb}k', '-maxrate', '16000k', '-bufsize', '24000k', *col, '-pass', '2', '-passlogfile', 'out/p2', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', 'reality_bug_x.mp4'])
for f in ('reality_bug.mp4', 'reality_bug_x.mp4'): print(f, round(os.path.getsize(f) / 1e6, 1), 'MB')
