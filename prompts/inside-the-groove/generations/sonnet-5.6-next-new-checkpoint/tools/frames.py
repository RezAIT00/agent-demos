"""Pull frames out of the finished video.
  python tools/frames.py stills               -> stills/*.png (full size, from the MP4)
  python tools/frames.py sheet <outdir>       -> contact sheets, one frame per second
"""
import os, subprocess, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
mp4 = os.path.join(root, 'inside-the-groove.mp4')

STILLS = [
    ('01_frame0_the_passing', 0),
    ('02_ribbon_city_and_needle', 360),
    ('03_the_land_and_the_lamp_sun', 756),
    ('04_edge_of_the_song', 1140),
    ('05_left_wall_close', 1356),
    ('06_right_wall_close', 1572),
    ('07_needle_passing', 1986),
    ('08_contact_patches', 2124),
    ('09_the_ramp', 2640),
    ('10_at_one_times', 3012),
    ('11_turntable_reveal', 3330),
    ('12_final_frame', 3599),
]


def grab(frame, out, vf=''):
    chain = f"select=eq(n\\,{frame})" + (',' + vf if vf else '')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp4, '-vf', chain, '-frames:v', '1', '-fps_mode', 'passthrough', out], check=True)


def stills():
    d = os.path.join(root, 'stills')
    os.makedirs(d, exist_ok=True)
    for name, f in STILLS:
        grab(f, os.path.join(d, name + '.png'), 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24')
        print(name, f)


def sheet(out):
    os.makedirs(out, exist_ok=True)
    # one frame per second, 20 to a sheet
    for k in range(3):
        a = k * 1200
        vf = f"select=between(n\\,{a}\\,{a + 1199})*not(mod(n-{a}-30\\,60)),scale=480:270,tile=4x5:padding=4:color=white"
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp4, '-vf', vf, '-frames:v', '1', '-fps_mode', 'passthrough',
                        os.path.join(out, f'sheet_{k}.png')], check=True)
    print('sheets in', out)


if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        stills()
    else:
        sheet(sys.argv[2])
