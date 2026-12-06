// compose shots with a free camera: node views.js out.jpg '[[t,[px,py,pz],[tx,ty,tz],fov,near,upw],...]' [cols] [w]
const fs = require('fs');
const { open } = require('./lib');
(async () => {
  const [out, spec, cols = 2, w = 960] = process.argv.slice(2);
  const views = JSON.parse(fs.existsSync(spec) ? fs.readFileSync(spec, 'utf8') : spec);
  const s = await open();
  const url = await s.page.evaluate(async ({ views, cols, w }) => {
    const h = Math.round(w * 9 / 16), rows = Math.ceil(views.length / cols);
    const sheet = document.createElement('canvas'); sheet.width = cols * w; sheet.height = rows * h;
    const g = sheet.getContext('2d'); g.imageSmoothingQuality = 'high';
    const cv = document.querySelector('canvas');
    views.forEach((v, i) => {
      window.__mbc.renderView(...v);
      g.drawImage(cv, (i % cols) * w, Math.floor(i / cols) * h, w, h);
      g.fillStyle = '#000a'; g.fillRect((i % cols) * w, Math.floor(i / cols) * h, 30, 20);
      g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText(String(i), (i % cols) * w + 8, Math.floor(i / cols) * h + 15);
    });
    return sheet.toDataURL('image/jpeg', 0.9);
  }, { views, cols: +cols, w: +w });
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('ready', s.readyMs, 'errors', s.errors.length);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
