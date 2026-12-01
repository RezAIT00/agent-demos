// Shared lighting rigs (linear radiance values).

// Cream card sets: key from the upper left (shadows fall to the right), soft front fill.
export const CARD = {
  lights: {
    key: { dir: [-0.66, 0.66, 0.36], color: [1.62, 1.5, 1.33], soft: 0.09 },
    sky: { color: [0.34, 0.335, 0.33], horizon: [0.42, 0.38, 0.33], axis: [0.05, 1, 0.55] },
    amb: { top: [0.07, 0.065, 0.06], bot: [0.17, 0.13, 0.085] },
    fill: { dir: [0.12, 0.12, 1.0], color: [0.3, 0.27, 0.23] },
  },
  env: {
    top: [0.7, 0.69, 0.67], hor: [0.5, 0.45, 0.39], bot: [0.3, 0.23, 0.15],
    boxes: [
      { dir: [-0.55, 0.66, 0.5], w: 0.4, h: 0.3, color: [2.5, 2.4, 2.2] },
      { dir: [0.8, 0.3, 0.52], w: 0.14, h: 0.6, color: [0.9, 0.9, 0.95] },
      { dir: [0.0, 0.93, -0.37], w: 0.7, h: 0.3, color: [1.2, 1.18, 1.14] },
      { dir: [-0.93, 0.18, -0.32], w: 0.1, h: 0.5, color: [2.2, 2.0, 1.75] },
    ],
  },
  grade: { exposure: 0.9, contrast: 1.08, sat: 1.01, grain: 0.012, bloom: 0.03, shoulder: 0.74 },
};

// Bright product-card studio: warm key from upper right-front, big soft top box, cream bounce.
export const STUDIO = {
  lights: {
    key: { dir: [0.55, 0.75, 0.55], color: [1.75, 1.64, 1.48], soft: 0.14 },
    sky: { color: [0.42, 0.41, 0.4], horizon: [0.46, 0.42, 0.37], axis: [0, 1, 0.45] },
    amb: { top: [0.1, 0.095, 0.09], bot: [0.2, 0.155, 0.105] },
  },
  env: {
    top: [0.75, 0.74, 0.72], hor: [0.55, 0.5, 0.43], bot: [0.34, 0.27, 0.18],
    boxes: [
      { dir: [0.45, 0.72, 0.52], w: 0.42, h: 0.3, color: [2.6, 2.5, 2.3] },
      { dir: [-0.75, 0.35, 0.55], w: 0.16, h: 0.7, color: [1.3, 1.3, 1.35] },
      { dir: [0.1, 0.95, -0.3], w: 0.7, h: 0.35, color: [1.1, 1.1, 1.1] },
      { dir: [0.95, 0.15, -0.25], w: 0.1, h: 0.5, color: [2.0, 1.9, 1.7] },
    ],
  },
};
