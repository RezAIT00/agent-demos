// ===================== main: boot & loop =====================
const ui = $('#ui');
function loadingScreen() {
  const l = el('div', { id: 'loading', class: 'layer' }, ui, `<div class="logo">${GAME_NAME}</div><div class="sub">a world cut from stone</div><div class="bar"><i></i></div><div class="msg"></div>`);
  return { set(p, m) { l.querySelector('.bar i').style.width = (p * 100).toFixed(1) + '%'; if (m) l.querySelector('.msg').textContent = m; }, done() { l.style.opacity = 0; setTimeout(() => l.remove(), 900); } };
}
async function boot() {
  if (URLP.get('noui')) document.head.insertAdjacentHTML('beforeend', '<style>#ui{display:none!important}</style>');
  const L = loadingScreen();
  const R = new Renderer($('#gl')); RENDER_ = R; window.R = R;
  L.set(0.02, 'initialising renderer');
  await raf();
  R.init();
  L.set(0.05, 'baking procedural materials');
  const tex = await bakeMaterials(R.r, QUALITY.texRes, p => L.set(0.05 + p * 0.6, 'baking procedural materials · ' + Math.round(p * 100) + '%'));
  U.uTexA.value = tex.A; U.uTexN.value = tex.N; U.uTexC.value = tex.C; U.uMatTable.value = makeMatTable(); U.uTexRes.value = QUALITY.texRes; U.uPom.value = QUALITY.pom;
  window.TEX = tex;
  buildWorldMaterials(); buildWaterMaterials(R.r);
  L.set(0.7, 'compiling shaders');
  G.world = new World(SETTINGS.seed); window.W = G.world;
  await GAME_BOOT(L, R);
  L.done();
}
boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:0;left:0;color:#f88;z-index:99;white-space:pre-wrap">${e.stack || e}</pre>`); });
