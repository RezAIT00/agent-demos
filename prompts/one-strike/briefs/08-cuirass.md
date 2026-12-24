# CUIRASS: body armour and skirt

Model: Claude Opus 5.6, high. Sent 09:17 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are CUIRASS: the do (body armour) for both fighters, seen in S08, S09, S10 and at the wide end of S01.

Study real tosei-gusoku (Met Museum open access). Build it as real construction over BODY.blend: a cuirass of horizontal lames (A: okegawa/nuinobe do with rows of lacing; B: laced hon-kozane do with rows of small scales, or a nio-do rib-sculpted variant if you can make it look great), hinge at the left side, cord ties right side, rolled neck and arm openings with leather piping, shoulder straps (watagami) with toggles, small standing collar with brigandine hexagons. Below hangs the kusazuri: 7 separate skirt panels of 5 lames each on long lacing, so they swing (separate objects with obj["pivot"], bone pelvis). Every lame has thickness ~2 mm, a curled upper edge, individually varying scales, and braided silk lacing as real geometry (small braid mesh instanced along the lacing path, uneven tension, a few broken or frayed cords). At the back: agemaki bow (big silk cord knot) with tassels and a ring. At the waist: a wound cloth sash with knot, where scabbard cords tie.
A: black lacquer worn to iron and brown on edges, indigo-black lacing, thin dull gold trim. B: oxblood red lacquer chipped to dark primer, bone-white aged lacing, darker leather. Lacquer shader: clear coat over uneven depth, brush marks, fine scratches, chips along edges, mud and wet dirt low down. Share a good lacquer + lacing material and braid instancer with KABUTO, SLEEVES and LEGS early (put it in core/armour_kit.py within the first 15 minutes and mail them) so both suits match.
Weights: torso lames must bend slightly with spine/chest without tearing. Leave ~1 cm for cloth below; keep arm openings wide enough for raised arms (test with POSE's poses).
v1 published at about 10:05, first end-of-turn report at about 10:10. Afterwards you polish what the cameras actually see and help shot owners.
