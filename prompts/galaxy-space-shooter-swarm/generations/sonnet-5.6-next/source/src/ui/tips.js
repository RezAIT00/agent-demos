// WP-H3 onboarding tips: a toast sequence over the first 2 minutes of a campaign, driven ONLY by engine.time (pauses with the sim, deterministic, no timers).
// Starts on 'game:start' (Launch / Continue). Off when settings.tips === false. Key names are read live from engine.input.bindings.
import { bindLabel } from './util.js';

const TIPS = (e) => {
  const k = (a, f) => `[${bindLabel(e, a, f)}]`;
  return [
    [5, 'Cruise drive', `HOLD ${k('cruise', 'V')} TO CRUISE BETWEEN WORLDS - SPEED AUTO-LIMITS NEAR PLANETS`],
    [21, 'Descend', `AIM AT A PLANET: BELOW ~80 KM FLIGHT TURNS ATMOSPHERIC. BRAKE ${k('brake', 'X')} ON ENTRY`],
    [38, 'Land', `${k('gear', 'G')} GEAR DOWN, LEVEL OUT, TOUCH DOWN GENTLY (UNDER 6 M/S)`],
    [55, 'Scan & target', `${k('target', 'T')} CYCLES TARGETS. RADAR RANGE GROWS WITH SENSOR UPGRADES`],
    [72, 'Mine & salvage', 'SHOOT ASTEROIDS AND WRECKS, THEN FLY THROUGH THE LOOT: ORE, CRYSTAL, SALVAGE, DATA'],
    [90, 'Upgrade', `${k('upgrades', 'U')} SPEND CREDITS + RESOURCES. ${k('map', 'M')} GALAXY MAP, ${k('warp', 'J')} WARP`],
    [108, 'HUD & controls', '[H] HUD LAYOUT  ·  [F1] CONTROLS  ·  [ESC] PAUSE / SETTINGS'],
  ];
};

export class Tips {
  constructor(engine, ui) {
    this.engine = engine; this.ui = ui; this.t0 = null; this.i = 0; this.list = null;
    engine.on('game:start', () => { this.t0 = engine.time; this.i = 0; this.list = TIPS(engine); });
  }
  /** call at 20 Hz from the UI frame */
  tick(t) {
    if (this.t0 == null) return;
    const g = this.engine.game; if (g && g.settings && g.settings.tips === false) { this.t0 = null; return; }
    const age = t - this.t0;
    if (age < -1) { this.t0 = null; return; }                              // engine.time was reset
    while (this.i < this.list.length && age >= this.list[this.i][0]) {
      const [, title, sub] = this.list[this.i++];
      if (age - this.list[this.i - 1][0] < 6 && !this.ui.menu) this.ui.toast(title, { sub, ttl: 7.5 });   // never dump stale tips after a long pause / menu
    }
    if (this.i >= this.list.length) this.t0 = null;
  }
}
