"""rebuild.py - run every stage of "The Tide Bell" from scratch, in dependency order, and time each one.

    python src/rebuild.py            # everything (plates -> score -> frames -> mp4 -> html -> stills)
    python src/rebuild.py plates     # only the painted plates
    python src/rebuild.py audio
    python src/rebuild.py render
    python src/rebuild.py package    # encode + html + stills (needs frames and score.wav)
"""
import os, sys, time, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PY = sys.executable

PLATES = [
    ['build_ext.py'],              # night sea, moon, stars, belfry, loops
    ['interior.py'],               # flooded stairwell (needs ext plates for the window view)
    ['bellroom.py'],               # bell chamber (needs ext plates)
    ['under.py'],                  # drowned town seen from beneath
    ['s7.py', 'build'],            # sunrise sea, rail
    ['s8.py', 'build'],            # aerial drowned town
    ['s9.py', 'build'],            # ledge, sea, glitter
    ['brushtext.py'],              # washi paper + brushed title strokes + hanko
    ['prebuild.py'],               # on-demand plates (shot 3 backdrop, shot 5 water close-up, shot 6 burst tower)
]
AUDIO = [['audio.py']]
RENDER = [['film.py', 'render', '--workers', '4']]
PACKAGE = [['film.py', 'encode'], ['build_html.py'], ['make_contact.py'], ['modelsheet.py', '../stills/otter_model_sheet.png']]


def run(steps, label):
    for st in steps:
        t0 = time.time()
        print(f'[{label}] python {" ".join(st)}', flush=True)
        subprocess.check_call([PY] + st, cwd=HERE)
        print(f'[{label}] {st[0]} took {time.time() - t0:.1f}s', flush=True)


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    T0 = time.time()
    if what in ('all', 'plates'):
        run(PLATES, 'plates')
    if what in ('all', 'audio'):
        run(AUDIO, 'audio')
    if what in ('all', 'render'):
        run(RENDER, 'render')
    if what in ('all', 'package'):
        run(PACKAGE, 'package')
    print(f'total {time.time() - T0:.1f}s')
