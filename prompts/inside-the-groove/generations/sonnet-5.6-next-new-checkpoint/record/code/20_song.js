// ============================================================================
// "Lamp Over the Land" - original ballad in F major, 80 bpm.
// Piano, upright bass, brushed drums, vibraphone, soft strings.
// Bar 0 is the single resonant chord that the Edge of the Song is cut from.
// ============================================================================
const Song = (() => {
  const BPM = 80, BEAT = 60 / BPM, BAR = 4 * BEAT;
  const NAMES = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const m = (s) => {
    const mm = /^([A-G](?:b|#)?)(-?\d)$/.exec(s);
    return 12 * (parseInt(mm[2], 10) + 1) + NAMES[mm[1]];
  };

  // chord voicings: [bass root, piano left/inner, strings]
  const CH = {
    Fmaj9: ['F2', ['C3', 'A3', 'E4', 'G4'], ['C4', 'E4', 'A4']],
    Fmaj7: ['F2', ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4']],
    Dm9: ['D2', ['A3', 'C4', 'E4'], ['A3', 'D4', 'F4']],
    Gm11: ['G2', ['F3', 'Bb3', 'C4'], ['Bb3', 'D4', 'F4']],
    Bbm6: ['Bb2', ['F3', 'G3', 'Db4'], ['Bb3', 'Db4', 'F4']],
    F69: ['F2', ['A3', 'D4', 'G4'], ['A3', 'D4', 'G4']],
    Am7: ['A2', ['G3', 'C4', 'E4'], ['C4', 'E4', 'G4']],
    D7: ['D2', ['F#3', 'C4', 'E4'], ['C4', 'F#4', 'A4']],
    Gm9: ['G2', ['F3', 'Bb3', 'D4'], ['Bb3', 'D4', 'A4']],
    C9s: ['C2', ['G3', 'Bb3', 'D4'], ['Bb3', 'D4', 'F4']],
    C7b9: ['C2', ['E3', 'Bb3', 'Db4'], ['Bb3', 'Db4', 'E4']],
    Bbmaj9: ['Bb2', ['F3', 'A3', 'C4'], ['A3', 'D4', 'F4']],
    Gm7C: ['C2', ['F3', 'Bb3', 'D4'], ['Bb3', 'D4', 'G4']],
    Fadd9: ['F2', ['C3', 'A3', 'G4'], ['C4', 'G4', 'A4']],
  };

  // melody: [beat within bar, length in beats, note]
  const HOOK = [
    [[3, 1, 'C5']],                                                                  // bar 0 pickup
    [[0, 1.5, 'A5'], [1.5, 0.5, 'G5'], [2, 1, 'E5'], [3, 1, 'F5']],                  // 1
    [[0, 1.5, 'D5'], [1.5, 0.5, 'C5'], [2, 1, 'Bb4'], [3, 1, 'Db5']],                // 2  the sigh
    [[0, 3, 'C5'], [3, 0.5, 'D5'], [3.5, 0.5, 'E5']],                                // 3
    [[0, 1.5, 'E5'], [1.5, 0.5, 'F#5'], [2, 2, 'A5']],                               // 4
    [[0, 1.5, 'Bb5'], [1.5, 0.5, 'A5'], [2, 1, 'G5'], [3, 1, 'D5']],                 // 5
    [[0, 1.5, 'F5'], [1.5, 0.5, 'E5'], [2, 1, 'Db5'], [3, 1, 'E5']],                 // 6
    [[0, 3, 'F5']],                                                                  // 7
    [[3, 1, 'C5']],                                                                  // 8
  ];
  const HOOK_CHORDS = [
    ['Fadd9'], ['Fmaj7', 'Dm9'], ['Gm11', 'Bbm6'], ['F69'], ['Am7', 'D7'], ['Gm9'], ['C9s', 'C7b9'], ['Fmaj9'], ['Gm7C'],
  ];
  const BRIDGE = [
    [[0, 2, 'D5'], [2, 1, 'F5'], [3, 1, 'A5']], [[0, 2, 'G5'], [2, 1, 'F5'], [3, 1, 'Db5']],
    [[0, 1.5, 'C5'], [1.5, 0.5, 'E5'], [2, 2, 'G5']], [[0, 2, 'F#5'], [2, 1, 'A5'], [3, 1, 'C6']],
    [[0, 3, 'Bb5'], [3, 1, 'A5']], [[0, 2, 'G5'], [2, 1, 'F5'], [3, 1, 'D5']],
    [[0, 2, 'C5'], [2, 2, 'A5']], [[0, 3, 'G5'], [3, 1, 'C5']],
  ];
  const BRIDGE_CHORDS = [['Bbmaj9'], ['Bbm6'], ['Am7'], ['D7'], ['Gm9'], ['Gm7C'], ['Fmaj7', 'Bbmaj9'], ['C9s']];
  const CODA = [
    [[0, 1.5, 'D5'], [1.5, 0.5, 'C5'], [2, 2, 'A4']], [[0, 2, 'Bb4'], [2, 2, 'Db5']], [[0, 4, 'C5']], [],
  ];
  const CODA_CHORDS = [['Bbmaj9'], ['Bbm6'], ['Fmaj9'], ['F69']];

  function compose() {
    const ev = [];
    const rnd = U.rng(1958);
    const push = (inst, t, dur, midi, vel, pan = 0, atk = 0) => ev.push({ inst, t, dur, midi, vel, pan, atk });
    const hum = (x) => x + (rnd() - 0.5) * 0.012;           // gentle human timing
    let bar = 0;

    const section = (melody, chords, opt) => {
      for (let i = 0; i < melody.length; i++, bar++) {
        const t0 = bar * BAR;
        const chs = chords[i];
        const half = BAR / chs.length;
        for (let c = 0; c < chs.length; c++) {
          const [root, voic, strs] = CH[chs[c]];
          const tc = t0 + c * half;
          const len = half;
          const intro = bar === 0;
          // --- piano left hand: rolled voicing, then a soft broken-chord figure
          const roll = intro ? 0.0045 : 0.016;           // bar 0 is struck almost as one
          const base = intro ? 0 : hum(0);
          push('piano', tc + Math.max(0, base), intro ? BAR * 1.25 : len, m(root), intro ? 0.74 : 0.4, 0, intro ? 0.0022 : 0);
          voic.forEach((n, vi) => push('piano', tc + roll * (vi + (intro ? 0 : 1)) + Math.max(0, base), intro ? BAR * 1.2 - roll * vi : len * 0.98, m(n), intro ? 0.74 : 0.3 + 0.03 * vi, 0, intro ? 0.0022 : 0));
          if (!intro && opt.arp) {
            const order = [1, 2, 0, 2];
            const beats = Math.round(len / BEAT);
            for (let b = 1; b < beats; b++) {
              const nn = voic[order[(b + c) % order.length] % voic.length];
              push('piano', hum(tc + b * BEAT + BEAT * 0.02), BEAT * 1.1, m(nn) + (opt.arpUp || 0), 0.2 + 0.03 * rnd());
            }
          }
          // --- upright bass
          if (opt.bass) {
            if (intro) push('bass', 0.0, BAR * 0.9, m(root), 0.46);
            else if (chs.length === 1) {
              push('bass', hum(tc), BEAT * 1.9, m(root), 0.62);
              const r = m(root);
              push('bass', hum(tc + 2 * BEAT), BEAT * 1.4, r + 7 > 50 ? r - 5 : r + 7, 0.48);
              if (rnd() < 0.45) push('bass', hum(tc + 3.5 * BEAT), BEAT * 0.45, r + 2, 0.32);
            } else {
              push('bass', hum(tc), len * 0.92, m(root), 0.58);
            }
          }
          // --- soft strings
          if (opt.strings) {
            strs.forEach((n, vi) => push('strings', tc, intro ? BAR * 1.05 : len * 1.02, m(n), (intro ? 0.62 : 0.42) * opt.strings, (vi - 1) * 0.45));
          }
        }
        // --- the opening chord: vibraphone, two small bells and a brushed
        // cymbal, all struck together. Each side has its own shimmer, which is
        // what makes the two canyon walls erupt differently at the Edge.
        if (bar === 0) {
          push('vibes', 0.0, BAR * 1.3, m('A4'), 0.66, 0.35, 0.0022);
          push('vibes', 0.003, BAR * 1.3, m('E5'), 0.5, 0.5, 0.0022);
          push('bell', 0.0, 2.4, m('F6'), 0.2, -0.65, 0.0025);
          push('bell', 0.006, 2.4, m('A6'), 0.1, 0.6, 0.0025);
          push('cymbal', 0.0, 1.5, 0, 0.62, -0.85, 0.0024);
          push('cymbal', 0.0, 1.5, 0, 0.5, 0.85, 0.0024);
        }
        // --- melody
        for (const [b, l, n] of melody[i]) {
          const t = bar === 0 ? t0 + b * BEAT : hum(t0 + b * BEAT) + 0.008;
          const accent = b === 0 ? 0.06 : 0;
          if (opt.lead === 'piano') {
            push('piano', t, l * BEAT * 1.04, m(n), 0.72 + accent + 0.05 * rnd());
            if (opt.double) push('vibes', t + 0.01, l * BEAT, m(n), 0.26, 0.28);
          } else if (opt.lead === 'vibes') {
            push('vibes', t, l * BEAT * 1.1, m(n), 0.62 + accent, 0.2);
            if (l >= 1.5 && rnd() < 0.8) {
              push('vibes', t + BEAT * 0.75, BEAT * 0.5, m(n) - (rnd() < 0.5 ? 5 : 8), 0.3, 0.3);
              push('vibes', t + BEAT * 1.15, BEAT * 0.4, m(n) - 3, 0.24, 0.3);
            }
          } else if (opt.lead === 'strings') {
            push('strings', t, l * BEAT * 1.06, m(n) - 12, 0.9, -0.1);
            push('strings', t, l * BEAT * 1.06, m(n), 0.34, 0.2);
            if (b === 0) push('piano', t + 0.02, l * BEAT, m(n), 0.34);
          }
        }
        // --- vibraphone answers at phrase ends
        if (opt.answers && (i === 3 || i === 7)) {
          const run = i === 3 ? ['A4', 'D5', 'G5'] : ['A4', 'C5', 'E5', 'G5'];
          run.forEach((n, k) => push('vibes', t0 + BEAT * (1 + 0.5 * k), BEAT * 1.6, m(n), 0.32 - 0.02 * k, 0.35));
        }
        // --- brushes
        if (opt.brush && bar > 0) {
          push('swirl', t0, BAR, 0, 0.7, -0.15);
          push('tap', hum(t0 + BEAT), 0.2, 0, 0.5, 0.12);
          push('tap', hum(t0 + 3 * BEAT), 0.25, 0, 0.62, 0.12);
          if (rnd() < 0.5) push('tap', t0 + 3.66 * BEAT, 0.12, 0, 0.22, 0.2);
        }
      }
    };

    section(HOOK, HOOK_CHORDS, { lead: 'piano', arp: true, bass: true, strings: 0.8, brush: true, answers: true });
    section(HOOK.slice(1), HOOK_CHORDS.slice(1), { lead: 'piano', double: true, arp: true, bass: true, strings: 1, brush: true, answers: true });
    section(BRIDGE, BRIDGE_CHORDS, { lead: 'piano', arp: true, arpUp: 0, bass: true, strings: 1, brush: true });
    section(HOOK.slice(1), HOOK_CHORDS.slice(1), { lead: 'vibes', arp: true, bass: true, strings: 0.6, brush: true });
    section(HOOK.slice(1), HOOK_CHORDS.slice(1), { lead: 'strings', arp: true, bass: true, strings: 0.55, brush: true, answers: true });
    section(CODA, CODA_CHORDS, { lead: 'piano', double: true, bass: true, strings: 0.9 });
    ev.sort((a, b) => a.t - b.t);
    return { events: ev, duration: bar * BAR + 3.0, bars: bar };
  }

  return { BPM, BEAT, BAR, compose, m };
})();
