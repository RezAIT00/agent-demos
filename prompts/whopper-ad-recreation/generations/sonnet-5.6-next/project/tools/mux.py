"""Encode recreation.mp4 (rendered PNGs + the ORIGINAL audio stream, copied) and comparison.mp4.
usage: python mux.py [--frames ../../render/frames] [--only recreation|comparison]"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'source', 'whopper-original.mp4')
REC = os.path.join(ROOT, 'recreation.mp4')
CMP = os.path.join(ROOT, 'comparison.mp4')
TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
X264 = ['-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.0', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow',
        '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709'] + TAGS

def sh(cmd):
    print(' '.join('"%s"' % c if ' ' in c or ';' in c else c for c in cmd))
    subprocess.run(cmd, check=True, cwd=ROOT)

def recreation(frames):
    sh(['ffmpeg', '-v', 'error', '-y',
        '-framerate', '24000/1001', '-start_number', '0', '-i', os.path.join(frames, 'f%04d.png'),
        '-i', SRC,
        '-map', '0:v:0', '-map', '1:a:0',
        '-vf', 'scale=in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
        ] + X264 + ['-r', '24000/1001', '-video_track_timescale', '24000', '-c:a', 'copy', '-movflags', '+faststart', REC])

def comparison():
    font = 'C\\:/Windows/Fonts/consolab.ttf'
    def text(t, x, y, size, color='white'):
        return "drawtext=fontfile='%s':text='%s':x=%s:y=%s:fontsize=%d:fontcolor=%s" % (font, t, x, y, size, color)
    chain = ','.join([
        'pad=1920:1080:0:270:color=0x0e0e10',
        text('ORIGINAL', '480-text_w/2', '214', 36, '0xffd24a'),
        text('RECREATION', '1440-text_w/2', '214', 36, '0x6fd8ff'),
        text('%{pts\\:hms}', '480-text_w/2', '836', 34),
        text('%{pts\\:hms}', '1440-text_w/2', '836', 34),
        text('frame %{eif\\:n\\:d\\:3}', '480-text_w/2', '884', 30, '0xbbbbbb'),
        text('frame %{eif\\:n\\:d\\:3}', '1440-text_w/2', '884', 30, '0xbbbbbb'),
        'drawbox=x=959:y=270:w=2:h=540:color=0x0e0e10:t=fill',
        'format=yuv420p',
    ])
    graph = ('[0:v]settb=AVTB,setpts=N/(24000/1001)/TB,scale=960:540:flags=lanczos,setsar=1[l];'
             '[1:v]settb=AVTB,setpts=N/(24000/1001)/TB,scale=960:540:flags=lanczos,setsar=1[r];'
             '[l][r]hstack=inputs=2,' + chain + '[v]')
    sh(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-i', REC, '-filter_complex', graph,
        '-map', '[v]', '-map', '0:a:0'] + X264 + ['-r', '24000/1001', '-video_track_timescale', '24000', '-c:a', 'copy', '-movflags', '+faststart', CMP])

if __name__ == '__main__':
    frames = os.path.abspath(sys.argv[sys.argv.index('--frames') + 1]) if '--frames' in sys.argv else os.path.join(ROOT, 'render', 'frames')
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only in (None, 'recreation'):
        recreation(frames)
    if only in (None, 'comparison'):
        comparison()
    print('done')
