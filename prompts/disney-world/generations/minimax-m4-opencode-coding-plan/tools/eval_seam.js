(() => {
  const c = document.getElementById('c');
  const tmp = document.createElement('canvas');
  tmp.width = 540; tmp.height = 540;
  const g = tmp.getContext('2d', { willReadFrequently: true });
  const grab = (t) => { window.renderAt(t); g.drawImage(c, 0, 0, 540, 540); return g.getImageData(0, 0, 540, 540).data.slice(); };
  const mad = (A, B) => { let s = 0; for (let i = 0; i < A.length; i += 4) s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); return +(s / (A.length / 4) / 3).toFixed(4); };
  const f = 1 / 30;
  const f0 = grab(0), f1 = grab(f), fl = grab(12 - f), f5 = grab(5), f5b = grab(5 + f), f9 = grab(9), f9b = grab(9 + f);
  return { seam_0_to_1: mad(f0, f1), seam_last_to_0: mad(fl, f0), mid_5: mad(f5, f5b), mid_9: mad(f9, f9b) };
})()
