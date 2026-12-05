"""film.mp4, the self-contained film.html, and the contact sheets."""
import base64
import os
import subprocess

import cv2
import numpy as np

from .config import DURATION, FPS, FRAMES, NFRAMES, ROOT, SHOTS, STILLS, WORK

MP4 = os.path.join(ROOT, "film.mp4")
HTML = os.path.join(ROOT, "film.html")
WAV = os.path.join(WORK, "audio", "soundtrack.wav")
CRF = 16                      # the master, film.mp4
WEB_CRF = 21                  # the copy embedded in film.html, so the page stays openable
WEB = os.path.join(WORK, "web.mp4")
CHUNK = 4 * 1024 * 1024       # base64 characters per string in the page (a multiple of 4)


def frame_path(i):
    return os.path.join(FRAMES, "f%05d.png" % i)


def _x264(out, crf):
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
           "-framerate", str(FPS), "-start_number", "0", "-i", os.path.join(FRAMES, "f%05d.png"),
           "-i", WAV,
           "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
           "-c:v", "libx264", "-threads", "8", "-profile:v", "high", "-preset", "slow", "-tune", "animation",
           "-crf", str(crf), "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
           "-color_trc", "bt709", "-color_range", "tv", "-r", str(FPS),
           "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
           "-frames:v", str(NFRAMES), "-t", "%.4f" % DURATION,
           "-movflags", "+faststart", "-map_metadata", "-1", out]
    subprocess.run(cmd, check=True)
    print("%s %.1f MB" % (os.path.basename(out), os.path.getsize(out) / 1e6))


def encode():
    missing = [i for i in range(NFRAMES) if not os.path.exists(frame_path(i))]
    if missing:
        raise SystemExit("%d frames not rendered (first: %d)" % (len(missing), missing[0]))
    if not os.path.exists(WAV):
        raise SystemExit("no soundtrack: run  python src/render.py audio")
    _x264(MP4, CRF)
    _x264(WEB, WEB_CRF)
    write_html()


PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Maple Wind</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  main { position: fixed; inset: 0; display: grid; place-items: center; }
  .frame { position: relative; width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; }
  video { display: block; width: 100%; height: 100%; background: #000; object-fit: contain; }
  button { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
           width: 76px; height: 76px; border-radius: 50%; border: 1.5px solid rgba(245, 238, 224, .55);
           background: rgba(10, 8, 12, .28); cursor: pointer; padding: 0; transition: opacity .6s, border-color .3s; }
  button::after { content: ""; position: absolute; left: 31px; top: 25px; border-style: solid;
                  border-width: 13px 0 13px 21px; border-color: transparent transparent transparent rgba(245, 238, 224, .85); }
  button:hover, button:focus-visible { border-color: rgba(245, 238, 224, .95); outline: none; }
  .playing button { opacity: 0; pointer-events: none; }
  .playing { cursor: none; }
</style>
</head>
<body>
<main>
  <div class="frame" id="frame">
    <video id="film" playsinline preload="auto"></video>
    <button id="play" aria-label="Play"></button>
  </div>
</main>
<script>
(function () {
  var parts = [@@FILM@@];
  var film = document.getElementById("film"), frame = document.getElementById("frame"),
      play = document.getElementById("play");
  // decode piece by piece, after the black page has painted
  setTimeout(function () {
    var blocks = parts.map(function (part, n) {
      var bin = atob(part), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      parts[n] = null;
      return bytes;
    });
    film.src = URL.createObjectURL(new Blob(blocks, { type: "video/mp4" }));
  }, 30);
  function toggle() { if (film.paused || film.ended) film.play(); else film.pause(); }
  play.addEventListener("click", toggle);
  film.addEventListener("click", toggle);
  film.addEventListener("play", function () { frame.classList.add("playing"); });
  ["pause", "ended"].forEach(function (e) {
    film.addEventListener(e, function () { frame.classList.remove("playing"); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" && e.target !== play) { e.preventDefault(); toggle(); }
  });
})();
</script>
</body>
</html>
"""


def write_html():
    with open(WEB, "rb") as f:
        data = base64.b64encode(f.read()).decode("ascii")
    parts = ",\n".join('"%s"' % data[i:i + CHUNK] for i in range(0, len(data), CHUNK))
    with open(HTML, "w", encoding="utf-8", newline="\n") as f:
        f.write(PAGE.replace("@@FILM@@", parts))
    print("film.html %.1f MB" % (os.path.getsize(HTML) / 1e6))


SHEET = {
    "s01_sea_of_mist": (0.8, 2.6, 4.4, 5.6, 6.8),
    "s02_hollow": (8.0, 10.2, 11.3, 12.4, 13.5),
    "s03_squirrel": (14.3, 15.3, 16.0, 16.9, 17.8),
    "s04_edge": (18.9, 20.7, 22.0, 23.5, 24.55),
    "s05_fall": (25.35, 26.9, 28.2, 29.55, 31.3),
    "s06_into_wind": (32.6, 34.1, 35.8, 37.3, 38.3),
    "s07_above_mist": (39.25, 40.0, 40.9, 42.2, 43.6),
    "s08_valley": (44.6, 46.0, 48.0, 49.8, 51.6),
    "s09_far_branch": (52.25, 52.55, 54.4, 55.5, 57.0),
}
EXTRA = (58.6, 59.2, 60.0, 60.7, 61.8)          # the title being written
STILL_TIMES = (4.4, 11.3, 16.9, 22.0, 28.2, 35.8, 42.2, 48.0, 57.0, 61.8)


def _read(t):
    i = min(NFRAMES - 1, int(round(t * FPS)))
    img = cv2.imread(frame_path(i))
    if img is None:
        raise SystemExit("frame %d not rendered" % i)
    return img, i


def contact_sheet():
    os.makedirs(STILLS, exist_ok=True)
    tw, th, lab = 480, 270, 190
    rows = [(n, SHEET[n], "%d  %s" % (k + 1, n[4:].replace("_", " "))) for k, (n, _, _) in enumerate(SHOTS)]
    rows.append(("title", EXTRA, "9  title"))
    sheet = np.full((len(rows) * (th + 6) + 6, lab + 5 * (tw + 6) + 6, 3), 18, np.uint8)
    for r, (_, times, label) in enumerate(rows):
        y = 6 + r * (th + 6)
        cv2.putText(sheet, label, (12, y + th // 2), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (215, 215, 215), 1, cv2.LINE_AA)
        for c, t in enumerate(times):
            img, i = _read(t)
            x = lab + c * (tw + 6)
            small = cv2.resize(img, (tw, th), interpolation=cv2.INTER_AREA)
            cv2.putText(small, "%.2fs" % (i / FPS), (7, th - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1,
                        cv2.LINE_AA)
            sheet[y:y + th, x:x + tw] = small
    cv2.imwrite(os.path.join(STILLS, "contact_sheet.jpg"), sheet, [cv2.IMWRITE_JPEG_QUALITY, 93])
    for t in STILL_TIMES:
        img, i = _read(t)
        cv2.imwrite(os.path.join(STILLS, "still_%05.2fs.png" % (i / FPS)), img)
    print("stills written to", STILLS)
