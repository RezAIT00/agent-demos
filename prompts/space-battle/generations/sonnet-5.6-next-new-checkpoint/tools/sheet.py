"""Contact sheet from image files: python tools/sheet.py out.png cols width files..."""
import subprocess
import sys

out, cols, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
h = width * 9 // 16
args = ['ffmpeg', '-y', '-loglevel', 'error']
for f in files:
    args += ['-i', f]
rows = (len(files) + cols - 1) // cols
chains, labels, layout = [], '', []
for i in range(len(files)):
    chains.append(f'[{i}:v]scale={width}:{h}:flags=lanczos,pad={width + 4}:{h + 4}:2:2:color=0x303030[v{i}]')
    labels += f'[v{i}]'
    layout.append(f'{(i % cols) * (width + 4)}_{(i // cols) * (h + 4)}')
fc = ';'.join(chains) + f';{labels}xstack=inputs={len(files)}:layout={"|".join(layout)}:fill=black[o]'
if len(files) == 1:
    fc = chains[0].replace('[v0]', '[o]')
args += ['-filter_complex', fc, '-map', '[o]', '-frames:v', '1', out]
subprocess.run(args, check=True)
print('wrote', out, f'{cols}x{rows}')
