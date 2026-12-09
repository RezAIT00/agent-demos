# Pull stills straight out of the finished film (decode only):  python tools/stills.py [film] [outdir]
import subprocess, sys, os, glob
film = sys.argv[1] if len(sys.argv) > 1 else 'kaleidoscope.mp4'
out = sys.argv[2] if len(sys.argv) > 2 else 'stills'
STILLS = [  # (seconds, name)
    (0.0, '01_frame_0_mandala'),
    (1.5, '02_pieces_tumble_mandala_blooms'),
    (5.0, '03_down_the_tube_places_in_the_segments'),
    (11.4, '04_in_the_chamber_coral_reef'),
    (13.4, '05_in_the_chamber_neon_street'),
    (14.5, '06_diving_into_the_tulip_gem'),
    (19.4, '07_tulip_field_mirrored_sky'),
    (23.4, '08_rising_into_the_mirrored_sky'),
    (26.2, '09_coming_up_out_of_the_tube'),
    (29.3, '10_out_into_the_fair'),
    (31.4, '11_kaleidoscope_in_a_childs_hands'),
    (36.0, '12_fair_at_golden_hour'),
    (39.3, '13_back_to_the_eyepiece'),
    (39.983333, '14_final_frame_loops_to_frame_0'),
]
os.makedirs(out, exist_ok=True)
for f in glob.glob(os.path.join(out, '*.png')):
    os.remove(f)
for t, name in STILLS:
    n = int(round(t * 60))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf', f"select=eq(n\,{n}),scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int,format=rgb24",
                    '-frames:v', '1', os.path.join(out, name + '.png')], check=True)
    print(name, 'frame', n)
