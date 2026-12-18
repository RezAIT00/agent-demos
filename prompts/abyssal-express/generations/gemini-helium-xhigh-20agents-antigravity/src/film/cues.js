// Master audio-visual cue sheet for ABYSSAL EXPRESS (45.0 s, 60 fps).
// Strictly sorted ascending by t in [0, 45.0]; each entry is { t, type, strength }.
// Keep in sync with src/film/camera.js shot boundaries and src/film/vfx.js peaks.

export const SHOT_BOUNDARIES = [
  { id: 'coral_hook',      t0: 0.00,  t1: 5.00,  zone: 'coral',     label: 'Frame-0 Coral Canyon & Galleon Rush' },
  { id: 'dreadnought',     t0: 5.00,  t1: 8.50,  zone: 'coral',     label: 'Sunken Dreadnought Drone Glide' },
  { id: 'kelp_dive',       t0: 8.50,  t1: 12.00, zone: 'kelp',      label: 'Kelp Cathedral Crane Dive' },
  { id: 'whale_pov',       t0: 12.00, t1: 15.50, zone: 'kelp',      label: 'Inside-Cabin Panoramic Whale POV' },
  { id: 'magma_plunge',    t0: 15.50, t1: 18.80, zone: 'vents',     label: 'Volcanic Magma Trench Plunge' },
  { id: 'megacity_run',    t0: 18.80, t1: 21.50, zone: 'vents',     label: 'Hadal Station Megacity Gantries' },
  { id: 'refinery_chase',  t0: 21.50, t1: 25.00, zone: 'vents',     label: 'Lava Fissure & Refinery Run' },
  { id: 'leviathan_wide',  t0: 25.00, t1: 28.50, zone: 'leviathan', label: 'Jellyfish Cathedral & Leviathan Reveal' },
  { id: 'leviathan_pov',   t0: 28.50, t1: 32.50, zone: 'leviathan', label: 'Cabin-to-Exterior Leviathan Encounter' },
  { id: 'spiral_ascent',   t0: 32.50, t1: 37.20, zone: 'breach',    label: 'Helical Glass Tower Ascent' },
  { id: 'ocean_breach',    t0: 37.20, t1: 39.80, zone: 'breach',    label: 'Explosive Ocean Breach (t=37.5)' },
  { id: 'harbor_title',    t0: 39.80, t1: 45.00, zone: 'harbor',    label: 'Golden-Hour Sky-Bridge Pullback & Title' }
];

// 48 sorted cinema cues covering every cut, swell, creature pass, whoosh, impact & title beat.
export const CUES = [
  // Act I — Sunlit Coral Reef & Sunken Armada (0.00 – 8.50 s)
  { t: 0.00,  type: 'film_start',          strength: 0.90 },
  { t: 0.05,  type: 'coral_entry',         strength: 0.88 },
  { t: 0.65,  type: 'maglev_whoosh',       strength: 0.72 },
  { t: 1.80,  type: 'sunbeam_swell',       strength: 0.58 },
  { t: 2.95,  type: 'galleon_pass',        strength: 0.84 },
  { t: 4.15,  type: 'reef_rush',           strength: 0.66 },
  { t: 5.00,  type: 'cut_dreadnought',     strength: 0.82 },
  { t: 5.85,  type: 'wreck_hull_creak',    strength: 0.64 },
  { t: 6.75,  type: 'fish_scatter',        strength: 0.76 },
  { t: 7.90,  type: 'descent_drop',        strength: 0.70 },

  // Act II — Kelp Cathedral & Whale Pod (8.50 – 15.50 s)
  { t: 8.50,  type: 'kelp_entry',          strength: 0.90 },
  { t: 9.45,  type: 'canopy_dive',         strength: 0.68 },
  { t: 10.60, type: 'whale_call_distant',  strength: 0.74 },
  { t: 12.00, type: 'cut_cabin_pov',       strength: 0.86 },
  { t: 12.40, type: 'cabin_hush',          strength: 0.60 },
  { t: 13.35, type: 'whale_pass_overhead', strength: 0.94 },
  { t: 14.30, type: 'whale_calf_call',     strength: 0.72 },
  { t: 15.10, type: 'pressure_build',      strength: 0.78 },

  // Act III — Volcanic Magma Trench & Hadal Megacity (15.50 – 25.00 s)
  { t: 15.50, type: 'vents_entry',         strength: 0.92 },
  { t: 16.50, type: 'magma_plume',         strength: 0.85 },
  { t: 17.65, type: 'thermal_rumble',      strength: 0.75 },
  { t: 18.80, type: 'cut_megacity',        strength: 0.88 },
  { t: 19.35, type: 'gantry_whoosh_1',     strength: 0.80 },
  { t: 20.15, type: 'gantry_whoosh_2',     strength: 0.84 },
  { t: 20.90, type: 'sub_sonar_ping',      strength: 0.68 },
  { t: 21.50, type: 'cut_refinery',        strength: 0.80 },
  { t: 22.60, type: 'lava_fissure_flare',  strength: 0.78 },
  { t: 23.85, type: 'abyss_drop_riser',    strength: 0.86 },

  // Act IV — Bioluminescent Trench & 260 m Leviathan (25.00 – 32.50 s)
  { t: 25.00, type: 'leviathan_entry',     strength: 0.96 },
  { t: 26.20, type: 'jelly_chime',         strength: 0.56 },
  { t: 27.30, type: 'leviathan_roar_low',  strength: 0.92 },
  { t: 28.50, type: 'cut_leviathan_pov',   strength: 0.94 },
  { t: 29.40, type: 'leviathan_eye_lock',  strength: 0.98 },
  { t: 30.10, type: 'heartbeat_surge',     strength: 0.86 },
  { t: 30.65, type: 'whip_exit_cabin',     strength: 0.95 },
  { t: 31.65, type: 'coil_flyby',          strength: 0.84 },

  // Act V — Helical Glass Ascent & Explosive Breach (32.50 – 39.80 s)
  { t: 32.50, type: 'ascent_entry',        strength: 0.94 },
  { t: 33.80, type: 'turbine_spool',       strength: 0.82 },
  { t: 35.10, type: 'spiral_accel',        strength: 0.88 },
  { t: 36.25, type: 'surface_rush_riser',  strength: 0.95 },
  { t: 37.20, type: 'cut_breach_surface',  strength: 0.92 },
  { t: 37.50, type: 'breach_impact',       strength: 1.00 },
  { t: 38.25, type: 'spray_roar',          strength: 0.88 },
  { t: 39.10, type: 'skybridge_release',   strength: 0.78 },

  // Act VI — Golden-Hour Harbor & End Title (39.80 – 45.00 s)
  { t: 39.80, type: 'harbor_pullback',     strength: 0.84 },
  { t: 41.00, type: 'title_reveal',        strength: 0.92 },
  { t: 42.90, type: 'harbor_horizon_swell',strength: 0.76 },
  { t: 44.30, type: 'title_fade_out',      strength: 0.55 },
  { t: 44.85, type: 'final_resolve',       strength: 0.80 }
];
