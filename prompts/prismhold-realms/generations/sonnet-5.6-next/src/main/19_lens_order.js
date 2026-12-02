// the twelve Lenses in the order of the number keys: Photoreal first
(function () {
  const ORDER = ['photoreal', 'classic', 'neon', 'anime', 'clay', 'watercolor', 'woodblock', 'blueprint', 'paper', 'console', 'handheld', 'ascii'];
  LENSES.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  LENSES.forEach((l, i) => { l.index = i; });
})();
