"""build_html.py - embed film.mp4 (or a lighter web copy of it) into one self-contained black cinema page.

The page shows only a letterboxed 16:9 frame and one quiet play button (browsers block autoplay with sound).
Nothing else is on screen. The video bytes are carried as base64 inside the page and turned into a Blob on click.
"""
import os, sys, base64, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'film.mp4')
WEB = os.path.join(ROOT, 'work', 'film_web.mp4')
OUT = os.path.join(ROOT, 'film.html')

TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Tide Bell</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; }
  #stage { position: relative; width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; background: #000; }
  video { position: absolute; inset: 0; width: 100%; height: 100%; background: #000; object-fit: contain; }
  #play { position: absolute; left: 50%; top: 50%; width: 68px; height: 68px; margin: -34px 0 0 -34px; border-radius: 50%;
          border: 1px solid rgba(255,255,255,.38); background: transparent; cursor: pointer; padding: 0; outline: none;
          transition: opacity .8s ease, border-color .3s ease; }
  #play:hover, #play:focus-visible { border-color: rgba(255,255,255,.75); }
  #play::after { content: ""; position: absolute; left: 27px; top: 21px; border-style: solid; border-width: 13px 0 13px 21px;
                 border-color: transparent transparent transparent rgba(255,255,255,.55); }
  #play.hide { opacity: 0; pointer-events: none; }
  body.playing { cursor: none; }
</style>
</head>
<body>
<div id="stage">
  <video id="v" playsinline preload="auto"></video>
  <button id="play" aria-label="Play"></button>
</div>
<script id="d" type="text/plain">@@DATA@@</script>
<script>
(function () {
  var v = document.getElementById('v'), btn = document.getElementById('play'), url = null;
  function blobFrom(b64) {
    var CH = 1 << 20, parts = [];
    for (var i = 0; i < b64.length; i += CH) {
      var bin = atob(b64.slice(i, i + CH)), u = new Uint8Array(bin.length);
      for (var j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
      parts.push(u);
    }
    return new Blob(parts, { type: 'video/mp4' });
  }
  function ready() {
    if (url) return;
    var el = document.getElementById('d');
    url = URL.createObjectURL(blobFrom(el.textContent.trim()));
    el.textContent = '';
    v.src = url;
  }
  function start() {
    ready();
    btn.classList.add('hide');
    document.body.classList.add('playing');
    v.currentTime = 0;
    var p = v.play();
    if (p && p.catch) p.catch(function () { btn.classList.remove('hide'); document.body.classList.remove('playing'); });
  }
  btn.addEventListener('click', start);
  v.addEventListener('click', function () { if (v.paused) v.play(); else v.pause(); });
  v.addEventListener('ended', function () { document.body.classList.remove('playing'); btn.classList.remove('hide'); });
  document.addEventListener('keydown', function (e) { if (e.code === 'Space') { e.preventDefault(); if (!url || v.ended) start(); else if (v.paused) v.play(); else v.pause(); } });
  if (location.hash === '#selftest') {
    ready();
    v.muted = true;
    v.addEventListener('loadedmetadata', function () { document.title = 'ok ' + v.videoWidth + 'x' + v.videoHeight + ' ' + v.duration.toFixed(2); });
    v.addEventListener('error', function () { document.title = 'error ' + (v.error && v.error.code); });
  }
})();
</script>
</body>
</html>
"""


def main():
    use = SRC
    size = os.path.getsize(SRC) / 1e6
    print(f'film.mp4 {size:.1f} MB')
    if size > 70:
        # a lighter web copy so the single page stays practical (same picture size, same audio, higher CRF)
        cmd = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', SRC, '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
               '-crf', '26', '-preset', 'slow', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', WEB]
        print(' '.join(cmd))
        subprocess.check_call(cmd)
        use = WEB
        print(f'web copy {os.path.getsize(WEB) / 1e6:.1f} MB')
    data = base64.b64encode(open(use, 'rb').read()).decode('ascii')
    html = TEMPLATE.replace('@@DATA@@', data)
    open(OUT, 'w', encoding='utf-8').write(html)
    print(f'wrote {OUT}  {os.path.getsize(OUT) / 1e6:.1f} MB (embedded {os.path.basename(use)})')


if __name__ == '__main__':
    main()
