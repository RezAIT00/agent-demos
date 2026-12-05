# The Maple Wind: source

Every picture and every sound in the film is made by the code in this folder.
There are no image files, fonts, samples or models.

## Requirements

- Windows, macOS or Linux, about 8 GB of free disk (plates and PNG frames in `work/`)
- Python 3.14 (built with 3.14.7)
- `ffmpeg` on the PATH, with libx264 (built with ffmpeg 9.0.1)

## Rebuild from scratch

Run these from the film folder (the one that holds `PROMPT.md`).

PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r src\requirements.txt
.\.venv\Scripts\python.exe src\render.py all
```

bash / zsh (on Windows Git Bash use `.venv/Scripts/python` instead of `.venv/bin/python`):

```bash
python -m venv .venv
.venv/bin/python -m pip install -r src/requirements.txt
.venv/bin/python src/render.py all
```

`all` paints the background plates, renders the 1500 frames, synthesises the
soundtrack, then writes `film.mp4`, `film.html` and `stills/`. It takes about
17 minutes with 4 workers.

`film.mp4` is encoded at CRF 16. `film.html` embeds a second, CRF 21 encode of
the same frames (`work/web.mp4`) so the page stays a size a browser can open;
set `WEB_CRF` in `mw/deliver.py` to change that.

## One stage at a time

```
python src/render.py plates [shot ...]      paint background plates  -> work/plates/
python src/render.py frames --force         render every frame       -> work/frames/
python src/render.py frames --range 0 168   render frames 0..167 only
python src/render.py audio                  score and sound effects  -> work/audio/
python src/render.py encode                 film.mp4 and film.html
python src/render.py sheet                  contact sheet and stills -> stills/
python src/render.py still 12.5 48.0        single finished frames   -> work/test/
```

Without `--force`, `frames` keeps frames that already exist. After changing a
shot's painting, repaint its plate (`plates s04_edge`) and re-render it
(`frames s04_edge --force`).

Never more than 4 render workers are started (`--workers` can only lower it).

## Determinism

All randomness comes from fixed integer seeds or `zlib.crc32` of a name and a
drawing number (`config.seed_of`). Python's `hash()` is not used.

## Layout

```
render.py            command line
mw/config.py         size, frame rate, shot list and the sync points (picture and sound share them)
mw/core.py           arrays, noise, compositing
mw/brush.py          gouache brush engine (dabs, bristled strokes, paper tooth)
mw/cel.py            2x supersampled pycairo cels, pressure-varied ink lines
mw/comp.py           keys, easing, camera moves, rim light
mw/finish.py         the "35mm" finish: halation, shoulder, grain, vignette
mw/bg/               painted backgrounds (sky, ridges, trees, cedar, hollow, valley, village ...)
mw/hero/             the squirrel: head rig, drawn poses, 3D gliding "kite" rig, palettes
mw/leaves.py         maple and ginkgo leaves and the hawk feather
mw/dragonfly.py      the dragonflies
mw/flyers.py, fx.py  flying leaves, wind lines, motes, glints
mw/title.py          washi paper, hand-built brush lettering, the red seal
mw/shots/            one module per shot: paint() for plates, Shot.frame(t) for pictures
mw/audio/            instruments, sound effects, score and mix
mw/deliver.py        encode, HTML page, contact sheet
```
