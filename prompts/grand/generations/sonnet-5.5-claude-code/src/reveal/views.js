// Camera poses that photograph the reveal well, for the director. Hands, over the shoulder,
// backlit three-quarter from behind and from behind her bow keep her face away. The views from the
// audience (behindParent, house, phone) show it, small, while she stands facing them: her face is
// the weakest thing in the hall, so do not move closer to it. Lens is on the storyboard's
// 28.8 x 36 mm portrait sensor; `focus` is a world point; `exposure` is the camera.js `e`;
// `t` is the film time (s) the pose suits. camera.js key fields: p=position, tg=target,
// f=focalLength, n=fNumber, ls=lensScale, e=exposure, fo=focus.
//
// What happens when (film t): playing until 40.9, hands to the lap 41-42, up 42.1-43.0,
// bow 43.2-44.5 (deepest 43.7-44.1), sits 44.7-45.9, lifts her hands 46.5, plays 49.47.
// Applause 41.05-46.1.

const behindParent = { t: [41.4, 43.4], position: [3900, -475, 1430], target: [0, -400, 0], focus: [0, 100, 262], focalLength: 40, fNumber: 2.0, lensScale: 1000, exposure: 0.75 };

export const views = {
  // from behind her right shoulder: bow, dress, hand on the keys, the open piano
  overShoulder: { t: [37.6, 39.6], position: [900, 300, 900], target: [0, -80, 150], focus: [60, -60, 0], focalLength: 50, fNumber: 2.8, lensScale: 1000, exposure: 0.75 },
  // over her right wrist: both hands, cuffs and sinking keys (the closing chord, held to 40.9)
  hands: { t: [39.0, 40.9], position: [420, 90, 330], target: [-30, -140, 0], focus: [10, -145, -20], focalLength: 70, fNumber: 4, lensScale: 1000, exposure: 0.62 },
  // backlit three-quarter from behind: hair rimmed, hands, keys, the raised lid beyond
  backThreeQuarter: { t: [38.0, 41.0], position: [820, 330, 1180], target: [-60, -20, 100], focus: [0, 150, 230], focalLength: 55, fNumber: 2.8, lensScale: 1000, exposure: 0.75 },
  // THE WIDE: from behind the parent's head and hands, phone in the middle third, child above it
  behindParent,
  revealWide: behindParent,
  // closer over the parent's shoulder: the screen shows only the child
  phone: { t: [42.4, 44.6], position: [3700, -620, 1300], target: [1500, -400, 650], focus: [2512, -658, 1042], focalLength: 52, fNumber: 2.8, lensScale: 1000, exposure: 0.75 },
  // from further back: rows of heads, hands clapping, the parent filming, the lit stage
  house: { t: [41.2, 43.2], position: [5600, 0, 1500], target: [0, -350, 150], focus: [0, 100, 262], focalLength: 50, fNumber: 2.8, lensScale: 1000, exposure: 0.8 },
  // the bow from behind her right side: arms at her sides, the applauding house beyond
  bow: { t: [43.2, 44.6], position: [-200, 220, 1650], target: [640, -120, 262], focus: [600, 0, 262], focalLength: 50, fNumber: 2.0, lensScale: 1000, exposure: 0.8 },
  // the bow from straight behind: the audience she bows to
  bowFromBehind: { t: [43.2, 44.6], position: [-700, 350, 1500], target: [900, -200, 100], focus: [560, 0, 262], focalLength: 40, fNumber: 2.0, lensScale: 1000, exposure: 0.8 },
};

/** Things worth aiming at (world units). */
export const marks = {
  childHead: [-20, 230, 240],
  childHands: [40, -130, -50],
  childBowHead: [765, 100, 262],
  phone: [2512, -658, 1042],
  parentHead: [2772, -740, 950],
};
