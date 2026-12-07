// ------------------------------------------------------------------ the shot list (film seconds)
shot({
  name: 'thumb', scene: 'thumb', t0: 0, t1: 5.2,
  cam: (t) => THUMB.camAt(t),
  samples: (t) => (t > 4.55 ? 12 : 8),
  look: (t) => ({
    ev: 0.15 - 0.55 * smooth(4.7, 5.15, t),
    aperture: lerp(0.024, 0.018, smooth(3.0, 4.4, t)),
    bloom: 0.055, vig: 0.3, grain: 1.1,
  }),
});

shot({
  name: 'stack', scene: 'stack', t0: 5.2, t1: 6.8,
  cam: (t) => STACK.camAt(t),
  params: (t) => ({ build: smooth(5.2, 5.65, t) }),      // the layers resolve as the lens goes in
  samples: () => 10,
  look: (t) => ({ ev: -0.4 + 0.5 * smooth(6.2, 6.5, t), aperture: 0.016 * (1 - smooth(5.2, 5.45, t)) + 0.012 * smooth(5.5, 6.0, t), bloom: 0.07, vig: 0.28 }),
});
membrane(6.35, 13, 0.1, 0.12, 5.0);
membrane(6.8, 2, 0.14, 0.2, 5.0);

shot({
  name: 'board', scene: 'board', t0: 6.8, t1: 8.4,
  cam: (t) => BOARD.camAt(t),
  samples: (t) => (t < 8.0 ? 8 : 18),
  // a fuller shutter on the last dive, between the solder balls
  shutter: (t) => (t < 8.0 ? undefined : (0.5 + 0.4 * smooth(8.0, 8.12, t)) / 60),
  look: (t) => ({ ev: 0.15 + 0.55 * smooth(7.7, 8.1, t) - 0.45 * smooth(8.06, 8.26, t), aperture: 0.018 - 0.012 * smooth(7.95, 8.25, t), bloom: 0.055, vig: 0.32 }),
});
membrane(8.4, 3, 0.14, 0.2, 5.0);

shot({
  name: 'die', scene: 'die', t0: 8.4, t1: 12.4,
  cam: (t) => DIE.camAt(t),
  samples: () => 10,
  look: (t) => ({ ev: 0.1, aperture: 0.014 - 0.004 * smooth(10.2, 10.8, t), bloom: 0.09, bloomSpread: 0.66, vig: 0.3 }),
});
membrane(12.4, 12, 0.16, 0.17, 4.0);

shot({
  name: 'city', scene: 'city', t0: 12.4, t1: 18.4,
  cam: (t) => CITY.camAt(t),
  samples: (t) => (t < 14.4 ? 8 : 7),
  look: (t) => ({
    ev: 0.8 - 0.5 * smooth(16.8, 17.3, t) - 0.35 * (1 - smooth(13.4, 14.2, t)), contrast: 1.05,
    aperture: t < 13.7 ? lerp(lerp(0.0022, 0.016, smooth(12.48, 12.85, t)), 0.006, smooth(12.4, 13.2, t)) : lerp(0.006, 0.0006, smooth(13.7, 14.3, t)) + 0.006 * smooth(16.9, 17.3, t),
    bloom: 0.085, bloomSpread: 0.68, vig: 0.3, grain: 1.15,
  }),
});
membrane(18.4, 10, 0.14, 0.18, 5.0);

shot({
  name: 'duct', scene: 'duct', t0: 18.4, t1: 18.85,
  cam: (t) => BACKHAUL.ductCam(t),
  samples: () => 10,
  look: () => ({ ev: 0.25, aperture: 0.008, bloom: 0.08, vig: 0.4 }),
});
membrane(18.85, 5, 0.09, 0.12, 6.0);

shot({
  name: 'exchange', scene: 'exchange', t0: 18.85, t1: 19.45,
  cam: (t) => BACKHAUL.roomCam(t),
  samples: () => 8,
  look: () => ({ ev: 0.2, aperture: 0.006, bloom: 0.08, vig: 0.3, sat: 1.05 }),
});
membrane(19.45, 10, 0.09, 0.12, 6.0);

shot({
  name: 'coast', scene: 'coast', t0: 19.45, t1: 20.3,
  cam: (t) => BACKHAUL.shoreCam(t),
  samples: () => 16,
  look: () => ({ ev: 0.95, aperture: 0.002, bloom: 0.09, bloomSpread: 0.68, vig: 0.32 }),
});
membrane(20.3, 7, 0.12, 0.14, 6.0);

