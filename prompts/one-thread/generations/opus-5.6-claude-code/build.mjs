import fs from 'node:fs'; const d = new URL('.', import.meta.url), r = f => fs.readFileSync(new URL('src/' + f, d), 'utf8'), has = f => fs.existsSync(new URL('src/' + f, d));
const forms = ['form_peacock.js', 'form_tiger.js', 'form_reef.js', 'form_balloons.js', 'form_city.js'].filter(has);
const sew = [ 'lib.js', ...forms].map(r).join('\n'), main = [ 'lib.js', ...forms, 'deform.js', 'deform_fly.js', 'shaders.js', 'engine.js', 'film.js', ...['audio.js', 'ui.js'].filter(has), 'main.js'].map(r).join('\n');
let h = r('shell.html'); const put = (k, v) => { h = h.split(k).join(v); }; put('/*@CSS*/', has('ui.css') ? r('ui.css') : 'html,body{margin:0;background:#c2255c}canvas{display:block}'); put('<!--@UI-->', has('ui.html') ? r('ui.html') : ''); put('/*@SEW*/', sew.replace(/<\/script/g, '<\\/script')); put('/*@MAIN*/', main.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(new URL('one-thread.html', d), h); console.log('one-thread.html', (h.length / 1024).toFixed(0) + ' KB');
