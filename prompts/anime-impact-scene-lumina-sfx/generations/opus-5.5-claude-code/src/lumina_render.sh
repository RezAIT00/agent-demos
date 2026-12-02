#!/usr/bin/env bash
# Render every Lumina SFX cue used by the film into ../sfx (reads the lumina-sfx checkout, writes only here).
HERE="$(cd "$(dirname "$0")/.." && (pwd -W 2>/dev/null || pwd))"   # the generation folder
LUMINA="${LUMINA:?set LUMINA to your lumina-sfx checkout (github.com/LuminaBench/lumina-sfx)}"
DEST="$HERE/sfx"
SPECS="$HERE/sfx_specs"
mkdir -p "$DEST"
cd "$LUMINA" || exit 1
: > "$DEST/credits.jsonl"
r() {  # r <out-name> <catalog-id> [macros...]
  local name=$1; local id=$2; shift 2
  node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/remix.mjs "$id" --id "$name" "$@" --format wav --dest "$DEST" >> "$DEST/credits.jsonl" 2>&1
  echo "" >> "$DEST/credits.jsonl"
}
rs() {  # rs <spec-file>
  node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/remix.mjs --spec "$1" --format wav --dest "$DEST" >> "$DEST/credits.jsonl" 2>&1
  echo "" >> "$DEST/credits.jsonl"
}
rs "$SPECS/wind-bed.json"
r gust-rock        wind-pushing-through-a-narrow-rock-slot-gust-front-arriving --space outdoor_open --size 0.7
r flag-ripple      jet-exhaust-ripples-loose-safety-flag --size 0.6
r arc-snap         electrical-arc-snap --punch 0.8 --size 0.6
r arc-loop         electrical-arc-loop --size 0.6
r arc-conduit      decommissioned-conduit-arc --punch 0.7
r blade-ignite     energy-blade-ignite --pitchShift=-5 --size 0.85 --punch 0.8
r petrol-flare     cinematic-petrol-flare-and-falling-cinders --size 0.85 --space outdoor_open --wetness 0.3
r charge-low       capacitor-charge-up --pitchShift=-7 --size 0.85 --speed 0.6
r spool-low        power-core-spool-up --pitchShift=-5 --size 0.8
r campfire         campfire-crackle-loop --size 0.7
r cairn-shift      stone-cairn-debris-shifted-under-load --size 0.6
r rock-pile        rock-pile-impact --size 0.9 --punch 0.85 --space outdoor_open --wetness 0.35
r cairn-give       stone-cairn-first-piece-gives-way --size 0.7
r supersonic-pass  arcade-supersonic-pass-camera-pass-and-tail --size 0.75
r rocket-pass      arcade-rocket-camera-pass-and-tail --size 0.7
r supersonic-depart arcade-supersonic-pass-open-air-departure --size 0.7
r steel-parry      steel-parry-and-release --punch 0.9 --space canyon_echo --wetness 0.35
r quarry           deep-quarry-explosion-rock-slap --space canyon_echo --size 0.9
r quarry-low       deep-quarry-explosion-rock-slap --space canyon_echo --size 1.0 --pitchShift=-5 --grit 0.3
r concussion       close-concussion-wave --size 0.95 --punch 0.9
r c4-front         cinematic-c4-pressure-front --size 0.95 --space canyon_echo --wetness 0.4
r thunder-roll     thunder-isolated-rolling-strike --size 0.85
r tower-debris     concrete-stair-tower-blast-followed-by-falling-debris --size 0.8 --space outdoor_open
r spark-shower     spark-shower-across-steel-grating --size 0.6
r hum-low          energy-blade-hum-loop --pitchShift=-12 --size 0.9
r forked-lightning forked-lightning-with-a-late-hill-return --size 0.8
r cairn-collapse   stone-cairn-progressive-collapse --size 0.8
r heavy-crunch     heavy-crunch-under-falling-weight --size 0.9 --punch 0.8
r glass-wall       glass-wall-collapse --size 0.6 --punch 0.9
r glass-window     window-glass-shatter --size 0.5
r alley-blast      close-alley-explosion-concrete-debris --size 0.95 --space canyon_echo --wetness 0.4
r sonic-boom       sonic-boom-doublet-over-open-water --size 0.9
r jet-rumble       jet-interior-takeoff-rumble --pitchShift=-4 --size 0.9
r glass-shower     explosion-through-plate-glass-shower --speed 0.6 --size 0.6 --space outdoor_open
r fragments        stone-cairn-fragments-land-below --distance 0.4 --size 0.6
r distant-debris   debris-falling-after-a-distant-blast --size 0.6
r blast-roll       distant-blast-roll --size 0.9 --space canyon_echo
echo done