shot({
  name: 'fiber', scene: 'fiber', t0: 20.3, t1: 23.3,
  cam: (t) => FIBER.camAt(t),
  samples: () => 8,
  look: (t) => ({ ev: 0.0, aperture: 0.007 - 0.0042 * smooth(20.9, 21.4, t), bloom: 0.09, bloomSpread: 0.7, vig: 0.34, sat: 1.08 }),
});
membrane(23.3, 11, 0.1, 0.12, 6.0);

shot({
  name: 'cable', scene: 'cable', t0: 23.3, t1: 24.6,
  cam: (t) => CABLE.camAt(t),
  samples: () => 8,
  look: (t) => ({ ev: 0.15, aperture: 0.014 - 0.006 * smooth(23.9, 24.5, t), bloom: 0.07, vig: 0.34 }),
});

shot({
  name: 'seabed', scene: 'seabed', t0: 24.6, t1: 33.5,
  cam: (t) => SEABED.camAt(t),
  samples: (t) => ((t > 24.7 && t < 26.0) || (t > 30.7 && t < 32.4) ? 10 : 6),
  // a quicker shutter while we skim the first crest and climb the ridge: stones, grit and pillow
  // lava stay what they are
  shutter: (t) => (0.5 - 0.34 * smooth(24.72, 24.95, t) * (1 - smooth(25.55, 26.0, t)) - 0.3 * smooth(30.75, 31.0, t) * (1 - smooth(31.9, 32.35, t))) / 60,
  look: (t) => { const k = smooth(24.62, 25.4, t); return { ev: lerp(0.15, 0.3, k), aperture: lerp(0.008, 0.0015, k), bloom: lerp(0.07, 0.11, k), bloomSpread: 0.7, vig: lerp(0.34, 0.36, k), grain: lerp(1, 1.2, k) }; },
});
membrane(33.5, 7, 0.14, 0.14, 6.0);

shot({
  name: 'ride', scene: 'fiber', t0: 33.5, t1: 34.1,
  cam: (t) => FIBER.rideCam(t),
  samples: () => 10,
  look: () => ({ ev: 0.0, aperture: 0.0036, bloom: 0.095, bloomSpread: 0.7, vig: 0.34, sat: 1.08 }),
});
membrane(34.1, 9, 0.12, 0.16, 6.0);

shot({
  name: 'virginia', scene: 'virginia', t0: 34.1, t1: 37.6, shutter: 0.28 / 60,   // a short shutter: the land passes fast
  cam: (t) => VIRGINIA.camAt(t),
  samples: (t) => (t > 36.9 ? 22 : t > 34.6 ? 16 : 10),
  look: (t) => ({ ev: -0.05 + 0.1 * smooth(36.0, 36.8, t), aperture: 0.0008, bloom: 0.055, bloomSpread: 0.66, vig: 0.28, sat: 1.07, contrast: 1.09 }),
});
membrane(37.6, 10, 0.14, 0.16, 6.0);

shot({
  name: 'datahall', scene: 'datahall', t0: 37.6, t1: 39.8,
  cam: (t) => DATAHALL.camAt(t),
  samples: (t) => (t > 39.35 ? 14 : 10),
  look: (t) => ({ ev: 0.55, aperture: 0.0016 + 0.008 * smooth(39.1, 39.7, t), bloom: 0.09, bloomSpread: 0.66, vig: 0.32, contrast: 1.05 }),
});
membrane(39.8, 11, 0.12, 0.14, 6.0);

shot({
  name: 'server', scene: 'server', t0: 39.8, t1: 41.2,
  cam: (t) => SERVER.camAt(t),
  samples: () => 12,
  look: (t) => ({ ev: 0.15, aperture: 0.012 + 0.006 * smooth(40.95, 41.15, t), bloom: 0.085, bloomSpread: 0.66, vig: 0.32 }),
});
membrane(41.2, 12, 0.14, 0.18, 5.0);

shot({
  name: 'nand', scene: 'nand', t0: 41.2, t1: 44.2,
  cam: (t) => NAND.camAt(t),
  samples: () => 10,
  look: (t) => ({ ev: 0.0, aperture: 0.006 + 0.007 * smooth(41.9, 42.3, t) * (1 - smooth(43.1, 43.6, t)), bloom: 0.1, bloomSpread: 0.66, vig: 0.34 }),
});
membrane(44.2, 4, 0.16, 0.16, 6.0);

