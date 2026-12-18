// Centralized spatial configuration and palettes for the orbital drydock and planet.
// All units in metres. Ship axis: +X bow, -X stern, Y up.
// Keep clearance values parametric so they can snap tightly to Starship's published bbox.

export const YARD_CONFIG = {
  // Exact Starship envelope published in TEAM.md (src/world/ship/)
  shipEnvelope: {
    xMin: -296,
    xMax: 300,
    halfWidthZ: 53,   // main hull beam ±44 m, widest fins/details ±53 m
    yMin: -38,        // keel bottom (-26.5 main body)
    yMax: 57,         // bridge comms mast peak (+31.5 main body)
  },

  // Exact Starship yellow clamp/drydock hardpoint pads on hull flanks
  shipHardpoints: {
    aft: { x: -162, y: -2.0, z: 43.4 },
    mid: { x: 12,   y: 1.5,  z: 44.5 },
    fwd: { x: 138,  y: -2.0, z: 43.4 },
  },

  // Clear interior bay inside fixed drydock girders (must strictly exceed shipEnvelope)
  bay: {
    xStart: -380,     // aft spine end
    xEnd: 315,        // forward end of main gantry slipway
    clearHalfZ: 122,  // clear width = 244 m between side gantry towers
    clearYMin: -104,  // clear space above lower keel deck
    clearYMax: 126,   // clear height below overhead cantilever arches
    towerHalfZOuter: 186,
    keelYBottom: -162,
    archYTop: 158,
    bayXs: [-295, -170, -45, 80, 205],
    clampXs: [-240, -125, -10, 105, 205],
    craneRailY: 132,
    craneRailZ: 130,
  },

  // Bow departure guide pylons (strictly outside launch corridor |z|<138, |y|<120)
  runway: {
    xStart: 340,
    xEnd: 465,
    pylonCount: 4,
    zOffset: 152,
    yLow: -88,
    yHigh: 84,
  },

  // Aft exhaust blast deflector ribs (outside main plume corridor)
  deflector: {
    xStart: -415,
    xEnd: -372,
    innerRadius: 118,
  },

  // Planet placement: dramatic curved horizon across lower-middle background from +Z camera,
  // with generous clearance beneath the yard keel (top surface straight below origin ~ -650 m).
  planet: {
    radius: 3900,
    center: [220, -4220, -1550],
    // Aligned with Film & VFX sunrise vector (from origin toward sun, peeking behind curved limb at +X/-Y/-Z)
    sunDirection: [0.72, -0.14, -0.68],
    rotationRate: 0.0022, // rad/s (subtle majestic orbital drift)
    cloudRate: 0.0036,
  },

  // Hero welding drone parameters (tracks shipAnchors.weld during 0..5 s)
  heroDrone: {
    scale: 1.0,            // ~2.6 m chassis length (calibrated once Starship posts weld detail)
    weldEndTime: 3.1,      // arc active 0 .. 2.85 s, tapers smoothly 2.85 .. 3.45 s to match Film weld_end cue
    retreatEndTime: 14.5,  // parked safely near gantry alcove by 14.5 s (clears plate locks!)
    standoffDist: 2.00,    // electrode tip to drone chassis origin along outward hull normal
    parkPosition: [110, 96, 134],
  },

  // Palette (hard-sci-fi orbital industrial — realistic gunmetal, ceramic white, weathered steel, restrained amber/cyan accents)
  palette: {
    steelDark: 0x262c34,
    steelMid: 0x454e59,
    steelLight: 0x76808c,
    ceramicWhite: 0xc8c7c0,
    ceramicWarm: 0xb6b2a6,
    hazardYellow: 0xcf9124,
    rustAccent: 0x7c4630,
    titanium: 0x5c6470,
    chrome: 0xcbd2da,
    copper: 0xb46d3d,
    goldFoil: 0xc89a38,
    radiator: 0x1a2638,
    solar: 0x162442,
    beaconRed: 0xff3b2f,
    beaconAmber: 0xffaa2b,
    beaconCyan: 0x4dd2ff,
    floodWarm: 0xfff0d4,
    floodCool: 0xdff2ff,
    windowWarm: 0xffd089,
    weldArc: 0xcff4ff,
    weldCore: 0xffffff,
  },
};
