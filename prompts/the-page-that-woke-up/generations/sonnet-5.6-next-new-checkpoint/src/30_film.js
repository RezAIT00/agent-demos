/* ?render=1: the film, posed exactly at any time t */
const Film = (() => {
  const RETURN = 58.0;

  async function build(core, opts = {}) {
    const story = await Story.simulate(core.model, core.flat, opts);
    const show = FlatShow.create(core, story);
    const lines = FlatShow.textLines(core.model);
    const snap0 = Float32Array.from(story.sample(story.T[1] + 1.4));
    const els = {
      cookie: Site.$('#cookie'), accept: Site.$('#cookie-accept'), ptr: Site.$('#ptr'), canvas: core.canvas,
      content: [...document.body.children].filter(e => e !== core.canvas && e.tagName !== 'SCRIPT'),
    };
    let world = null;
    const S = core.flat.S;
    const snap = v => Math.round(v * S) / S;

    function dom(t) {
      els.canvas.style.display = 'none';
      for (const e of els.content) e.style.visibility = '';
      window.scrollTo(0, 0);
      Site.updateScrollbar();
      let dx = 0, dy = 0, hover = false, press = false, c = null;
      if (t < story.T[0]) {
        const s = story.sample(t);
        dy = s[0]; dx = s[1];
        c = story.cursorAt(t);
        const a = story.body.anchors.accept;
        hover = c.present && Math.abs(c.x - a.x - dx) < a.w / 2 + 6 && Math.abs(c.y - a.y - dy) < a.h / 2 + 6;
        press = c.press > 0.5;
      } else {
        // home again: the banner slides back up
        const u = U.clamp((t - RETURN - 0.16) / 1.05);
        dy = 124 * (1 - U.easeOut(u));
        if (u >= 1) dy = 0;
      }
      const tx = Math.round(dx * S) / S, ty = Math.round(dy * S) / S;
      els.cookie.style.transform = tx || ty ? `translate(${tx}px,${ty}px)` : '';
      els.accept.classList.toggle('is-hover', hover);
      els.accept.classList.toggle('is-active', press);
      if (c && c.present) {
        els.ptr.style.display = 'block';
        els.ptr.style.transform = `translate(${snap(c.x - 2)}px,${snap(c.y - 2)}px) scale(${1 - c.press * 0.1})`;
        els.ptr.style.transformOrigin = '2px 2px';
      } else els.ptr.style.display = 'none';
    }

    function gl() {
      els.canvas.style.display = 'block';
      for (const e of els.content) e.style.visibility = 'hidden';
      els.ptr.style.display = 'none';
    }

    function flatFrame(t, target) {
      const T = story.T;
      if (t > 30) {
        show.render(t, core.renderer, target, { rest: true, cookieHide: 124, cursor: null });
        return;
      }
      const c = story.cursorAt(t);
      show.render(t, core.renderer, target, {
        cursor: c,
        boxModel: U.smooth(T[1] - 0.1, T[1] + 0.35, t),
        lines,
        settle: U.smooth(T[1] + 0.2, T[1] + 1.0, t),
        snap0,
      });
    }

    function renderAt(t) {
      t = U.clamp(t, 0, 60);
      const T = story.T;
      if (t < T[0] || t >= RETURN) { dom(t); return; }
      gl();
      if (!world) { flatFrame(Math.min(t, 14.9), null); return; }
      world.render(t, { flatFrame, RETURN });
    }

    return { story, renderAt, show, lines, setWorld: w => world = w, RETURN };
  }

  return { build, RETURN };
})();
