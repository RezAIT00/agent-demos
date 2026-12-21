// All interface styling. System fonts only. OWNER: agent C.
export const CSS = `
#ui{position:fixed;inset:0;z-index:10;pointer-events:none;color:#f3f0e9;font-family:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;font-size:clamp(12px,1.482vh,26px);line-height:1.45;-webkit-font-smoothing:antialiased;user-select:none;letter-spacing:.005em}
#ui *{box-sizing:border-box}
#ui .safe{position:absolute;top:0;bottom:0;left:50%;width:min(100vw,177.78vh);transform:translateX(-50%)}
#ui .hide{display:none!important}
#ui .fade{transition:opacity .5s ease}
#ui button,#ui input,#ui select{font:inherit;color:inherit;letter-spacing:inherit}
#ui .sh{text-shadow:0 0 .5em rgba(0,0,0,.55),0 .06em .16em rgba(0,0,0,.7)}
/* hud */
#hud{position:absolute;inset:0}
#cross{position:absolute;left:50%;top:50%;width:1.9em;height:1.9em;margin:-.95em 0 0 -.95em}
#cross svg{width:100%;height:100%;overflow:visible}
#prompt{position:absolute;left:50%;top:calc(50% + 2.6em);transform:translateX(-50%);font-size:.88em;opacity:.92;white-space:nowrap;transition:opacity .16s}
#prompt kbd,#ui kbd{font:inherit;font-size:.86em;padding:.05em .5em;border:1px solid rgba(243,240,233,.5);border-radius:.25em;margin-right:.45em}
#dock{position:absolute;left:50%;bottom:1.9em;transform:translateX(-50%);display:flex;align-items:flex-end;gap:1.7em}
.hbar{display:flex;gap:.35em}
.hs{position:relative;width:3.55em;height:3.9em;display:flex;align-items:center;justify-content:center;transition:transform .16s ease}
.hs::before{content:"";position:absolute;left:.1em;right:.1em;top:.1em;bottom:.5em;border-radius:.5em;background:radial-gradient(closest-side,rgba(10,11,12,.36),rgba(10,11,12,.12));}
.hs::after{content:"";position:absolute;left:28%;right:28%;bottom:0;height:1px;background:rgba(243,240,233,.38);transition:all .16s}
.hs.on{transform:translateY(-.4em)}
.hs.on::after{left:4%;right:4%;height:2px;background:#f3f0e9;box-shadow:0 0 .5em rgba(0,0,0,.6)}
.hs img{position:relative;width:2.85em;height:2.85em;margin-top:-.45em;filter:drop-shadow(0 .14em .18em rgba(0,0,0,.45))}
.cnt{position:absolute;right:.18em;bottom:.5em;font-size:.82em;font-weight:600;font-variant-numeric:tabular-nums;text-shadow:0 0 .3em #000,0 0 .12em #000}
.key{position:absolute;left:.35em;top:.12em;font-size:.62em;opacity:.55;text-shadow:0 0 .3em #000}
.dur{position:absolute;left:18%;right:18%;bottom:.62em;height:2px;background:rgba(0,0,0,.45)}.dur i{display:block;height:100%;background:#d9cfae}
#vit{width:11.5em;padding-bottom:.35em;font-size:.86em}
.vl{display:grid;grid-template-columns:1fr auto;gap:0 .6em;align-items:end;margin-top:.45em;transition:opacity .4s}
.vl span{opacity:.72;font-size:.86em}.vl b{font-weight:500;font-variant-numeric:tabular-nums}
.vl div{grid-column:1/3;height:2px;background:rgba(243,240,233,.24);box-shadow:0 0 .4em rgba(0,0,0,.35)}.vl i{display:block;height:100%;background:#f3f0e9;transition:width .2s}
.vl.low i{background:#e2694a}.vl.low b{color:#f0a089}
#iname{position:absolute;left:50%;bottom:7.1em;transform:translateX(-50%);font-size:1em;opacity:0;transition:opacity .35s;white-space:nowrap}
#toast{position:absolute;right:2.2em;bottom:8.5em;display:flex;flex-direction:column;gap:.35em;align-items:flex-end;font-size:.92em}
#toast div{display:flex;align-items:center;gap:.55em;animation:tin .25s ease both}#toast img{width:1.9em;height:1.9em}
@keyframes tin{from{opacity:0;transform:translateX(.6em)}}
#hint{position:absolute;left:50%;top:14%;transform:translateX(-50%);text-align:center;font-family:"Sitka Text",Georgia,serif;font-size:1.12em;max-width:34em;transition:opacity .8s;opacity:0;padding:2em 5em;margin-top:-1.3em;text-shadow:0 .05em .12em rgba(0,0,0,.65),0 0 .5em rgba(0,0,0,.5),0 0 1.4em rgba(0,0,0,.4);background:radial-gradient(closest-side,rgba(8,9,10,.24),rgba(8,9,10,.17) 35%,rgba(8,9,10,.07) 68%,transparent)}
#hurt,#fadeb,#deep{position:absolute;inset:0;opacity:0}
#hurt{background:radial-gradient(ellipse at center,transparent 45%,rgba(70,6,2,.75) 120%)}
#fadeb{background:#000;transition:opacity .9s}
/* f3 */
#f3{position:absolute;left:1.6em;top:1.4em;font-size:.86em;font-variant-numeric:tabular-nums;background:rgba(12,13,14,.55);padding:.9em 1.1em;border-radius:.4em;min-width:23em;line-height:1.5}
#f3 canvas{display:block;width:100%;height:3.6em;margin:.5em 0}#f3 table{border-spacing:0;width:100%}#f3 td:last-child{text-align:right}#f3 td{padding:0}
/* screens */
.scr{position:absolute;inset:0;pointer-events:auto;opacity:0;visibility:hidden;transition:opacity .28s ease,visibility 0s .28s}
.scr.on{opacity:1;visibility:visible;transition:opacity .28s ease}
.dim{background:rgba(9,10,11,.52)}
.wm{font-family:"Sitka Display","Sitka Heading","Palatino Linotype",Georgia,serif;font-weight:400;font-size:6.6em;line-height:1;letter-spacing:.005em}
.menu{display:flex;flex-direction:column;align-items:flex-start;gap:.15em}
.mb{pointer-events:auto;background:none;border:0;padding:.38em 0;font-size:1.28em;cursor:pointer;text-align:left;opacity:.86;position:relative;transition:opacity .15s,transform .15s}
.mb:hover,.mb:focus-visible{opacity:1;transform:translateX(.35em);outline:none}
.mb:focus-visible{text-decoration:underline;text-underline-offset:.3em;text-decoration-thickness:1px}
.mb[disabled]{opacity:.35;pointer-events:none}
.mb small{font-size:.68em;opacity:.7;margin-left:.9em}
#title .safe>.col{position:absolute;left:6.5em;bottom:6.2em}
#title .wm{margin:0 0 .28em -.03em}
#title::before{content:"";position:absolute;inset:0;background:linear-gradient(75deg,rgba(6,8,9,.62) 0%,rgba(6,8,9,.28) 32%,transparent 56%)}
#title .foot{position:absolute;right:3.2em;bottom:2.4em;font-size:.86em;opacity:.7}
.panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(17,18,19,.9);border-radius:.7em;box-shadow:0 2em 6em rgba(0,0,0,.45);padding:2.2em 2.5em;max-height:90vh;display:flex;flex-direction:column}
.panel h2{font-family:"Sitka Display","Sitka Heading",Georgia,serif;font-weight:400;font-size:2.1em;line-height:1.1;margin:0 0 .75em}
.panel h3{font-weight:600;font-size:1em;margin:1.5em 0 .5em}
.row{display:grid;grid-template-columns:11.5em 1fr 4em;align-items:center;gap:1em;min-height:2.35em}
.row label{opacity:.88}.row output{text-align:right;font-variant-numeric:tabular-nums;opacity:.85}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:1.6em;background:none;cursor:pointer;margin:0}
input[type=range]::-webkit-slider-runnable-track{height:2px;background:rgba(243,240,233,.32)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:.95em;height:.95em;border-radius:50%;background:#f3f0e9;margin-top:calc(-.475em + 1px)}
input[type=range]:focus-visible{outline:1px solid rgba(243,240,233,.7);outline-offset:.2em;border-radius:.3em}
input[type=text],input[type=search]{background:rgba(243,240,233,.07);border:1px solid rgba(243,240,233,.22);border-radius:.4em;padding:.5em .75em;width:100%;user-select:text}
input[type=text]:focus,input[type=search]:focus{outline:none;border-color:rgba(243,240,233,.7)}
.seg{display:inline-flex;gap:1.3em;flex-wrap:wrap}.seg button{background:none;border:0;border-bottom:1px solid transparent;padding:.25em 0;cursor:pointer;opacity:.6}.seg button.on{opacity:1;border-color:#f3f0e9}.seg button:hover{opacity:1}
.btn{pointer-events:auto;background:#ece7dc;color:#17181a!important;border:0;border-radius:.45em;padding:.6em 1.4em;cursor:pointer;font-weight:600;white-space:nowrap}.btn:hover{background:#fff}.btn.q{background:rgba(243,240,233,.1);color:#f3f0e9!important;font-weight:500}.btn.q:hover{background:rgba(243,240,233,.2)}.btn[disabled]{opacity:.35;pointer-events:none}
.btn:focus-visible{outline:1px solid #fff;outline-offset:.2em}
.acts{display:flex;gap:.8em;margin-top:1.8em;align-items:center}
.scroll{overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(243,240,233,.3) transparent}
.wl{display:flex;flex-direction:column;gap:.5em;width:44em;max-height:56vh}
.wi{display:grid;grid-template-columns:9.6em 1fr auto auto;gap:1.3em;align-items:center;padding:.5em;border-radius:.5em;cursor:pointer}.wi:hover{background:rgba(243,240,233,.07)}
.wi .th{width:9.6em;height:5.4em;border-radius:.3em;background:#2a2e2d center/cover}.wi b{font-weight:600;font-size:1.08em}.wi small{display:block;opacity:.65}
/* pack */
#pack .panel,#boxs .panel{flex-direction:row;gap:2.8em;padding:2em 2.3em}
.grid{display:grid;grid-template-columns:repeat(10,3.7em);gap:.32em}
.sl{position:relative;width:3.7em;height:3.7em;border-radius:.42em;background:rgba(243,240,233,.055);cursor:pointer}
.sl:hover{background:rgba(243,240,233,.16)}.sl img{position:absolute;inset:.3em;width:3.1em;height:3.1em;pointer-events:none}.sl .cnt{bottom:.08em;right:.28em}.sl .dur{bottom:.3em}
.sl.sel{box-shadow:inset 0 -2px 0 #f3f0e9}
#cursor{position:fixed;width:3.4em;height:3.4em;margin:-1.7em 0 0 -1.7em;pointer-events:none;z-index:40}#cursor img{width:100%;height:100%;filter:drop-shadow(0 .3em .4em rgba(0,0,0,.5))}
#tip{position:fixed;pointer-events:none;z-index:41;background:rgba(10,11,12,.94);padding:.4em .75em;border-radius:.35em;font-size:.92em;transform:translate(1em,-2.6em);white-space:nowrap}#tip small{display:block;opacity:.7}
.make{width:25em;display:flex;flex-direction:column;min-height:0}
.rl{margin-top:.7em;height:23.5em;display:flex;flex-direction:column;gap:.1em}
.rc{display:grid;grid-template-columns:2.7em 1fr auto;gap:.2em .8em;align-items:center;padding:.32em .5em;border-radius:.4em;cursor:pointer;opacity:.62}.rc.ok{opacity:1}.rc:hover{background:rgba(243,240,233,.09)}
.rc img{width:2.7em;height:2.7em}.rc small{display:block;opacity:.75;font-size:.84em}.rc small .no{color:#f0a089}.rc .n{font-variant-numeric:tabular-nums;opacity:.8}
.note{opacity:.68;font-size:.9em}
.oven{display:flex;align-items:center;gap:1.4em;margin:.3em 0 1.6em}.oven .bar{flex:1;height:2px;background:rgba(243,240,233,.22)}.oven .bar i{display:block;height:100%;background:#eab676}
#death .safe{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}#death{background:rgba(14,5,3,.62)}#death .wm{font-size:4.4em;margin-bottom:.3em}
#photo .panel{left:auto;right:2em;top:50%;transform:translateY(-50%);width:23em;padding:1.5em 1.7em;background:rgba(14,15,16,.8)}#photo .row{grid-template-columns:7em 1fr 3.6em;min-height:2em;gap:.7em}#photo h2{font-size:1.6em;margin-bottom:.5em}
#photo.noui .panel{display:none}#acc{position:absolute;left:0;bottom:0;height:2px;background:rgba(243,240,233,.8);width:0}
#thirds{position:absolute;inset:0;pointer-events:none}
#boot{background:#0c0e0f;display:flex;align-items:center;justify-content:center}
#err{background:#101213}#err .panel{max-width:40em}
`;
