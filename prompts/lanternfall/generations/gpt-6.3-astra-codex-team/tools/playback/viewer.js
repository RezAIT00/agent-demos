const film = document.querySelector('#film');
const canvas = document.querySelector('#view');
const root = document.body;
const mode = () => root.dataset.mode;
let generation = 0, resume = false, pending, orbit;

function updatePlayIcon() {
  if (mode() !== 'orbit' && mode() !== 'opening')
    root.dataset.mode = film.paused ? 'paused' : 'playing';
}
film.addEventListener('play',updatePlayIcon);
film.addEventListener('pause',updatePlayIcon);
function play() {
  film.play().catch(error => {
    if (error.name !== 'AbortError') console.error('Cannot play space-battle.mp4', error);
    updatePlayIcon();
  });
}
function togglePlay() {
  if (mode() === 'opening') return leave();
  if (mode() === 'orbit') return;
  film.paused ? play() : film.pause();
}
document.querySelector('main').addEventListener('click', togglePlay);

async function create() {
  const [{load},{createOrbit}] = await Promise.all([import('lantern:scene'), import('./orbit.js')]);
  const harness = await load({width:864, height:1080, quality:'preview', manual:true, strict:true});
  return createOrbit(harness,canvas);
}
async function enter() {
  if (mode() === 'orbit' || mode() === 'opening') return;
  const ticket = ++generation;
  resume = !film.paused;
  root.dataset.mode = 'opening';
  film.pause();
  // Resolve to the displayed frame, with no dependence on the wall clock.
  const time = Math.min(2879, Math.floor(film.currentTime*60 + 1e-5))/60;
  await new Promise(requestAnimationFrame);
  if (ticket !== generation) return;
  try {
    orbit = await (pending ??= create());
    if (ticket !== generation) return;
    await orbit.open(time);
    if (ticket !== generation) return;
    root.dataset.mode = 'orbit';
    canvas.focus({preventScroll:true});
  } catch (error) {
    console.error('Could not open orbital inspection',error);
    if (ticket === generation) {
      pending = undefined;
      leave();
    }
  }
}
function leave() {
  if (mode() !== 'opening' && mode() !== 'orbit') return;
  ++generation;
  orbit?.close();
  root.dataset.mode = 'paused';
  if (resume) play();
}
function toggle() {
  return mode() === 'orbit' || mode() === 'opening' ? leave() : enter();
}
window.lanternOrbit = {
  enter, leave, toggle, reset:() => orbit?.reset(),
  get controls() { return orbit?.controls; },
  get active() { return mode() === 'orbit'; }
};
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 'e') {
    if (!event.repeat) toggle();
  } else if (key === 'escape') leave();
  else if (key === 'b' && mode()==='orbit') orbit.detail();
  else if (key === 'home' && mode()==='orbit') orbit.reset();
  else if (key === ' ' || key === 'enter') {
    if (!event.repeat) togglePlay();
  } else if ((key === 'arrowleft' || key === 'arrowright') && mode() !== 'orbit' && mode() !== 'opening') {
    const change = (key === 'arrowright' ? 1 : -1) * (event.shiftKey ? 1/60 : 1);
    if (Number.isFinite(film.duration))
      film.currentTime = (film.currentTime + change + film.duration) % film.duration;
  } else if (key === 'f') {
    if (!event.repeat) {
      if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
      else document.documentElement.requestFullscreen?.().catch(()=>{});
    }
  } else return;
  event.preventDefault();
});

