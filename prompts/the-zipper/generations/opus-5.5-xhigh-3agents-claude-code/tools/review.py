"""Review sheets from a film or preview:  python tools/review.py film.mp4 outdir [step seconds] -> sheets of 10 frames (5 x 2, 480 px wide) with nothing written on them, and the same at phone size."""
import sys, subprocess, json, os
src, out = sys.argv[1], sys.argv[2]; step = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; os.makedirs(out, exist_ok=True)
fps = eval(json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'json', src]))['streams'][0]['r_frame_rate']); k = int(round(fps * step))
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-threads', '8', '-i', src, '-vf', f"select='not(mod(n,{k}))',scale=480:-1:flags=lanczos,tile=5x2", '-vsync', '0', '-q:v', '2', os.path.join(out, 'sheet_%d.jpg')])
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-threads', '8', '-i', src, '-vf', f"select='not(mod(n,{int(round(fps))}))',scale=216:-1:flags=lanczos,tile=10x4", '-frames:v', '1', '-q:v', '2', os.path.join(out, 'phone.jpg')])
print(sorted(os.listdir(out)))
