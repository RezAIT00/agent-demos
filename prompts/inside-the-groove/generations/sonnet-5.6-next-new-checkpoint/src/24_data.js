// ============================================================================
// One recipe for the record, shared by the picture and the sound:
//   song mix -> cutting lathe -> groove walls -> spiral -> stylus path
// ============================================================================
const Data = (() => {
  const G0 = -2.0, G1 = 26.0, SONG_SEC = 28;
  function build(step = () => {}) {
    step('composing the song');
    const mix = Synth.renderSong(SONG_SEC);
    step('cutting the record');
    const cut = Rec.cut(mix.L, mix.R, G0, G1);
    const spiral = Rec.buildSpiral(cut.dL, cut.dR, G0, G1);
    step('lowering the stylus');
    const yL = Rec.trace(cut.dL, +1, G0, spiral), yR = Rec.trace(cut.dR, -1, G0, spiral);
    // loudness per revolution, for the record's visible bands
    const env = [];
    const per = Math.round(K.TREV * K.FS);
    for (let i = 0; i + per <= mix.L.length; i += per) {
      let s = 0;
      for (let k = i; k < i + per; k++) s += mix.L[k] * mix.L[k] + mix.R[k] * mix.R[k];
      env.push(U.sat(Math.sqrt(s / (2 * per)) * 7.0));
    }
    return {
      dL: cut.dL, dR: cut.dR, yL, yR, g0: G0, g1: G1,
      spiralTable: spiral.table, phiE: spiral.phiE, phiT1: spiral.phiT1, phiProgEnd: spiral.phiProgEnd,
      mixL: mix.L, mixR: mix.R, env,
    };
  }
  return { build, G0, G1, SONG_SEC };
})();
