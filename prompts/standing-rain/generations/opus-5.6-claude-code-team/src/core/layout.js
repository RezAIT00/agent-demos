// THE LEVEL, in metres. Y up, player walks towards -Z. Everyone builds against these numbers.
export const L = {
  oceanY: -24,                                  // mean sea level; storm waves +-9 m, rogue waves reach the deck
  pipeDeck:  { x: [-14, 14], z: [20, 50],  y: 0 },   // start area: containers, pipe racks, winches; clear lanes >= 3 m wide
  stairs:    [{ x: [-11, -7], z: [16, 22], y: [4, 0] }, { x: [7, 11], z: [16, 22], y: [4, 0] }], // pipe deck -> drill floor
  drillFloor:{ x: [-16, 16], z: [-14, 16], y: 4 },   // derrick (55 m tall) stands over (0,4,0); chest-high cover around it
  bridge:    { x: [-3, 3],   z: [-34, -14], y: 4 },  // open steel grating, sea visible straight below
  bridgeStair:{ x: [-3, 3],  z: [-37, -34], y: [6, 4] },
  helideck:  { c: [0, 6, -54], r: 18 },              // octagon, painted circle; boss arena
  block:     { x: [-16, 16], z: [50, 66], y: [0, 18] }, // living quarters behind the start, lit windows, door at (0,0,50)
  crane:     { base: [-20, 0, 8], h: 30, boomTip: [6, 34, 26] },
  flare:     { base: [16, 8, 4], tip: [56, 32, 4] }, // burning gas flare: the warm key light of the level
  start:     { p: [0, 0, 47], yaw: 0, pitch: 0 },    // yaw 0 looks to -Z
  colossus:  { hidden: [0, -140, -170], stand: [0, -24, -104], height: 95 }, // walks up out of the sea, faces +Z
  zones: { pipe: [0, 0, 34], drill: [0, 4, 8], bridge: [0, 4, -24], heli: [0, 6, -50] },
  // places enemies can climb/fly in from
  rails: [[-14,0,28],[14,0,30],[-14,0,40],[14,0,24],[-16,4,-6],[16,4,-4],[-16,4,10],[16,4,12],[-3,4,-22],[3,4,-28],[-16,6,-54],[16,6,-54],[0,6,-71]]
};
