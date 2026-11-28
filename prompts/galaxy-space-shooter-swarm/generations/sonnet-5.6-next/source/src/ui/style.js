// WP-H UI stylesheet (injected once). Everything is in "virtual px": #asc-ui is scaled so the layout is ~1600x900 at 16:9.
export const CSS = /* css */ `
#asc-ui{--c1:#63e6ff;--c1h:#c4f8ff;--c1d:#1d8fb5;--c2:#ffb64a;--c3:#ff4d62;--c4:#79ffb5;--c5:#b69cff;--txt:#d9f1ff;--dim:rgba(170,214,240,.66);
  --f:Bahnschrift,"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif;
  position:fixed;left:0;top:0;transform-origin:0 0;font-family:var(--f);color:var(--txt);font-size:13px;line-height:1.2;letter-spacing:.02em;
  user-select:none;-webkit-user-select:none;overflow:hidden;pointer-events:none;z-index:10;text-shadow:0 0 5px rgba(0,8,16,.85),0 1px 2px rgba(0,0,0,.7)}
#asc-ui *{box-sizing:border-box}
#asc-ui .ic{width:1.3em;height:1.3em;flex:none}
#asc-ui .hidden{display:none!important}
#asc-hudc{position:absolute;left:0;top:0;width:100%;height:100%}
#asc-hud{position:absolute;inset:0}
#asc-ui .pn{position:absolute}

/* ---------- glass panels ---------- */
#asc-ui .glass{background:linear-gradient(180deg,rgba(9,30,50,.68),rgba(3,12,22,.5)),repeating-linear-gradient(0deg,rgba(130,225,255,.035) 0 1px,transparent 1px 3px);
  border:1px solid rgba(110,225,255,.2);box-shadow:0 0 0 1px rgba(0,0,0,.4),inset 0 0 36px rgba(40,160,220,.10),0 10px 34px rgba(0,0,0,.4)}
#asc-ui .glass::before{content:"";position:absolute;inset:-1px;pointer-events:none;
  background:
   linear-gradient(var(--c1),var(--c1)) 0 0/18px 2px no-repeat,linear-gradient(var(--c1),var(--c1)) 0 0/2px 18px no-repeat,
   linear-gradient(var(--c1),var(--c1)) 100% 0/18px 2px no-repeat,linear-gradient(var(--c1),var(--c1)) 100% 0/2px 18px no-repeat,
   linear-gradient(var(--c1),var(--c1)) 0 100%/18px 2px no-repeat,linear-gradient(var(--c1),var(--c1)) 0 100%/2px 18px no-repeat,
   linear-gradient(var(--c1),var(--c1)) 100% 100%/18px 2px no-repeat,linear-gradient(var(--c1),var(--c1)) 100% 100%/2px 18px no-repeat;
  filter:drop-shadow(0 0 4px rgba(99,230,255,.8))}
#asc-ui .glass::after{content:"";position:absolute;left:18px;right:18px;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(190,245,255,.55),transparent)}
#asc-ui .tag{display:flex;align-items:center;gap:9px;font-size:10.5px;letter-spacing:.34em;color:var(--c1);text-transform:uppercase;margin-bottom:9px}
#asc-ui .tag i{width:6px;height:6px;background:var(--c1);transform:rotate(45deg);box-shadow:0 0 9px var(--c1);flex:none}
#asc-ui .tag::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(99,230,255,.55),transparent)}
#asc-ui .tag em{font-style:normal;color:#fff;letter-spacing:.2em;order:2}
#asc-ui .kv{display:flex;justify-content:space-between;align-items:baseline;font-size:10.5px;letter-spacing:.24em;color:var(--dim);margin:5px 0}
#asc-ui .kv b{font-weight:600;font-size:14px;letter-spacing:.05em;color:#effaff;font-variant-numeric:tabular-nums;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#asc-ui .hr{height:1px;margin:9px 0 7px;background:linear-gradient(90deg,rgba(99,230,255,.45),rgba(99,230,255,.05))}

/* ---------- HUD panels ---------- */
.p-sys{left:30px;top:28px;width:310px;padding:12px 16px 10px}
.sys-name{font-size:25px;font-weight:600;letter-spacing:.16em;color:#fff;text-shadow:0 0 16px rgba(99,230,255,.6),0 0 3px rgba(0,0,0,.9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sys-meta{display:flex;align-items:center;gap:10px;margin-top:5px;font-size:10.5px;letter-spacing:.24em;color:var(--dim)}
.sys-meta .star{color:var(--c2);font-weight:600}
.pips{display:inline-flex;gap:3px}
.pips i{display:block;width:13px;height:5px;background:rgba(120,200,255,.16);transform:skewX(-32deg)}
.pips i.on{background:var(--c1);box-shadow:0 0 6px var(--c1)}
.pips.d3 i.on,.pips.d4 i.on{background:var(--c2);box-shadow:0 0 6px var(--c2)}
.pips.d5 i.on{background:var(--c3);box-shadow:0 0 7px var(--c3)}

.p-wallet{right:30px;top:28px;width:316px;padding:11px 16px 10px}
.cr{display:flex;align-items:center;gap:11px;font-size:30px;font-weight:300;color:#fff;letter-spacing:.04em;font-variant-numeric:tabular-nums}
.cr .ic{width:24px;height:24px;color:var(--c2);filter:drop-shadow(0 0 6px rgba(255,182,74,.8))}
.cr small{margin-left:auto;font-size:10.5px;letter-spacing:.34em;color:var(--c2);font-weight:600}
.res{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:9px;padding-top:9px;border-top:1px solid rgba(110,225,255,.16)}
.res .r{display:flex;flex-direction:column;gap:3px}
.res .r .ic{width:17px;height:17px}
.res .r b{font-size:16px;font-weight:600;letter-spacing:.04em;color:#fff;font-variant-numeric:tabular-nums}
.res .r small{font-size:9px;letter-spacing:.28em;color:var(--dim)}
.res .ore .ic{color:#ffcf8a}.res .crystal .ic{color:#c6a8ff}.res .salvage .ic{color:#a9cfe3}.res .data .ic{color:var(--c4)}

.p-status{left:30px;bottom:28px;width:344px;padding:12px 16px 12px}
.bar{display:grid;grid-template-columns:62px 1fr 46px;align-items:center;gap:11px;margin:8px 0}
.bar label{font-size:10.5px;letter-spacing:.24em;color:var(--dim)}
.bar b{font-size:16px;font-weight:600;text-align:right;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.trk{position:relative;height:11px;background:rgba(120,200,255,.09);border:1px solid rgba(120,220,255,.17);overflow:hidden}
.trk .fill{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#1a86ad,var(--c1))}
.trk::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 7px,rgba(3,12,22,.9) 7px 9px)}
.bar.shield .fill{background:linear-gradient(90deg,#1e7fc4,#63e6ff 70%,#c4f8ff);box-shadow:0 0 12px rgba(99,230,255,.7)}
.bar.hull .fill{background:linear-gradient(90deg,#b9751a,#ffb64a 70%,#ffe2a8);box-shadow:0 0 12px rgba(255,182,74,.6)}
.bar.hull.low .fill{background:linear-gradient(90deg,#a01630,#ff4d62 70%,#ffb0ba);box-shadow:0 0 12px rgba(255,77,98,.8)}
.bar.energy .fill{background:linear-gradient(90deg,#3a8f66,#79ffb5 70%,#d6ffe9);box-shadow:0 0 12px rgba(121,255,181,.55)}
.bar.warp .fill{background:linear-gradient(90deg,#5b3fb5,#b69cff 70%,#e6dcff);box-shadow:0 0 12px rgba(182,156,255,.6)}
.chips{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
.chips span{font-size:10px;letter-spacing:.22em;padding:4px 9px;border:1px solid rgba(110,225,255,.22);background:rgba(20,70,100,.28);color:var(--dim)}
.chips span.on{color:#eaffff;border-color:rgba(99,230,255,.65);background:rgba(30,120,170,.4);box-shadow:0 0 10px rgba(99,230,255,.25)}
.chips span.amber{color:#ffe3b0;border-color:rgba(255,182,74,.7);background:rgba(150,90,10,.35)}
.chips span.red{color:#ffc4cb;border-color:rgba(255,77,98,.8);background:rgba(150,20,40,.45)}

.p-flight{right:30px;bottom:28px;width:344px;padding:12px 16px 12px}
.spd{display:flex;align-items:baseline;gap:10px;margin:2px 0 4px}
.spd b{font-size:60px;font-weight:300;letter-spacing:.01em;color:#fff;line-height:1;text-shadow:0 0 22px rgba(99,230,255,.65),0 0 4px rgba(0,0,0,.8);font-variant-numeric:tabular-nums}
.spd small{font-size:12px;letter-spacing:.3em;color:var(--c1);font-weight:600}
.thr{display:grid;grid-template-columns:36px 1fr 44px;gap:10px;align-items:center;margin:8px 0 10px}
.thr label{font-size:10.5px;letter-spacing:.24em;color:var(--dim)}
.thr b{font-size:14px;font-weight:600;text-align:right;color:#fff;font-variant-numeric:tabular-nums}
.thr .fill{background:linear-gradient(90deg,#1a86ad,var(--c1) 75%,#c4f8ff);box-shadow:0 0 10px rgba(99,230,255,.6)}
.thr.boost .fill{background:linear-gradient(90deg,#c46a14,var(--c2) 70%,#fff0c8);box-shadow:0 0 14px rgba(255,182,74,.8)}

.warn{position:absolute;left:50%;top:126px;transform:translateX(-50%);display:flex;align-items:center;gap:18px;padding:7px 30px;font-size:18px;font-weight:600;letter-spacing:.38em;white-space:nowrap;
  border-top:1px solid currentColor;border-bottom:1px solid currentColor;background:linear-gradient(90deg,transparent,rgba(30,6,10,.62) 20%,rgba(30,6,10,.62) 80%,transparent)}
.warn .chev{font-size:13px;letter-spacing:-.3em;opacity:.85}
.warn.w-red{color:#ff6b7d;text-shadow:0 0 14px rgba(255,77,98,.8),0 0 3px #000}
.warn.w-amber{color:#ffc562;text-shadow:0 0 14px rgba(255,182,74,.75),0 0 3px #000;background:linear-gradient(90deg,transparent,rgba(40,24,4,.62) 20%,rgba(40,24,4,.62) 80%,transparent)}
.warn.w-cyan{color:var(--c1);text-shadow:0 0 14px rgba(99,230,255,.75),0 0 3px #000;background:linear-gradient(90deg,transparent,rgba(4,24,36,.62) 20%,rgba(4,24,36,.62) 80%,transparent)}
.warn.off{opacity:.25}
.p-sys,.p-wallet,.p-status,.p-flight,.p-mis{padding-bottom:20px!important}
.micro{position:absolute;right:12px;bottom:5px;font-size:8px;letter-spacing:.3em;color:rgba(130,215,245,.42);text-shadow:none}
.modechip{position:absolute;left:50%;top:98px;transform:translateX(-50%);font-size:10.5px;letter-spacing:.5em;color:var(--c1);padding-left:.5em;white-space:nowrap}
.msl{display:inline-flex;gap:3px;align-items:center;vertical-align:middle}
.msl i{display:block;width:7px;height:13px;border:1px solid rgba(255,182,74,.55);transform:skewX(-14deg)}
.msl i.on{background:var(--c2);box-shadow:0 0 7px var(--c2);border-color:transparent}
.p-mis{right:30px;top:206px;width:316px;padding:11px 16px 18px}
.mr{margin:9px 0 2px}
.mr .mt{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;letter-spacing:.1em;color:#e8f6ff;text-transform:uppercase}
.mr .mt b{font-variant-numeric:tabular-nums;color:var(--c1);font-weight:600;white-space:nowrap}
.mr .trk{height:5px;margin-top:5px}.mr .trk::after{display:none}
.mr.done .mt,.mr.done .mt b{color:var(--c4)}.mr.done .trk .fill{background:var(--c4);box-shadow:0 0 8px rgba(121,255,181,.6)}
/* control hints live in the right column (never over the centre of the screen) */
.p-help{right:30px;top:372px;width:372px;padding:12px 16px 8px}
.p-help .hkg{display:grid;grid-template-columns:1fr 1fr;column-gap:18px}
.p-help .hk{display:flex;align-items:center;gap:8px;margin:6px 0;font-size:9.5px;letter-spacing:.12em;color:var(--dim);white-space:nowrap}
.p-help .hk b{min-width:62px;display:flex;gap:3px;font-weight:400}
.p-help .tag em{letter-spacing:.2em}
/* ---------- minimal HUD: reticle + speed/alt + bars only ---------- */
.min{display:none}
#asc-hud.minimal .p-sys,#asc-hud.minimal .p-wallet,#asc-hud.minimal .p-status,#asc-hud.minimal .p-flight,#asc-hud.minimal .p-mis{display:none}
#asc-hud.minimal .min{display:block}
.min-bars{left:34px;bottom:34px;width:250px;padding:10px 18px 4px 0;background:radial-gradient(150% 170% at 0 100%,rgba(2,8,16,.62),rgba(2,8,16,0) 72%)}
.mb{display:grid;grid-template-columns:30px 1fr 40px;align-items:center;gap:9px;margin:7px 0}
.mb label{font-size:9.5px;letter-spacing:.2em;color:rgba(200,236,252,.85);font-weight:600}
.mb b{font-size:13px;font-weight:600;text-align:right;color:#fff;font-variant-numeric:tabular-nums}
.mb .trk{height:7px}
.mb .trk::after{background:repeating-linear-gradient(90deg,transparent 0 5px,rgba(3,12,22,.9) 5px 6px)}
.mb.shield .fill{background:linear-gradient(90deg,#1e7fc4,#63e6ff 70%,#c4f8ff);box-shadow:0 0 10px rgba(99,230,255,.7)}
.mb.hull .fill{background:linear-gradient(90deg,#b9751a,#ffb64a 70%,#ffe2a8);box-shadow:0 0 10px rgba(255,182,74,.6)}
.mb.hull.low .fill{background:linear-gradient(90deg,#a01630,#ff4d62 70%,#ffb0ba);box-shadow:0 0 10px rgba(255,77,98,.8)}
.mb.energy .fill{background:linear-gradient(90deg,#3a8f66,#79ffb5 70%,#d6ffe9);box-shadow:0 0 10px rgba(121,255,181,.55)}
.min-flight{right:34px;bottom:34px;text-align:right;padding:10px 0 6px 26px;background:radial-gradient(150% 170% at 100% 100%,rgba(2,8,16,.62),rgba(2,8,16,0) 72%)}
.min-flight .ms{display:flex;justify-content:flex-end;align-items:baseline;gap:8px}
.min-flight .ms b{font-size:46px;font-weight:300;color:#fff;line-height:1;text-shadow:0 0 18px rgba(99,230,255,.6),0 0 3px rgba(0,0,0,.85);font-variant-numeric:tabular-nums}
.min-flight .ms small{font-size:11px;letter-spacing:.28em;color:var(--c1);font-weight:600}
.min-flight .ma{margin-top:6px;font-size:10px;letter-spacing:.24em;color:rgba(200,236,252,.8);display:flex;justify-content:flex-end;align-items:baseline;gap:10px}
.min-flight .ma b{font-size:15px;color:#fff;letter-spacing:.05em;font-weight:600;font-variant-numeric:tabular-nums}
.p-help kbd{display:inline-block;min-width:22px;padding:2px 6px;text-align:center;border:1px solid rgba(110,225,255,.5);color:#eaffff;font-family:var(--f);font-size:10px;background:rgba(10,40,60,.6);letter-spacing:.06em}
.toasts{position:absolute;left:30px;top:300px;width:330px;display:flex;flex-direction:column;gap:7px}
.toast{padding:8px 14px 8px 14px;border-left:3px solid var(--c1);background:linear-gradient(90deg,rgba(8,32,54,.78),rgba(8,32,54,.05));font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#eaf8ff}
.toast.t-good{border-color:var(--c4)}.toast.t-warn{border-color:var(--c2)}.toast.t-bad{border-color:var(--c3)}
.toast small{display:block;font-size:10px;letter-spacing:.28em;color:var(--dim);margin-top:2px}

/* ---------- menus ---------- */
.menu{position:absolute;inset:0;display:none;pointer-events:auto;overflow:hidden}
.menu.open{display:block}
.vig{position:absolute;inset:0;background:radial-gradient(130% 100% at 50% 52%,rgba(2,8,16,.1) 0%,rgba(2,7,14,.55) 55%,rgba(1,4,9,.9) 100%)}
.vig.heavy{background:radial-gradient(120% 100% at 50% 50%,rgba(3,12,22,.55) 0%,rgba(2,7,14,.86) 70%,rgba(1,4,9,.96) 100%)}
.vig.bar::before,.vig.bar::after{content:"";position:absolute;left:0;right:0;height:110px;background:linear-gradient(180deg,rgba(0,0,0,.75),transparent)}
.vig.bar::after{bottom:0;top:auto;transform:scaleY(-1)}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.wordmark{font-size:104px;font-weight:200;letter-spacing:.6em;margin-right:-.6em;color:#fff;line-height:1;
  text-shadow:0 0 36px rgba(99,230,255,.65),0 0 110px rgba(60,160,255,.4),0 2px 4px rgba(0,0,0,.6)}
.wm-rule{display:flex;align-items:center;gap:16px;margin-top:22px;width:760px}
.wm-rule i{flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(99,230,255,.8))}
.wm-rule i:last-child{background:linear-gradient(270deg,transparent,rgba(99,230,255,.8))}
.wm-rule b{width:9px;height:9px;transform:rotate(45deg);border:1px solid var(--c1);box-shadow:0 0 12px var(--c1)}
.tagline{font-size:12.5px;letter-spacing:.78em;margin-right:-.78em;color:var(--c1);margin-top:18px}
.mlist{margin-top:62px;display:flex;flex-direction:column;gap:11px;width:380px}
.btn{position:relative;display:block;padding:15px 28px;text-align:left;text-transform:uppercase;letter-spacing:.34em;font-size:14px;font-weight:600;color:#bfe6fb;cursor:pointer;
  background:rgba(99,230,255,.4);clip-path:polygon(0 0,calc(100% - 13px) 0,100% 13px,100% 100%,13px 100%,0 calc(100% - 13px));text-shadow:0 0 6px rgba(0,0,0,.8)}
.btn::before{content:"";position:absolute;inset:1px;background:linear-gradient(90deg,rgba(6,22,38,.94),rgba(8,30,50,.84));clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,12px 100%,0 calc(100% - 12px))}
.btn span{position:relative;display:flex;align-items:center;gap:14px}
.btn span::before{content:"";width:7px;height:7px;border:1px solid currentColor;transform:rotate(45deg);opacity:.55;flex:none}
.btn small{margin-left:auto;font-size:10px;letter-spacing:.22em;color:var(--dim);font-weight:400}
.btn:hover,.btn.hot{color:#fff;background:linear-gradient(90deg,#9cf3ff,#4fd6ff)}
.btn:hover::before,.btn.hot::before{background:linear-gradient(90deg,rgba(18,86,128,.96),rgba(10,46,76,.88))}
.btn:hover span::before,.btn.hot span::before{background:var(--c1);opacity:1;box-shadow:0 0 10px var(--c1)}
.btn.dis{opacity:.4;pointer-events:none}
.btn.sm{padding:10px 20px;font-size:12px;letter-spacing:.28em}
.btn.gold{background:linear-gradient(90deg,#ffcf7a,#ff9f2e);color:#ffe9bd}.btn.gold::before{background:linear-gradient(90deg,rgba(78,46,6,.96),rgba(104,62,8,.9))}
.btn.gold:hover,.btn.gold.hot{background:linear-gradient(90deg,#fff0c9,#ffc25a);color:#fff}.btn.gold:hover::before,.btn.gold.hot::before{background:linear-gradient(90deg,rgba(128,76,8,.97),rgba(166,98,12,.9))}
.btn.gold span::before{border-color:#ffd28a}.btn.gold:hover span::before,.btn.gold.hot span::before{background:#ffd28a;box-shadow:0 0 10px #ffb64a}
.foot{position:absolute;left:0;right:0;bottom:26px;display:flex;justify-content:space-between;padding:0 34px;font-size:10.5px;letter-spacing:.3em;color:var(--dim)}
.panel{position:absolute;padding:26px 30px}
.h1{font-size:32px;font-weight:300;letter-spacing:.42em;color:#fff;text-shadow:0 0 22px rgba(99,230,255,.55)}
.h1 small{display:block;font-size:11px;letter-spacing:.5em;color:var(--c1);margin-bottom:10px;font-weight:600}
.keys{display:flex;gap:18px;font-size:10.5px;letter-spacing:.2em;color:var(--dim)}
.keys kbd{display:inline-block;min-width:22px;padding:2px 6px;margin-right:6px;text-align:center;border:1px solid rgba(110,225,255,.45);color:#eaffff;font-family:var(--f);font-size:10px;background:rgba(10,40,60,.5)}

.death{position:absolute;inset:0;display:none;pointer-events:auto;cursor:pointer}
.death.open{display:block}
.death .dvig{position:absolute;inset:0;background:radial-gradient(115% 95% at 50% 50%,rgba(70,4,12,.28),rgba(34,2,8,.8) 68%,rgba(8,0,2,.96))}
.death .dc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.death .ds{font-size:13px;letter-spacing:.7em;margin-right:-.7em;color:#ff6b7d;font-weight:600}
.death .dt{font-size:78px;font-weight:200;letter-spacing:.36em;margin:14px -.36em 0 0;color:#fff;text-shadow:0 0 44px rgba(255,77,98,.85),0 2px 4px rgba(0,0,0,.6)}
.death .dr{width:620px;height:1px;margin:26px 0 22px;background:linear-gradient(90deg,transparent,rgba(255,77,98,.95),transparent);box-shadow:0 0 14px rgba(255,77,98,.8)}
.death .dh{font-size:13px;letter-spacing:.42em;margin-right:-.42em;color:#ffd0d6;height:18px}

/* ---------- upgrades ---------- */
.up-top{position:absolute;left:40px;right:40px;top:30px;display:flex;align-items:flex-end;justify-content:space-between}
.wallet-row{display:flex;gap:22px;align-items:center;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums}
.wallet-row span{display:inline-flex;align-items:center;gap:8px}
.wallet-row .ic{width:19px;height:19px}
.wallet-row .c{color:var(--c2);font-size:24px;font-weight:300}
.wallet-row .ore .ic{color:#ffcf8a}.wallet-row .crystal .ic{color:#c6a8ff}.wallet-row .salvage .ic{color:#a9cfe3}.wallet-row .data .ic{color:var(--c4)}
.frame-p{left:40px;top:100px;width:300px;bottom:64px;padding:18px 20px 16px;display:flex;flex-direction:column}
.shipview{position:relative;height:150px;margin:2px 0 8px;display:flex;align-items:center;justify-content:center}
.shipview canvas{width:100%;height:100%}
.tier-name{font-size:26px;font-weight:300;letter-spacing:.3em;color:#fff;text-shadow:0 0 18px rgba(99,230,255,.6)}
.tier-sub{font-size:10.5px;letter-spacing:.34em;color:var(--c1);margin-top:4px}
.ladder{margin:14px 0 6px;display:flex;flex-direction:column;gap:7px}
.ladder .t{display:flex;align-items:center;gap:12px;font-size:12px;letter-spacing:.24em;color:rgba(170,214,240,.45)}
.ladder .t b{width:26px;height:26px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(110,225,255,.25);font-size:12px;transform:skewX(-12deg)}
.ladder .t.done{color:var(--dim)}.ladder .t.done b{border-color:rgba(99,230,255,.6);background:rgba(30,120,170,.35);color:#fff}
.ladder .t.cur{color:#fff}.ladder .t.cur b{border-color:var(--c1);background:rgba(60,190,240,.5);color:#fff;box-shadow:0 0 14px rgba(99,230,255,.7)}
.stats{margin-top:auto}
.stats .kv b{color:var(--c1h)}
.grid{position:absolute;left:366px;right:40px;top:100px;bottom:64px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(2,minmax(0,1fr));gap:14px}
.card{position:relative;padding:12px 15px 12px;display:flex;flex-direction:column;min-height:0}
.card .wm{position:absolute;right:6px;top:52px;pointer-events:none;overflow:hidden}
.card .wm .ic{width:150px;height:150px;color:var(--c1);opacity:.075;stroke-width:1;padding:0;border:0;background:none}
.card.max .wm .ic{color:var(--c2)}
.card .hd{display:flex;gap:12px;align-items:center;position:relative}
.card .hd .ic{width:34px;height:34px;color:var(--c1);padding:6px;border:1px solid rgba(110,225,255,.35);background:rgba(20,80,120,.3);flex:none}
.card .nm{font-size:15px;font-weight:600;letter-spacing:.2em;color:#fff;text-transform:uppercase}
.card .sub{font-size:10px;letter-spacing:.22em;color:var(--c1);margin-top:3px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card p{margin:8px 0 6px;font-size:11.5px;line-height:1.4;color:var(--dim);letter-spacing:.02em;text-shadow:none;position:relative}
.lv{display:flex;gap:5px;margin-bottom:9px}
.lv i{flex:1;height:7px;background:rgba(120,200,255,.13);transform:skewX(-30deg);border:1px solid rgba(120,220,255,.12)}
.lv i.on{background:var(--c1);box-shadow:0 0 8px var(--c1);border-color:transparent}
.lv i.nx{border-color:rgba(255,182,74,.9);background:rgba(255,182,74,.18)}
.fx{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;letter-spacing:.16em;margin-bottom:9px;color:#eaf8ff;white-space:nowrap}
.fx em{font-style:normal;color:var(--c4)}
.cost{display:flex;gap:5px;flex-wrap:wrap;min-height:24px;margin-bottom:8px}
.cost span{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:2px 6px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.28);color:#e6f6ff;font-variant-numeric:tabular-nums}
.cost span .ic{width:13px;height:13px}
.cost span.no{color:#ff9aa6;border-color:rgba(255,77,98,.5)}
.bigstat{display:flex;align-items:baseline;gap:10px;margin:10px 0 0;position:relative}
.bigstat b{font-size:38px;font-weight:300;color:#fff;letter-spacing:.01em;line-height:1;text-shadow:0 0 20px rgba(99,230,255,.55),0 0 3px rgba(0,0,0,.8);font-variant-numeric:tabular-nums}
.bigstat span{font-size:10.5px;letter-spacing:.2em;color:var(--c1);font-weight:600;white-space:nowrap}
.bigstat em{margin-left:auto;font-style:normal;font-size:13px;font-weight:600;letter-spacing:.04em;color:var(--c4);white-space:nowrap}
.tl{margin:2px 0 12px;position:relative;flex:1;display:flex;flex-direction:column;justify-content:flex-end}
.tl .r{display:flex;align-items:center;gap:9px;font-size:10.5px;letter-spacing:.12em;color:rgba(170,214,240,.4);padding:2.4px 0 2.4px 9px;border-bottom:1px solid rgba(110,225,255,.07);position:relative;text-shadow:none;text-transform:uppercase;white-space:nowrap}
.tl .r b{width:16px;font-weight:600;color:rgba(99,230,255,.5)}
.tl .r span{overflow:hidden;text-overflow:ellipsis}
.tl .r i{margin-left:auto;font-style:normal;font-variant-numeric:tabular-nums}
.tl .r.on{color:#d6f2ff}.tl .r.on b{color:var(--c1)}
.tl .r.on::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:3px;background:var(--c1);box-shadow:0 0 8px var(--c1)}
.tl .r.nx{color:#ffd9a0;background:linear-gradient(90deg,rgba(255,182,74,.14),transparent)}.tl .r.nx b{color:var(--c2)}
.tl .r.nx::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:3px;background:var(--c2)}
.gm-info{background:linear-gradient(180deg,rgba(6,20,36,.92),rgba(3,10,20,.88));backdrop-filter:blur(6px)}
.card .btn{padding:9px 16px;font-size:12px;letter-spacing:.3em;text-align:center}
.card .btn span{justify-content:center}.card .btn span::before{display:none}
.card.locked .nm,.card.locked .hd .ic{opacity:.55}
.card.max{border-color:rgba(255,182,74,.5)}.card.max .hd .ic{color:var(--c2);border-color:rgba(255,182,74,.6)}
.maxtag{font-size:12px;letter-spacing:.34em;color:var(--c2);text-align:center;padding:10px 0;border:1px solid rgba(255,182,74,.5);background:rgba(120,70,0,.2)}
.locktag{font-size:11px;letter-spacing:.24em;color:var(--dim);text-align:center;padding:10px 0;border:1px dashed rgba(170,214,240,.3)}
.up-foot{position:absolute;left:40px;right:40px;bottom:12px;display:flex;justify-content:space-between;align-items:center}

/* ---------- settings / pause ---------- */
.pause-p{left:50%;top:50%;width:460px;margin-left:-230px;transform:translateY(-50%);padding:34px 40px 34px}
.set-p{left:50%;top:50%;width:800px;margin-left:-400px;transform:translateY(-50%);padding:32px 44px 22px}
.set-p.wide{width:1380px;margin-left:-690px}
.tabs{display:flex;align-items:center;gap:6px;margin:20px 0 8px;border-bottom:1px solid rgba(110,225,255,.2)}
.tabs kbd{display:inline-block;min-width:22px;padding:2px 6px;text-align:center;border:1px solid rgba(110,225,255,.4);color:#eaffff;font-family:var(--f);font-size:10px;background:rgba(10,40,60,.5);margin:0 8px 0 0}
.tabs kbd:last-child{margin:0 0 0 auto}
.tab{position:relative;top:1px;padding:10px 20px 9px;font-size:11.5px;letter-spacing:.3em;color:var(--dim);cursor:pointer;border:1px solid transparent;border-bottom:0}
.tab:hover{color:#fff}
.tab.on{color:#fff;background:linear-gradient(180deg,rgba(60,190,240,.3),rgba(20,80,120,.1));border-color:rgba(110,225,255,.42)}
.tab.on::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--c1);box-shadow:0 0 10px var(--c1)}
.set-body{min-height:300px;padding:8px 0 4px}
.set-body.ctl{min-height:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 48px;padding:16px 0 4px}
.set-foot{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:14px;border-top:1px solid rgba(110,225,255,.14)}
.srow{display:grid;grid-template-columns:270px 1fr 72px;align-items:center;gap:22px;margin:2px -14px;padding:12px 14px;font-size:11.5px;letter-spacing:.28em;color:var(--dim);border-left:3px solid transparent}
.srow.hot{border-left-color:var(--c1);background:linear-gradient(90deg,rgba(60,190,240,.2),transparent 85%);color:#fff}
.srow.dim .sl,.srow.dim label{opacity:.4}
.srow.back{display:block;margin:0;padding:0;border:0}.srow.back.hot{background:none}
.srow label{display:block;white-space:nowrap}
.srow b{font-size:15px;color:#fff;text-align:right;letter-spacing:.04em;font-variant-numeric:tabular-nums}
.srow .seg{grid-column:2 / 4}
.ccol{min-width:0}.cg{margin-bottom:14px}
.cr{display:flex;align-items:center;justify-content:space-between;gap:10px;height:25px;font-size:11px;letter-spacing:.16em;color:#cfeaf9;text-transform:uppercase;border-bottom:1px solid rgba(110,225,255,.07);white-space:nowrap}
.ck{display:flex;align-items:center;gap:4px;flex:none}
.ck i{font-style:normal;color:var(--dim);font-size:10px}
.ck kbd{display:inline-block;min-width:26px;padding:2px 7px;text-align:center;border:1px solid rgba(110,225,255,.5);border-bottom-width:2px;background:rgba(10,40,60,.6);color:#eaffff;font-family:var(--f);font-size:10.5px;letter-spacing:.06em}
.ck kbd.none{color:var(--dim);border-style:dashed;opacity:.7}
.ck kbd.pad{border-color:rgba(255,182,74,.6);color:#ffe2b0;background:rgba(80,46,6,.45)}
.tag em[data-r=padstat]{font-style:normal;order:2;margin-left:auto;color:var(--dim);letter-spacing:.2em}
.seg{display:flex;gap:6px}
.seg span{flex:1;text-align:center;padding:8px 0;border:1px solid rgba(110,225,255,.28);background:rgba(10,40,60,.4);cursor:pointer;font-size:11px;letter-spacing:.24em;color:#bfe6fb}
.seg span.on{background:rgba(60,190,240,.5);color:#fff;border-color:var(--c1);box-shadow:0 0 12px rgba(99,230,255,.35)}
.srow input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:20px;background:transparent;cursor:pointer;pointer-events:auto}
.srow input[type=range]::-webkit-slider-runnable-track{height:5px;background:linear-gradient(90deg,var(--c1) var(--p,50%),rgba(120,200,255,.18) var(--p,50%));border:1px solid rgba(120,220,255,.25)}
.srow input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:20px;margin-top:-8px;background:#fff;box-shadow:0 0 12px var(--c1);transform:skewX(-14deg)}

/* ---------- galaxy map ---------- */
.gm{position:absolute;inset:0;background:radial-gradient(90% 90% at 50% 55%,#06182a 0%,#030b16 55%,#01040a 100%)}
.gm::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(1,4,10,.72),transparent 150px),linear-gradient(0deg,rgba(1,4,10,.9),transparent 230px)}
.gm canvas{position:absolute;left:0;top:0;width:100%;height:100%;cursor:grab}
.gm-top,.gm-range,.gm-info,.gm-act,.gm-keys,.gm-legend{z-index:2}
.gm canvas.drag{cursor:grabbing}
.gm-top{position:absolute;left:40px;top:30px}
.gm-range{position:absolute;right:40px;top:34px;text-align:right}
.gm-range .big{font-size:34px;font-weight:300;color:#fff;letter-spacing:.06em;text-shadow:0 0 18px rgba(99,230,255,.6)}
.gm-range .big small{font-size:12px;letter-spacing:.3em;color:var(--c1);margin-left:8px}
.gm-range .lab{font-size:10.5px;letter-spacing:.34em;color:var(--dim);margin-bottom:4px}
.gm-info{left:40px;top:124px;width:318px;padding:16px 18px 14px}
.gm-info .nm{font-size:25px;font-weight:600;letter-spacing:.14em;color:#fff;text-shadow:0 0 16px rgba(99,230,255,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-info .sub{font-size:10.5px;letter-spacing:.28em;color:var(--c1);margin:4px 0 4px}
.gm-info .empty{font-size:12px;letter-spacing:.2em;color:var(--dim);line-height:1.6;padding:6px 0}
.gm-act{position:absolute;left:50%;bottom:62px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;width:380px}
.gm-act .btn{width:100%;text-align:center}.gm-act .btn span{justify-content:center}.gm-act .btn span::before{display:none}
.gm-act .why{font-size:11px;letter-spacing:.28em;color:var(--dim);height:14px}
.gm-keys{position:absolute;left:40px;bottom:26px}
.gm-legend{position:absolute;right:40px;bottom:26px;display:flex;gap:18px;font-size:10.5px;letter-spacing:.24em;color:var(--dim);align-items:center}
.gm-legend i{display:inline-block;width:9px;height:9px;margin-right:7px;border:1px solid currentColor;vertical-align:-1px}
`;
