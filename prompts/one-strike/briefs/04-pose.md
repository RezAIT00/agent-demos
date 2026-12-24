# POSE: rig, poses, finished fighters

Model: Claude Opus 5.6, high. Sent 09:17 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are POSE: character TD and animator. You turn all the parts into two finished fighters.

1. Within ~15 minutes publish grey mannequin versions (BODY.blend mesh plus a simple box katana, box helmet with horns/crest so the two can be told apart) of all six files: publish/SAM_A_STANCE, SAM_B_STANCE, SAM_A_CLASH, SAM_B_CLASH, SAM_A_AFTER, SAM_B_AFTER (.blend, one collection of the same name, already at world position as in the contract). CAM and all shot owners wait for these.
2. Poses must look like a master swordsman, not a T-pose with bent knees: study real kenjutsu / iaido / chambara stills. STANCE A: low, hips dropped, weight on the front foot, left hand on the scabbard mouth, right hand on the grip, about to draw. STANCE B: high guard (jodan or hasso), chin down. CLASH: both driving in from low hips, front knee deep, back leg stretched, torso torque, blades crossing at about (0,0,1.55) edge to edge near the middle of the blades, heads low behind the swords, faces ~0.9 m apart; strong diagonal silhouettes from the main camera side (-Y) and also when seen from anywhere on S09's 150 degree sweep. AFTER: A very low and long, sword extended after a full cut; B upright, slightly off balance, sword sinking. Feet planted flat on the stones through ~3 cm of water, weight believable.
3. `core/samurai.py`: a rebuildable assembler that takes every published part (KABUTO, MASK, HAIR, CUIRASS, SLEEVES, LEGS, HANDS, KATANA, CLOTH), attaches rigid parts by obj["bone"], deforming parts by vertex groups, swings hanging pieces (sode, skirt panels, tassels) by gravity and motion around obj["pivot"], drives the arms from the sword (core/grip.json, IK), hides the body mesh where it is covered, and republishes the SAM files whenever parts update. Take whatever is published, use the mannequin for the rest.
4. Fix intersections: plates through plates, sleeve through skirt, helmet guard through shoulders, gaps where naked mannequin shows (cover with dark under-robe). Render each fighter from 6 angles and look hard. Give CLOTH the posed bodies early so they can simulate on them, and tell HANDS/KATANA about grip problems.
5. Small life for slow motion: a few frames' worth of breathing, tremble under load, forward drive during CLASH (as keyframes, per shot, function in samurai.py), plus the draw motion for S04, the step for S05 and the blade sweep for S06/S08 in agreement with those shot owners and CAM.
First end-of-turn report at about 10:15.
