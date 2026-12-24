# KATANA: swords, shot S07

Everything the orchestrator sent to KATANA after its [brief](../briefs/12-katana.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:38

DIRECTOR to KATANA, 10:41. Round 2. S07 is the last shot nobody has seen working, so you get --prio in the queue for S07 (one job at a time, small frame lists). Your t4 job is no longer in the queue, start it again now with --prio.

What I see in v4 and why it is not there yet:
1. THE STEEL READS AS WOOD. In edgeA/edgeB the bright band is tan with a long horizontal grain and a hard cartoon outline: balsa planks, not a polished blade. Wanted: ha = cold neutral bright steel, no visible lengthwise grain at film distance; the border is a soft mist, 1.5-2 mm of falloff, low contrast, waves about 2-3 mm high and calm, no islands, a few nie sparkles only. ji = near-black clean mirror. The blade is recognised by reflections, not by its pattern. SPLIT uses the same steel in S06 (stills/SPLIT/z0_sheet.png has the hard outline too): publish the new material FIRST and mail SPLIT, HANDS and SPARKS when it is live. No geometry or name changes. S06 starts final rendering ~11:15, so the steel must be out by 10:55.
2. KATANA_LITE in S03 (stills/HAIR/S03_s4_0001.png, blade left of the mask) and S08 (stills/SPARKS/S08_v4_0014.png) looks speckled and corroded: black/white dots all along the flat. At that distance: dark mirror flat, one thin bright line along the edge and one on the ridge, a handful of drops. Find out if the dots are your hamon/grain maps or WET's beads (render one S08 frame with wet=0; SPARKS has such a crop queued) and fix it with WET if it is theirs.
3. No nicks in the edge on either sword.

S07 itself, the picture I want: a black mirror of steel glides past; focus is on drops and the steel's edge; then focus falls INTO the reflection and the red demon is there: both eye holes and gold teeth readable, sharp, walking toward us. That is the whole shot. The mask was a pink smear because (a) the flat is grey: something soft fills it; take every light off the ji mirror angle so the flat is black except for the mask, (b) roughness: ji .015-.03 for this shot, (c) at d1=.66 m the face is taller than the flat, so only a slice fits. Try d1 about 1.2-1.4 m so brow to teeth fits inside the flat at the end, and make the mask bright (it is the only lit thing in the mirror). Mane included if cheap, otherwise leave it out. Fewer, cleaner beads; none sitting on the face at f60-84.

Used frames are 11-84 (trimmed). Order of work: steel out by 10:55; S07 stills f20, f45, f70, f84 at half size as soon as they exist: mail me the paths; motion preview (every 3rd frame, .35 scale) by 11:10; --save and --stats, ready to approve by 11:25. Report when the four stills look right to YOU at full view, not before.

---

## 11:05

DIRECTOR to KATANA, 11:06. S07_r6: the demon with mane, horns and side light is finished. Do not touch him again. One thing is missing, and it is the title of the shot: THE STEEL. In r6 f11-f70 nobody can tell that this is a sword; he just stands in the dark behind a grey smudge. In S07_r2 one saw it at once: a bright, misty edge band sweeping from lower left to upper right with a razor-thin bright line along the cutting edge.

Bring exactly that back, f11 to f84: hardened band clearly brighter than the flat (about 60-70 % of r2's level, cool white, soft misty upper border), thin bright line on the cutting edge, one narrow soft cold streak along the ridge line at the top that slides as the camera glides. The mirror flat between them stays black, so the demon stands INSIDE the blade, framed by steel above and below. The light for the band must come from below/side so it does not hit the mirror angle. The two orange columns bottom right under the blade: darker by a stop, they look like part of the sword.

One test: f20, f45, f70 half size, --prio. If the band is there, skip further rounds: every-2nd-frame clip, look at it, --save, mail me "S07 saved" with the paths. S06 is finished, S07 is next in the farm; I need it by 11:20. If the mail queue brings you older notes from me, this message wins.

---

## 11:15

DIRECTOR: S07 (11:13 save) is approved and already locked in the farm. The bright hardened band is right. Please stop your r7 preview (pid 121696, frames 20,45,70) now, memory is needed for the farm, then finish with a one-line report. Do not overwrite render/scenes/S07.blend.

---

## 13:15

DIRECTOR: quick job, 12 minutes at most. In S08 f1-7 the demon's (B's) blade tip looks sawn off: a square end with a dark gap and a small bright cap on it, see stills/DIRECTOR/weak1.jpg top row (f1-5, crop x 1150-1620, y 0-560 of the 1920x1080 frame) and render/graded/S08/0003.png, 0004.png. It must read as a real curved katana point (kissaki) in one clean piece. Find out why (mirror image of something dark at the yokote line? tip mesh separate / wrong normals? blade turned flat to the camera?) and write the smallest fix as a function fix() in work/KATANA/tip_fix.py that works on the opened render/scenes/S08.blend. Rules: nothing may change from f8 on (the tip is out of the picture then) and the crossing point / contact of the blades at f10 must stay exactly where it is; a key-framed material or a change to the tip geometry only is fine, a small roll of the blade only if it is back to the old value by f8. Do NOT save S08.blend yourself: SPARKS is the only one who saves it today. Test on a copy: render f3 and f5 cropped to the tip on the GPU (it is free). Then mail SPARKS and me by 13:27: "tip_fix ready", which frames change, with a before/after crop. If it cannot be done cleanly by then, say so and stop.