shot({
  name: 'nyride', scene: 'fiber', t0: 44.2, t1: 45.35,
  cam: (t) => FIBER.nyCam(t),
  samples: () => 10,
  look: () => ({ ev: 0.0, aperture: 0.0036, bloom: 0.095, bloomSpread: 0.7, vig: 0.34, sat: 1.08 }),
});
membrane(45.35, 10, 0.12, 0.14, 6.0);

shot({
  name: 'manhattan', scene: 'manhattan', t0: 45.35, t1: 49.66,
  cam: (t) => MANHATTAN.camAt(t),
  samples: (t) => (t > 49.18 ? 20 : t < 46.2 ? 12 : 8),
  look: (t) => ({ ev: -0.15 - 0.5 * smooth(49.1, 49.34, t), aperture: 0.0006 + 0.004 * smooth(47.5, 47.85, t) * (1 - smooth(48.9, 49.2, t)), bloom: 0.075, bloomSpread: 0.68, vig: 0.28, sat: 1.06, contrast: 1.07 }),
  portal: { from: 49.28, at: () => MANHATTAN.portal() },
});

// the apartment, then the glass of the phone, then back
const roomLook = (t) => ({
  ev: -0.15 - 0.1 * smooth(49.8, 50.5, t) + 0.1 * smooth(53.9, 54.6, t) - 0.5 * (1 - smooth(49.74, 50.1, t)),
  // wide open as we come in, so that the sitter's face is only ever soft; closing for the dive to the glass
  aperture: lerp(0.034 * smooth(49.66, 49.82, t), 0.014, smooth(50.0, 50.6, t)) * (1 - 0.35 * smooth(51.5, 52.0, t)) + 0.012 * smooth(54.3, 54.85, t),      // ends at 0.021, which 'rise' carries on from
  bloom: 0.07, bloomSpread: 0.66, vig: 0.3, sat: 1.04, contrast: 1.05,
});
shot({ name: 'apartment', scene: 'apartment', t0: 49.66, t1: 52.12, cam: (t) => APARTMENT.camAt(t), samples: (t) => (t < 50.2 ? 14 : t > 51.75 ? 18 : 10), look: roomLook });
// the subpixels come into focus as the dive slows, and leave it as we pull away
const pixelSoft = (t) => Math.max(1 - smooth(52.13, 52.37, t), smooth(52.63, 52.86, t));
shot({
  name: 'pixels', scene: 'stack', t0: 52.12, t1: 52.88,
  cam: (t) => APARTMENT.pixCam(t),
  params: (t) => ({ origin: [0, 0], heart: 1, heartScale: 18200, warm: 1, scanY: APARTMENT.scanAt(t), soft: pixelSoft(t) }),
  samples: (t) => (t < 52.34 || t > 52.66 ? 20 : 10),
  look: (t) => ({ ev: -0.5 + 1.25 * pixelSoft(t), aperture: 0.007, bloom: 0.09, bloomSpread: 0.66, vig: 0.3 }),
});
shot({ name: 'apartment2', scene: 'apartment', t0: 52.88, t1: 55.07, cam: (t) => APARTMENT.camAt(t), samples: (t) => (t < 53.25 ? 18 : t > 54.6 ? 14 : 10), look: roomLook });

// out through the window and up
shot({
  name: 'rise', scene: 'manhattan', t0: 55.07, t1: 57.2,
  cam: (t) => MANHATTAN.camAt(t),
  samples: (t) => (t < 55.9 ? 14 : 18),
  look: (t) => ({ ev: -0.15 - 0.1 * smooth(56.3, 57.1, t), aperture: lerp(0.021, 0.0004, smooth(55.07, 55.55, t)), bloom: 0.075, bloomSpread: 0.68, vig: 0.28, sat: 1.06, contrast: 1.07 }),
  portal: { to: 55.9, shot: 'apartment2', at: () => MANHATTAN.portal() },
});

membrane(57.2, 14, 0.24, 0.3, 4.0);

shot({
  name: 'globe', scene: 'globe', t0: 57.2, t1: 60.01, shutter: 0.26 / 60,
  cam: (t) => GLOBE.camAt(t),
  samples: (t) => (t < 58.9 ? 20 : 8),
  look: (t) => ({ ev: lerp(1.15, 0.2, smooth(57.65, 58.6, t)), aperture: 0, bloom: 0.07, bloomSpread: 0.7, vig: 0.2, sat: 1.08, contrast: 1.04 }),
});
