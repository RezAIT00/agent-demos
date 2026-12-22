// PLAYER — owned by agent MOTION. RUN.startPlayer(canvas, q) → true. One clock for picture and sound, adaptive resolution, quiet controls.
(() => {
const DUR=90,mod=t=>((t%DUR)+DUR)%DUR;
const CSS=`
.pl{position:fixed;inset:0;color:#f4f0e8;font:13px/1.3 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;--in:cubic-bezier(.2,.7,.2,1)}
.pl button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
.pl :focus-visible{outline:2px solid #f4f0e8;outline-offset:3px;border-radius:6px}
.pl svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pl-bar{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:6px;padding:70px max(20px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));background:linear-gradient(#0000,#0006 45%,#000b);transition:opacity .45s var(--in),transform .45s var(--in)}
.pl-ib{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:50%!important;opacity:.86;transition:opacity .2s,background .2s}
.pl-ib:hover{opacity:1;background:#fff2!important}
.pl-time{flex:none;min-width:4.4em;text-align:center;font-variant-numeric:tabular-nums;opacity:.86}
.pl-tl{position:relative;flex:1;height:44px;margin:0 14px;touch-action:none;cursor:pointer}
.pl-tl i{position:absolute;left:0;right:0;top:21px;height:2px;border-radius:1px;background:#fff5}
.pl-tl b{position:absolute;left:0;top:21px;height:2px;width:100%;border-radius:1px;background:#f4f0e8;transform-origin:0 50%;transform:scaleX(0)}
.pl-tl em{position:absolute;top:16px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#f4f0e8;box-shadow:0 0 0 0 #fff4;transition:box-shadow .2s;pointer-events:none}
.pl-tl:hover em,.pl-tl input:focus-visible~em{box-shadow:0 0 0 6px #fff3}
.pl-tl input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;touch-action:none}
.pl-tk{position:absolute!important;top:-16px;height:32px;transform:translateX(-1px);padding:0 6px 14px 0!important;white-space:nowrap;font-size:11px!important;letter-spacing:.02em;text-align:left;opacity:.62;transition:opacity .2s}
.pl-tk::after{content:"";position:absolute;left:0;bottom:-10px;width:2px;height:10px;border-radius:1px;background:currentColor;opacity:.75}
.pl-tk:hover,.pl-tk:focus-visible{opacity:1}.pl-tk[aria-current=true]{opacity:1}
.pl-in{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:max(5.5vh,26px) 24px max(12.5vh,104px);text-align:center;pointer-events:none;transition:opacity .7s var(--in),visibility 0s .7s}
.pl-in::before{content:"";position:absolute;inset:0 0 auto 0;height:30%;background:linear-gradient(#0008,#0004 45%,#0000);pointer-events:none}
.pl-in h1{position:relative;margin:0;font:400 clamp(28px,3.6vw,52px)/1.05 "Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif;letter-spacing:-.015em;text-wrap:balance;text-shadow:0 1px 30px #0008}
.pl-go{position:relative;pointer-events:auto;display:flex;align-items:center;gap:11px;height:52px;padding:0 26px 0 20px!important;border-radius:26px!important;background:#f4f0e8!important;color:#17130f!important;font-size:16px!important;font-weight:550!important;transition:transform .25s var(--in),background .2s}
.pl-go:hover{background:#fff!important;transform:translateY(-1px)}.pl-go:active{transform:scale(.98)}
.pl-go[aria-busy=true]{opacity:.8}
.pl.go .pl-in{opacity:0;visibility:hidden}.pl.go .pl-go{pointer-events:none}
.pl.idle .pl-bar{opacity:0;transform:translateY(8px);pointer-events:none}.pl.idle{cursor:none}
.pl-say{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:30em;padding:14px 20px;border-radius:12px;background:#000b;text-align:center;font-size:15px}
.pl [hidden]{display:none!important}
.pl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-width:1140px){.pl-tk{font-size:0!important;top:-6px;height:22px;width:16px}.pl-tk[aria-current=true]{font-size:11px!important;width:auto;top:-16px;height:32px}.pl-tl{margin:0 8px}}
@media (max-width:520px){.pl-in{padding-bottom:150px}.pl-bar{flex-wrap:wrap;gap:0 4px;justify-content:space-between}.pl-tl{order:-1;flex:1 0 calc(100% - 16px)}.pl-time{margin-right:auto;text-align:left}}
@media (prefers-reduced-motion:reduce){.pl *{transition-duration:.01s!important}}`;
const I={play:'<path d="M7.5 5.2v13.6L18.6 12z" fill="currentColor"/>',pause:'<path d="M8.2 5.5v13M15.8 5.5v13" stroke-width="2.6"/>',
 on:'<path d="M4 9.6v4.8h3.2L11.6 18V6L7.2 9.6z" fill="currentColor"/><path d="M14.8 9.2a4 4 0 0 1 0 5.6M17.3 6.8a7.4 7.4 0 0 1 0 10.4"/>',off:'<path d="M4 9.6v4.8h3.2L11.6 18V6L7.2 9.6z" fill="currentColor"/><path d="m15.2 9.6 4.8 4.8M20 9.6l-4.8 4.8"/>',
 full:'<path d="M8.5 4.5h-4v4M15.5 4.5h4v4M8.5 19.5h-4v-4M15.5 19.5h4v-4"/>',unfull:'<path d="M4.5 8.5h4v-4M19.5 8.5h-4v-4M4.5 15.5h4v4M19.5 15.5h-4v4"/>'};
const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

RUN.startPlayer=(cv,q)=>{
 const kit=RUN.kit,gl=kit.gl,B=RUN.BEATS,cap=s=>s[0].toUpperCase()+s.slice(1);
 const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
 const el=document.createElement('div');el.className='pl';
 el.innerHTML=`<div class="pl-in"><h1>Never breaks stride</h1><button class="pl-go" type="button">${svg('on')}<span>Play with sound</span></button></div>
 <div class="pl-bar" role="group" aria-label="Film controls"><button class="pl-ib" data-a="play" type="button"></button><span class="pl-time"></span>
 <div class="pl-tl"><i></i><b></b><input type="range" min="0" max="90" step="0.1" aria-label="Film position"><em></em>${B.map(([n,t],i)=>`<button class="pl-tk" type="button" data-i="${i}" style="left:${t/DUR*100}%" title="${cap(n)}">${n}</button>`).join('')}</div>
 <button class="pl-ib" data-a="snd" type="button"></button><button class="pl-ib" data-a="full" type="button"></button></div><div class="pl-say" role="status" hidden></div>`;
 document.body.append(el);const $=s=>el.querySelector(s);
 const go=$('.pl-go'),bPlay=$('[data-a=play]'),bSnd=$('[data-a=snd]'),bFull=$('[data-a=full]'),rng=$('input'),bar=$('.pl-tl b'),dot=$('.pl-tl em'),time=$('.pl-time'),say=$('.pl-say'),ticks=[...el.querySelectorAll('.pl-tk')];
 const btn=(b,ic,label)=>{if(b._k===ic)return;b._k=ic;b.innerHTML=svg(ic);b.setAttribute('aria-label',label);b.title=label};

 // ---------- the clock: film time runs on performance.now and is steered to what the speakers are actually playing
 const keep=(()=>{try{return JSON.parse(sessionStorage.getItem('nbs')||'null')}catch(e){return null}})();try{sessionStorage.removeItem('nbs')}catch(e){}
 let base=mod(keep?keep.t:+q('t',0)||0),p0=performance.now(),playing=keep?keep.playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,dirty=2,still=0;
 const now=()=>playing?base+(performance.now()-p0)/1000:base;
 const setT=t=>{base=t;p0=performance.now();dirty=2};
 // ---------- sound
 let ac=null,master=null,buf=null,bufP=null,src=null,sGain=null,c0=0,f0=0,sound=false,ready=null;
 const prepare=()=>bufP||(bufP=RUN.audio.render?RUN.audio.render(48000).then(b=>buf=b):Promise.reject(new Error('no audio')));
 const cut=()=>{if(!src)return;const s=src,g=sGain;src=null;try{g.gain.cancelScheduledValues(ac.currentTime);g.gain.setTargetAtTime(0,ac.currentTime,.012);s.stop(ac.currentTime+.09)}catch(e){}};
 const cue=(fade=.03)=>{cut();if(!sound||!playing||!buf||!ac)return;const g=ac.createGain(),s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.loopStart=0;s.loopEnd=DUR;c0=ac.currentTime+.04;f0=mod(now()+.04);g.gain.setValueAtTime(0,c0);g.gain.linearRampToValueAtTime(1,c0+fade);s.connect(g).connect(master);s.start(c0,f0);src=s;sGain=g};
 const heard=()=>{ // film time leaving the speakers right now, or null
  if(!src||ac.state!=='running')return null;let c;const ts=ac.getOutputTimestamp&&ac.getOutputTimestamp();
  if(ts&&ts.contextTime>0&&performance.now()-ts.performanceTime<400)c=ts.contextTime+(performance.now()-ts.performanceTime)/1000;else c=ac.currentTime-(ac.outputLatency||ac.baseLatency||0);
  return c<c0+.02?null:mod(f0+c-c0)};
 const soundOn=async()=>{sound=true;ui();try{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'playback',sampleRate:48000});master=ac.createGain();master.connect(ac.destination)}
   ac.resume();go.setAttribute('aria-busy','true');if(!buf)await prepare();go.removeAttribute('aria-busy');if(ac.state!=='running')await ac.resume();cue(.5)}catch(e){console.warn(e);sound=false;tell('Sound could not start in this browser.');setTimeout(()=>tell(),3500)}ui()};
 const soundOff=()=>{sound=false;cut();ui()};
 // ---------- transport
 const play=on=>{if(on===playing)return;const t=now();playing=on;setT(mod(t));if(on)cue();else cut();wake();ui()};
 let dragT=0;const seek=(t,quiet)=>{setT(mod(t));clearTimeout(dragT);cut();if(sound&&playing)dragT=setTimeout(()=>cue(),quiet?140:20);wake();ui()};
 const tell=m=>{say.hidden=!m;say.textContent=m||''};
 const start=()=>{el.classList.add('go');if(!playing)play(true);soundOn();wake()};
 const full=()=>{const d=document;d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen?.().catch(()=>{})};
 bFull.hidden=!document.fullscreenEnabled;
 go.onclick=start;bPlay.onclick=()=>play(!playing);bSnd.onclick=()=>{if(sound)soundOff();else{el.classList.add('go');soundOn()}};bFull.onclick=full;
 ticks.forEach(b=>b.onclick=e=>{seek(B[+b.dataset.i][1]+.001);e.detail&&b.blur()});
 rng.addEventListener('input',()=>seek(Math.min(89.99,+rng.value),true));rng.addEventListener('change',()=>rng.blur());
 document.addEventListener('fullscreenchange',()=>ui());
 cv.addEventListener('click',e=>{if(e.pointerType==='mouse'||e.pointerType===undefined)play(!playing)});
 cv.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse'){if(el.classList.contains('idle'))wake();else if(el.classList.contains('go'))idle()}});
 addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key,onBtn=e.target.closest?.('button');
  if(k===' '||k==='k'){if(onBtn&&k===' '){wake();return}play(!playing)}
  else if(k==='ArrowRight'||k==='ArrowLeft')seek(now()+(k==='ArrowRight'?1:-1)*(e.shiftKey?5:1),true);
  else if(k===','||k==='.'){play(false);seek(now()+(k==='.'?1:-1)/60,true)}
  else if(/^[0-9]$/.test(k))seek(B[k==='0'?9:+k-1][1]+.001);else if(k==='-')seek(B[10][1]+.001);else if(k==='=')seek(B[11][1]+.001);
  else if(k==='Home')seek(0);else if(k==='End')seek(89.9);else if(k==='m'||k==='M'){sound?soundOff():(el.classList.add('go'),soundOn())}else if(k==='f'||k==='F')full();
  else{if(k==='Tab')wake();return}e.preventDefault();wake()});
 // ---------- fading controls
 let idleT=0,intro=performance.now();const idle=()=>{if(!playing||el.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))return;el.classList.add('idle')};
 const wake=()=>{el.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(idle,2600)};
 for(const ev of['pointermove','pointerdown','focusin'])addEventListener(ev,wake,{passive:true});
 let shown='';const ui=()=>{const t=mod(now()),i=B.findLastIndex?B.findLastIndex(b=>t>=b[1]):B.reduce((a,b,j)=>t>=b[1]?j:a,0);const key=[playing,sound,!!document.fullscreenElement,i,Math.floor(t)].join();
  bar.style.transform=`scaleX(${t/DUR})`;dot.style.left=t/DUR*100+'%';if(document.activeElement!==rng||!playing)rng.value=t;if(key===shown)return;shown=key;
  btn(bPlay,playing?'pause':'play',playing?'Pause (space)':'Play (space)');btn(bSnd,sound?'on':'off',sound?'Mute (m)':'Turn sound on (m)');btn(bFull,document.fullscreenElement?'unfull':'full','Full screen (f)');
  time.textContent=fmt(t);rng.setAttribute('aria-valuetext',`${fmt(t)}, ${B[i][0]}`);ticks.forEach((b,j)=>b.setAttribute('aria-current',j===i))};

 // ---------- size: letterboxed 16:9, device pixels, at most 1440p, times an adaptive scale
 const STEPS=[.5,.58,.67,.76,.87,1];let step=STEPS.length-1,box=[1280,720];
 const fit=()=>{const W=innerWidth,H=innerHeight,w=Math.min(W,H*16/9),h=w*9/16;Object.assign(cv.style,{position:'fixed',width:w+'px',height:h+'px',left:(W-w)/2+'px',top:(H-h)/2+'px'});const d=Math.min(devicePixelRatio||1,3),pw=Math.min(2560,w*d);box=[pw,pw*9/16];dirty=2};
 addEventListener('resize',fit);fit();
 const size=s=>{const w=Math.max(20,Math.round(box[0]*s/32))*32;return[w,w*9/16]};
 // GPU time by timer query where the browser has it, otherwise by missed frames
 const TQ=gl.getExtension('EXT_disjoint_timer_query_webgl2'),pend=[];let gpu=0,slow=0,good=0,hold=performance.now()+1500,wait=2000,ref=16.7,refN=[],lastR=0,lastF=0,every=1;
 let probe=0;const last=[];                                                            // probe: when we last tried a larger size
 const adapt=(n,cost,budget)=>{if(n<hold)return;const set=i=>{step=Math.max(0,Math.min(STEPS.length-1,i));slow=good=0;last.length=0;hold=n+500};
  if(cost>budget){slow++;good=0}else{slow=Math.max(0,slow-2);if(cost<budget*.75)good++;else good=Math.max(0,good-1)}
  if(slow>6&&step>0){wait=n-probe<4000?Math.min(60000,wait*2):2000;const want=STEPS[step]*Math.sqrt(budget*.88/cost);let i=step-1;while(i>0&&STEPS[i]>want)i--;set(i)}
  else if(step<STEPS.length-1&&good>30&&n-probe>wait){let i=step+1;const est=j=>cost*(STEPS[j]/STEPS[step])**2;if(est(i)>budget*.84)return;while(i<STEPS.length-1&&est(i+1)<budget*.7)i++;probe=n;set(i)}};
 const measure=n=>{if(!TQ)return;while(pend.length){const o=pend[0];if(!gl.getQueryParameter(o.q,gl.QUERY_RESULT_AVAILABLE))break;pend.shift();const bad=gl.getParameter(TQ.GPU_DISJOINT_EXT),ms=gl.getQueryParameter(o.q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(o.q);if(bad||o.s!==step||!(ms>0))continue;last.push(ms);if(last.length>9)last.shift();if(last.length<5)continue;gpu=last.slice().sort((a,b)=>a-b)[last.length>>1];adapt(n,gpu,Math.min(16.7,Math.max(8,ref*every))*.84)}};
 let lost=false,held=false;
 const loop=n=>{requestAnimationFrame(loop);if(lost||document.hidden)return;
  const dr=n-lastR;lastR=n;if(dr>2&&dr<60){refN.push(dr);if(refN.length>40){refN.sort((a,b)=>a-b);ref=RUN.lerp(ref,refN[8],.5);refN=[];every=Math.max(1,Math.floor(17.6/ref))}}
  if(playing&&n-lastF<ref*(every-.5))return;const df=n-lastF;lastF=n;
  const a=playing&&heard();if(a!==null&&a!==false){let e=a-mod(now());if(e>45)e-=DUR;if(e<-45)e+=DUR;base+=Math.abs(e)>.09?e:e*.06}
  measure(n);ui();const t=mod(now());
  if(playing){const[w,h]=size(STEPS[step]);let qq=null;if(TQ&&pend.length<6){qq=gl.createQuery();gl.beginQuery(TQ.TIME_ELAPSED_EXT,qq)}RUN.frame(t,{w,h,live:true});if(qq){gl.endQuery(TQ.TIME_ELAPSED_EXT);pend.push({q:qq,s:step})}else if(!TQ)adapt(n,df>ref*every*1.45?ref*every*1.5:ref*every*.6,ref*every);still=0}
  else if(dirty>0){dirty--;const[w,h]=size(STEPS[step]);RUN.frame(t,{w,h});still=n}
  else if(still&&n-still>180){still=0;const[w,h]=size(1);RUN.frame(t,{w,h,sub:8})}};                       // paused: one clean still
 // ---------- hidden tabs and lost contexts
 document.addEventListener('visibilitychange',()=>{if(document.hidden){held=playing;if(playing){setT(mod(now()));playing=false;cut()}ac?.suspend()}else{ac?.resume();if(held){held=false;playing=true;p0=performance.now();cue(.2)}dirty=2;ui()}});
 const again=()=>{try{const n=+(sessionStorage.getItem('nbsN')||0);if(n>2){tell('The graphics driver keeps resetting. Reload the page to try again.');return}sessionStorage.setItem('nbsN',n+1);sessionStorage.setItem('nbs',JSON.stringify({t:mod(now()),playing}))}catch(e){}location.reload()};
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;setT(mod(now()));cut();tell('The graphics card was reset. Picking the film up again.');setTimeout(again,3000)});cv.addEventListener('webglcontextrestored',again);
 setTimeout(()=>{try{sessionStorage.removeItem('nbsN')}catch(e){}},30000);
 RUN.player={now:()=>mod(now()),seek,play,start,info:()=>({t:mod(now()),playing,sound,gpu,step:STEPS[step],size:[cv.width,cv.height],ref,every,heard:heard(),ready:!!buf})};
 requestAnimationFrame(loop);ui();wake();setTimeout(()=>prepare().catch(e=>console.warn(e)),900);
 return true};
})();
