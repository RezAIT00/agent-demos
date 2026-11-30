/* Build an editable, seek-driven HyperFrames composition from the same drawing modules. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'composition'),assets=path.join(out,'assets');
fs.mkdirSync(assets,{recursive:true});
const modules=['ink','valley','swordswoman','guardian','impact','accents','film'];
fs.writeFileSync(path.join(assets,'drawing.js'),modules.map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')).join('\n'));
fs.copyFileSync(path.join(root,'assets','soundtrack.wav'),path.join(assets,'soundtrack.wav'));
fs.copyFileSync(path.join(root,'node_modules','gsap','dist','gsap.min.js'),path.join(assets,'gsap.min.js'));
fs.writeFileSync(path.join(out,'index.html'),[
'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Porcelain Thunder</title>',
'<style>*{box-sizing:border-box}html,body{margin:0;background:#12191d}#stage{position:relative;width:1920px;height:1080px;overflow:hidden}#cels{display:block;width:100%;height:100%}</style></head><body>',
'<main id="stage" data-composition-id="porcelain-thunder" data-width="1920" data-height="1080" data-duration="13.4">',
'<canvas id="cels" class="clip" data-start="0" data-duration="13.4" data-track-index="0" data-track-kind="graphics" data-layout-allow-overflow width="1920" height="1080"></canvas>',
'<audio id="score" class="clip" src="assets/soundtrack.wav" data-start="0" data-duration="13.4" data-track-index="1" data-track-kind="audio" preload="auto"></audio></main>',
'<script src="assets/gsap.min.js"></script><script src="assets/drawing.js"></script><script>',
'const canvas=document.getElementById("cels");',
'function makeCel(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}',
'Film.setup(canvas.getContext("2d",{alpha:false}),makeCel,Path2D);',
'const clock={seconds:0},timeline=gsap.timeline({paused:true});',
'let previous=-1;function paint(t){const frame=Math.min(401,Math.max(0,Math.floor(t*30+.00001)));if(frame!==previous){Film.render(frame/30);previous=frame;}}',
'timeline.to(clock,{seconds:13.4,duration:13.4,ease:"none",onUpdate:()=>paint(clock.seconds)},0);',
'window.addEventListener("hf-seek",e=>paint(e.detail.time));window.__timelines=window.__timelines||{};window.__timelines["porcelain-thunder"]=timeline;paint(0);',
'</script></body></html>'].join('\n'));
console.log('Built composition/index.html');