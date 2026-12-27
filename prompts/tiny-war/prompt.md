# Tiny War: the orchestrator's prompt

This is everything the team was given before the build started: one contract, one set of common rules, one role per agent and one launch message per agent. One orchestrator and four builders (Claude Opus 5.6) and one sound agent (GPT-6.3 Astra) then made the film in one shared folder.

The film changed three times after this was written. The biggest change: **the cat is gone**, and a robot vacuum is the final opponent. The three change requests are in [follow-ups.md](follow-ups.md). Where they differ from this page, they win.

The wording is the original, with small edits: local paths are placeholders, private setup details are removed, and the owner's standing rules for Blender videos are shortened.

Placeholders: `{{FOLDER}}` is the project folder, `{{BLENDER}}` the Blender 5.2 program, `{{FFMPEG_DIR}}` the folder with ffmpeg and ffprobe, `{{DELIVERY_FOLDER}}` where the finished film goes, `{{EARLIER_CAT_FILM}}` an earlier film with a cat rig (not needed any more), and `{{OPUS_PROVIDER}}` and `{{ASTRA_PROVIDER}}` the accounts the agents run on. `ref/one-strike/` holds the scripts of [One Strike](../one-strike/).

**Bring your own photo.** `ref/photo.png` is a photo of a private home, so it isn't here. The camera numbers in section 8 and the list of furniture belong to that photo. These files were also made before the start and aren't included: `core/film.json` (the frame numbers from section 9), `core/landmarks.json` (where things stand in the room), `ref/blockout.blend` (a grey model of the room), and the small tools for the queue, the mail and free textures. Have the orchestrator make its own first.

- [Part 1: the contract](#part-1-the-contract)
- [Part 2: common rules](#part-2-common-rules)
- [Part 3: the roles](#part-3-the-roles)
- [Part 4: the launch messages](#part-4-the-launch-messages)

---

# Part 1: the contract

## TINY WAR: the contract

**Eighty seconds. One real living room. The biggest fight ever filmed, between two stickmen the length of a finger.**

When the camera is close, it is a 300-million-dollar war film: mountains break, storms rise, a god wakes up. When the camera pulls back, it is a phone video of two bits of wire feebly slapping each other on a coffee table, and nothing has happened at all. Then it dives back in, and it's a war again.

The room is a real living room, rebuilt from one photo so exactly that its owner should think it *is* the photo.

This contract outranks every other file. If two files disagree, this one wins. If this contract and the picture disagree about what is exciting, the picture wins: ORCH may change any beat for something stronger, never for something easier.

---

### 1. The three promises

1. **"That's a photo of my house."** Every REAL shot must pass as phone footage of the actual room. Not "good CG". Footage.
2. **"What am I even watching."** Every EPIC shot must make a stranger stop breathing. It is still photographed, not drawn: real light, real dust, real wood, real cloth, at an impossible scale.
3. **"Oh no."** Every pull-back must make a stranger laugh within one second, with the sound off, and then again with the sound on.

A shot that keeps none of these three promises is cut or rebuilt. There is no filler in this film.

### 2. Format

1080x1350 (4:5), 24 fps, frames **1–1920**, 80.000 s. Blender 5.2.1 Cycles, OptiX, one RTX 5090. H.264 yuv420p + AAC. No words, titles, captions, logos, real brands or watermark. No people. No blood.

120 BPM: 12 frames a beat, 48 frames a bar, 40 bars. Every cut sits on a 6-frame grid. `core/film.json` is the only truth for time. **All files, all animation and all sound use global film frames 1–1920.**

### 3. THE LAWS (they outrank everything except the machine rules)

1. **Two worlds, one place.** EPIC (E) and REAL (R) happen at the same spot on the same object, at the same instant, in the same pose. The place is true. The power is imagined. In E the damage is colossal. In R there is no damage.
2. **Something new every 1.5 seconds.** A new event, place, scale, weapon, angle or joke. "They fight some more" is not an event.
3. **Never repeat a trick.** Every hit type, every camera move and every joke is used once. If two pull-backs get the same laugh, one of them has to go.
4. **It only goes up.** Each act is bigger than the one before: fists → mountains → hurricane → meteors → lightning → supersonic → arena → fire → god. Nothing resets, except in R, where everything always has.
5. **One idea per frame.** A stranger on a phone understands the picture in a third of a second: one silhouette, one direction, one light. Then the detail rewards the pause. Busy mush is a failure, however detailed.
6. **The 80-tile test.** One frame per second, 80 tiles, each 216 px wide. Every E tile must work alone as a film poster. Every R tile must work alone as a joke or a photo. A tile under 8/10 is a must-fix.
7. **The mute test and the blindfold test.** The film must be exciting and funny without sound. The sound must be exciting and funny without the film.
8. **Stop dead.** When we cut to R, *everything* epic stops within two frames: music, wind, slow motion, colour, dust. Silence is the punchline's best friend. R never winks: no comedy music, no mugging, no bouncing. The phone just happens to be there.
9. **Every frame stands alone.** All motion is a pure function of the global frame number, so any frame can be rendered by itself, in any order. No live simulations, no caches that need playing through, no frame handlers.
10. **The cat is never hurt.** Nothing ever strikes her except one gentle "boop". She is calm, warm and slightly bored throughout.

### 4. How to make 7 centimetres look like 7 storeys (read this twice)

This is the technical heart of the film. Get it wrong and E looks like a cute macro video.

**Shallow focus makes things look SMALL. Deep focus makes things look HUGE.** A blurry background at close range is exactly how our eyes know that something is tiny. So:

| | EPIC (E) | REAL (R) |
|---|---|---|
| Pretend size | A fighter is 1.8 m tall: **1 cm of real room = 25 cm of film world** | A fighter is 7 cm |
| Lens | 14–35 mm, camera at the fighters' knee or eye height, 3–40 cm away | Phone: 29.3 mm on 36 mm (the solved photo lens). 2x at most |
| Focus | Focus as a cinema camera would have on 1.8 m people: roughly **f/45–f/90 in Blender units**. Foreground softness only as an accent. True macro blur is allowed only *inside* a pull-out, as the clue that gives the size away | Everything sharp, like a phone in daylight |
| Air | Real distance needs air: haze, dust and light shafts that thicken over 0.3–3 m, so a pumpkin 25 cm away looks like a mountain 6 km off | Clear daylight. A few dust motes in the sunbeam |
| Time | Things look big when they fall slowly. Base rate **1/5 of real speed**, slower for giants (the cat 1/8), ramps up to real speed for blows | Real speed, always. Small things fall fast and light |
| Shutter | 180° | Short, about 1/250 s: crisp, slightly nervous |
| Particles | Fine, many, layered: dust, fibres, chips the size of boulders | None |
| Light | The room's own sun, turned into theatre: hard back light, long shadows, slabs of light through the blinds. Each act has its own palette | Soft bright daylight, exactly the photo |
| Colour | Rich, dense, graded, deep blacks that still hold detail | Phone: slightly flat, slightly cool shadows, honest white walls |
| Camera | Crane, orbit, chase, whip. Heavy, confident, never random shake. Shake only as the answer to a hit | Hand-held by a person standing still: 1–3 px of slow drift, tiny breathing, a small late reframe |
| Sound | A full film mix | A quiet room. Fan. One tiny honest sound |

**You must recognise the object twice.** The black mountain is clearly the pumpkin once you know. The rotor storm is clearly the ceiling fan. E is never a different set; it is this room, seen by an ant with a fever.

**Detail at scale.** At 4 cm wide, one pixel is 0.04 mm. A normal texture is mush there. Every place where E goes close has an **arena patch**: real micro-geometry and dense maps for that spot (wood pores and lacquer scratches, woven rug cords with stray fibres, corduroy pile, cardboard flutes, moulding lines in the plastic). No E ground may be a flat textured plane.

### 5. The pull-out and the dive (the film's signature)

This is what people will share. It must feel like one lens, not an edit.

- **One continuous camera path** runs through the swap from E to R. The distance to the fighters changes exponentially (10x to 40x in 6–10 frames), the lens slides smoothly, and the fighters stay within 4 % of the same screen position the whole way. The eye never has to search.
- **Both worlds render the same path.** E and R each render at least 5 frames past the swap frame on both sides. The switch happens on the fastest, most motion-blurred frame. Matching there: pose, position, facing, sun direction, average brightness within 15 %.
- **The epic dies in flight:** dust, sparks and grade are gone within the swap, not faded out politely.
- **Landing:** the camera overshoots by 2–4 %, settles in 5 frames, and the phone's exposure takes 5 frames to adjust (starts about a third of a stop too bright). Then it is absolutely ordinary.
- **Then wait.** 6–10 frames of nothing before the tiny sound. The pause is the joke.
- **The dive** is the reverse, faster (6–8 frames), and lands *inside* a move that is already happening.
- **Smash cuts** (B02, C06, F03) are hard cuts on the exact frame of contact.
- At least **8 of the 11 returns to R must be real continuous pull-outs.** No fake digital zoom, no cross-dissolve, no white flash to hide the swap.

Every transition is checked frame by frame, X−6 … X+6, as a strip.

### 6. The fighters

Two stickmen. Not cartoons on top of the picture: **real objects** that somebody could have bent out of wire and that a phone could film.

- **7 cm tall.** Body and limbs: one 3.2 mm steel wire in worn matte-black rubber enamel, slightly uneven, with real bends at elbows and knees and a twist where the arms meet the spine. Head: a solid black ball, 15 mm, a hair off round. Hands and feet: the wire end wound tightly on itself, so a fist is a real little 5 mm knuckle of coil and a pointing finger is the uncoiled tip.
- **No face.** All acting is in the angle of the head, the spine and the timing.
- **RED** wears a scarf of red embroidery thread. **BLUE** wears one of blue thread. That is how we tell them apart, at every size. In E the scarves are hero capes: long, heavy, torn, streaming. In R they are 4 cm of limp thread.
- They must read as "stickman" from the outline alone, on every background. Dark on dark needs a rim light.
- **RED** is a show-off: big wind-ups, dramatic landings, always poses a moment too long. **BLUE** is stubborn and practical: short moves, dirty tricks, tires first. They have done this many times.
- In E they get scarred as the film goes on: enamel scraped to bright steel, frayed scarves, dust. In R they are as good as new every time.
- **The fight is good.** Real martial arts, readable from the outline: anticipation, contact, follow-through. Weight in the hips. Every hit lands, on a known frame, and stops time for 2–4 frames. Each exchange has an idea ("he uses the scarf", "he uses the edge"), and someone always wins it.
- **The R version is the same beat, done badly.** Weak wrists, closed-eye windmill slaps, stumbling. Never a parody dance: they are trying as hard as they can.

### 7. The cat

The white short-haired cat from the photo: slim, big pink ears, pink nose, warm amber eyes, long tail.

In the first wide shot she is where she is in the photo. **In every R shot she is closer.** Nobody mentions it. Attentive viewers will scream.

| Shot | Where she is |
|---|---|
| A05 | On the cat tree, lying upright, exactly as in the photo |
| A10 | Same pad, but now sitting bolt upright, staring straight at the lens |
| B05 | (Looking up at the fan: a corner of the frame shows two white ear tips) |
| C03 | The pad is empty and still rocking slightly |
| C06 | Two ears and two eyes behind the back of the sofa |
| D02 | A white tail slides out of the frame, unhurried |
| D05 | A huge soft white shape sits down behind the cloudy plastic |
| D06 | Something white, enormous and soft tips the arena over |
| F03 | Her shadow |
| G01 → | God |

### 8. The room

The reference photo is `ref/photo.png`. Crops: `ref/crops/`. A measured block-out of the whole room with every object at its place and size: `ref/blockout.blend` (metres, Z up). `ref/match_check.jpg` shows how closely it already lines up. Coordinates: `core/landmarks.json`; object boxes: `ref/items_bbox.json`.

**The photo camera is solved.** Position (0, 0, 1.467), quaternion wxyz (0.788721, 0.57597, 0.12156, 0.177202), 29.3238 mm on a 36 mm sensor, fit HORIZONTAL. At 1086x1448 it matches the photo; at our 1080x1350 it is the same picture with a little less top and bottom. **The film's first wide shot (A05) and its last (G08) use exactly this camera.**

What has to be there, as in the photo:

- **Shell:** white walls with faint roller texture, flat white ceiling (2.97 m), recessed lamps, air vents, white skirting, light switch, medium-brown wood-look plank floor with a worn satin sheen.
- **Left wall:** four windows with white slatted blinds, sheer white curtains in front of the first ones, blown out by daylight and still showing the slats; peach curtains on a brushed-metal rod with ball ends; white door with a frosted, blue-white glass panel and a steel lever.
- **Back wall:** slate-blue floor-length curtain on a rod, in deep soft folds.
- **Ceiling fan:** black, three long blades, white frosted light underneath.
- **Sofa:** light warm-grey woven L-shaped sectional with piping, plump, creased, slightly crooked cushions, one back cushion missing in the back run, ottoman end at the front left. On it: white knitted **ghost pillow** with black felt eyes; navy **corduroy pillows** with concentric curved ribs; a slate velvet pillow; a cream knotted cushion; a cream pillow with stitched black cats and one orange pumpkin.
- **Coffee table:** round, light maple, thick edge, crossed base, 1.15 m. On it: round black tray; a blue box on a brown box with a black **remote** on top; a stack of round striped wooden **coasters**; a white game controller; a tall glass jar with a wooden lid and a skull-and-branch print; a glossy ribbed **black pumpkin**; a black cat figurine with an orange top; a small glass jar of amber with a grey lid.
- **On the rug:** the cardboard **cat tunnel** printed like a log, with a round hole; the big cloudy **plastic bin**.
- **Rug:** flat-woven, cream with broad diagonal bands of mustard, mocha and slate blue, fine ribs, some bands with raised cords.
- **Two sling chairs:** black square-tube frames, cream canvas pads, grey-blue velvet pillows.
- **Back of the room:** long wooden dining table on black U-legs, grey velvet shell chairs, two cardboard boxes; the **cat tree** (thick charcoal trunk, dark woven baskets, cream flower cushions, hanging rattan toys); the edge of a steel fridge; a hard strip of sun on the floor at the right.
- **Light:** late-morning sun from the front left through the blinds: thin sun stripes over the sofa seat and back, warm patches on the table, long glow on the floor near the cat tree.

**It must be a real 3D room.** No photo as a backdrop, no projecting the photo onto geometry, no image or video generator anywhere in the picture. The photo is for measuring, for colour, and for redrawing patterns that belong to the room (rug bands, printed pillow). The brand name on the blue box is replaced by our own wordless design. Life belongs in the picture: cable, crumbs, creases, a slightly crooked rug.

**The photo gate.** Render from the photo camera, put it next to the photo and blink between them. Score each of twelve zones out of 10: shell and ceiling; windows, blinds and sheers; peach curtains and door; blue curtain; fan; sofa; pillows; table and its props; rug and floor; sling chairs; dining corner; cat tree and cat. Then light and colour as a thirteenth. **Every zone ≥ 8, average ≥ 8.5**, scored by ORCH, not by the builder.

### 9. The film, beat by beat

Times and frames: `core/film.json`. Improve any beat if you have something stronger. Never weaken or drop one. Quotes in R shots are sounds, not words.

#### Act 1: THE MESA (the coffee table) · 0:00–0:19 · honey gold, black lacquer, amber

**A01 THE FIST · E · 1–30.** *Frame 1 is the thumbnail.* Two coiled steel fists have met in the exact centre of the frame, one frame ago. The sun is behind them. A white-gold ring of force has just left the knuckles. Behind: a ribbed black mountain (the pumpkin) and a tower of glowing amber (the jar), in golden haze. Time is almost frozen; then the ring rolls outward over the plain of wood and peels the dust off it like a tablecloth.

**A02 THE EXCHANGE · E · 31–72.** Speed slams in. Eight blows in 42 frames: jab, parry, elbow, low sweep, he jumps it, knee, scarf-grab, headbutt. The camera circles half way round them at knee height, and every contact throws one hard flash of light across the grain and stops the world for two frames.

**A03 THE LEAP · E · 73–96.** Both back off, dig in, run. Boards crack under each step. They leap at each other from both edges of the frame, fists back, scarves like banners, the sun going out behind them. The orchestra climbs to the biggest chord you have ever heard, and …

**A04 THE TRUTH · R · 97–132.** *Pull-out.* A coffee table on a quiet morning. Two little wire men flap their hands at each other with their heads turned away. **"pap. pap-pap. pap."** The fan isn't even on.

**A05 THE SPECKS · R · 133–156.** *Second pull-out, straight out of the first.* The whole living room, from the photo camera. **This frame is the reference photo.** Somewhere on the table: two specks. "pap." On the cat tree, the cat looks the other way. *Joke: it can always get smaller.*

**A06 THE TRENCH · E · 157–192.** *Dive.* The same limp slap lands like artillery. BLUE is blown backward across the golden plain, on both feet and one hand, ploughing a trench; curls of wood as tall as he is peel up on both sides. He stops with his heels over the edge of the world. The camera swings over his shoulder and looks down: the rug, far below, like farmland from a plane, with clouds in between.

**A07 MILLSTONES · E · 193–240.** RED kicks a tower of striped wooden discs, each as big as a house (the coasters). They topple, land on their rims and roll. BLUE runs *on top of* them, disc to disc, against the roll. RED grabs one by the rim, spins twice and lets go.

**A08 BULLET TIME · E · 241–276.** *Same move.* The disc comes at the lens. Time stops. The camera slides under it and round BLUE, who is bent backward beneath the edge; every ring and burn mark of the wood drifts past; he draws one finger along its underside and leaves a line of sparks. Time returns. The disc leaves with a roar.

**A09 BLACK MOUNTAIN · E · 277–312.** BLUE's kick sends RED through the black mountain: in through one rib, out through the third. It holds for a moment. Then the cracks run, and a kilometre of black glass comes down, straight at us.

**A10 TOK · R · 313–354.** *Pull-out.* RED has tripped and is sitting against a pumpkin. The pumpkin rocks once. **"tok."** One coaster spins down on its edge, "wobwobwobwob", and lies flat. BLUE has his hands on his knees and holds up one finger: *wait*. *Joke: out of breath.*

**A11 THE TOWER · E · 355–396.** *Dive.* A blue skyscraper with a brown one under it (the box). BLUE runs straight up its face, the camera glued to his heels, the horizon tipping over, sun flashing in the edge. He leaves the roof, hangs in front of the sun, and turns over.

**A12 THE ELBOW · E · 397–420.** He comes down like a bomb, a cone of vapour round his elbow. RED rolls away. The elbow hits a black dome as big as a house. It sinks, slowly, like a lift. Red light wells up round it. **Click**, like the door of a bank vault. (He has landed on the remote.)

**A13 THE MACHINE WAKES · E · 421–456.** Hush. Dust hangs. They both look up. In the sky, a black machine the size of a city groans, and starts to turn. Its shadow crosses the plain. And again. And again, faster.

#### Act 2: THE HURRICANE (the ceiling fan) · 0:19–0:30 · storm brown, slabs of gold light

**B01 THE WALL OF WIND · E · 457–480.** A wall of dust as high as the sky crosses the plain and hits them. They lean into it, scarves straight out behind, feet scraping. Crumbs like cars tumble past.

**B02 GENTLE BREEZE · R · 481–498.** *Smash cut.* Nothing is moving at all. Two wire men lean at 45 degrees into no wind whatsoever. One thread of one scarf lifts by two millimetres. *Joke: mimes. Eighteen frames, no pause, out.*

**B03 THE SPIRAL · E · 499–618. Showpiece.** *One unbroken five-second move.* The ground lets go. They rise inside a tornado and fight their way up it: coaster to coaster, along the underside of a crumb the size of a bus, off a ball of cat fluff, round each other on two knotted scarves. The room turns behind them like a planet. The light through the blinds has become golden walls, and they burst through one after another: dark, gold, dark, gold. A hit on every beat. At the top: the blades.

**B04 THE ROTOR · E · 619–666.** *Same move.* They land running on a black runway going at the speed of sound, the world a smear behind it. Duel at the leading edge. RED slides off the end and hangs over the whole world by four coils of wire.

**B05 LOWEST SETTING · R · 667–726.** *Pull-out.* The ceiling fan is on its lowest setting. **"whum … whum … tick."** Two wire men lie flat on one blade and hold on. As they come past, one gives the other a tired slap. The blade leaves the frame. Empty blade. Empty blade. They come round again; now one hangs by his hands. He lets go. *Joke: the merry-go-round, and having to wait for it.*

#### Act 3: THE SOFT MOUNTAINS (the sofa) · 0:30–0:42 · pearl grey, then violet black and white fire

**C01 RE-ENTRY · E · 727–780.** They fall out of the sky like two capsules, wrapped in fire, trading blows, spinning round each other. Below: a grey mountain range with stitched ridges, stripes of sun, and a white ghost the size of a cathedral, watching.

**C02 IMPACT · E · 781–822.** The mountains are an ocean. Fabric goes down in a crater and comes back as a tsunami: a ring wave of upholstery, piping snapping like bridge cables, cushions riding up like icebergs, a column of fluff into the sun.

**C03 PFF · R · 823–870.** *Pull-out.* **"pff."** They lie one centimetre deep in a sofa cushion. Nothing. They raise their heads and look at each other. Behind them, the ghost pillow begins to tip over. It takes its time. It covers them. **"fmp."** (The cat tree in the background is empty.) *Joke: the very slow pillow.*

**C04 THE CHARGE · E · 871–918.** *Dive under the ghost and out onto a canyon of black-blue velvet ridges, curved like an amphitheatre (the corduroy pillow).* RED drags one foot along a ridge. Sparks crawl after it. All around him the fibres stand up like a forest. Loose threads rise. The sky goes violet, then black. He is drinking the light.

**C05 THE FINGER · E · 919–966.** Bolt after bolt walks along the ridges after BLUE, who runs along the crests. Everything RED has goes into one arm, one hand, one fingertip. BLUE turns and points back. Two fingers, as on the most famous ceiling in the world, with a gap between them, and in the gap a star is being born.

**C06 TZT · R · 967–1002.** *Smash cut, on the spark.* **"tzt."** A two-millimetre static shock. Both jump and shake their hands. BLUE's scarf is now stuck to his head. *Joke: ow.* (Two ears behind the sofa.)

#### Act 4: THE PLAINS (rug, tunnel, bin) · 0:42–0:56 · huge clean colour, then ice and sun

**D01 SUPERSONIC · E · 1003–1062.** Off the cliff, down onto the painted plains, already running. Mustard, mocha, slate: a stripe a second. Fists and vapour cones. The woven rows rip up behind them like wheat behind a jet. Black steel bridges (the chair) flash overhead. The camera flies one centimetre above the ground between them.

**D02 THE LONG ROAD · R · 1063–1116.** *Pull-out, straight up.* Seen from standing height: two specks running with all their strength. **"tikitikitikitiki."** They have crossed four centimetres of rug. One stops, hands on knees. The other notices, comes back, and waits for him. They run on. (A white tail leaves the frame.) *Joke: distance.*

**D03 THE TUNNEL · E · 1117–1188.** *Dive, into the mouth of a hollow tree the size of a train tunnel (the cardboard log).* They run up the wall, over the ceiling and round again, fighting across the middle, and the whole trunk starts to roll with them. Ribbed walls, shafts of light through the holes, floor and roof trading places. It comes apart behind them. They leave through the round mouth in a ring of burning dust.

**D04 CRYSTAL COLOSSEUM · E · 1189–1260. Showpiece.** *Same move, over the rim.* A round hall of ice, thirty storeys high, full of sun (the plastic bin). Every wall holds their reflections: an army of a hundred REDs against a hundred BLUEs. They run up opposite sides, round and round, and jump. A hundred pairs of fighters fly at each other. They meet in the middle. Every reflection shatters at once, and we drift through the splinters, and each one still has a tiny fight in it.

**D05 SQUEAK · R · 1261–1314.** *Pull-out, through the plastic.* Two wire men in the bottom of a bin. One climbs the wall. **"sqeeeeeeak … tup."** The other makes a step with his hands. One stands on the other's head. They are not even half way up. **"sqeeeak, tup-tup."** Behind the cloudy plastic, a very large, soft, white shape sits down. *Joke: teamwork.*

**D06 THE FALL · E · 1315–1350.** *Dive.* Something soft and gigantic touches the arena. The horizon goes. The whole hall tips over with them inside; they surf down the ice on a wave of light and shoot out over the plain.

#### Act 5: FIRE (the open rug) · 0:56–1:03 · night, ember orange, one white blade

**F01 THE TORCH · E · 1351–1386.** *Same move.* RED heaves up a tree trunk with a red crown (a match) and drags it along the ground at a run. The ground answers. A sun is born on the end of the trunk. BLUE pulls a white spear out of the earth (a toothpick). They charge.

**F02 THE YO-YO · E/R · 1387–1482. Showpiece. The heart of the film.** One sword fight, one set of moves, and the camera cannot make up its mind. Epic, pathetic, epic, pathetic, each hit on a cut, faster and faster: 16, 12, 12, 10, 9, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1 frames. In E, a burning blade as long as a street draws circles of fire and the white spear throws sparks like rain. In R, two wire men are poking a match and a toothpick at each other on a rug. **"tik. tok. tik."** Same positions, same directions, same screen position, to the pixel. The orchestra plays the theme; in R the *same bar* continues on a toy piano. At the end the two worlds are one flickering picture.
*Safety: over the whole yo-yo, the average brightness of E and R frames stays within 10 % of each other, so it flips but never strobes.*

**F03 PFFT · R · 1483–1518.** *Smash cut.* The match goes out. **"pfft."** A thread of smoke. They both look at it. RED shakes it. A shadow slides over them, over the match, over the whole rug. They look up. *Joke, then not a joke.*

#### Act 6: THE GOD (the cat) · 1:03–1:20 · black sky, white mountain, two gold moons

**G01 TWO MOONS · E · 1519–1578. Showpiece.** Darkness and a warm wind that comes and goes. It is breathing. The camera climbs a white cliff, up through a forest of pale hair, and keeps climbing. Two amber moons open in the dark. The slits widen into black holes, and in each, tiny and perfectly sharp, stand two stickmen.

**G02 MRRP · R · 1579–1608.** *Pull-out.* The cat tilts her head. **"mrrp?"** One slow blink. *Joke: she's lovely.*

**G03 THE METEOR PAW · E · 1609–1656.** *Dive.* A paw comes through the clouds like the end of the world, pink pads first. The ground wave throws the coloured plains up like a flag. They escape between the toes, while claws slide out beside them like ivory towers.

**G04 THE CLIMB · E · 1657–1728.** They look at each other. For the first time, they stand back to back. Then up: along the foreleg, through a birch forest of white hair with light bursting between the trunks, while a tail crosses the sky like a comet. Whisker to whisker, each one a steel cable that rings. RED throws BLUE. BLUE pulls RED after him by the scarf.

**G05 EVERYTHING · E · 1729–1770. Showpiece.** *Same move.* The two scarves tie themselves into one. The wind comes back. The lightning comes back. The fire comes back. Everything this film has done spirals into two fists side by side. All the light in the room goes into them. They fly at a face as big as the sky. On the last six frames, picture and sound hold their breath.

**G06 CONTACT · E · 1771–1776.** Six frames of total silence and the strongest single image in the film.

**G07 BOOP · R · 1777–1824.** *Pull-out.* Two small wire fists have touched a pink nose. **"boop."** She goes cross-eyed. Sniffs. **"tchi!"** Both sail fifteen centimetres backward and land sitting down. *Joke: the whole film.*

**G08 THE WINNER · R · 1825–1908.** She gets up, turns, and lies down on them. **"fumpf."** Purring. The camera drifts back, and back, until it stands exactly where the photo was taken. A lovely, quiet room. Everything is fine: one coaster on its side, one fan on low, one tipped pillow, one tipped bin, one burnt match. From under the white fur, two tiny arms come out, a red thread on one, a blue thread on the other. **"pap." … "pap." … "pap-pap."**

**G09 AGAIN · R → · 1909–1920.** The two little fists pull back. The camera throws itself at them, and the sound rises like the world is ending. Frame 1920 is one frame before contact. Frame 1 is the contact. **It loops.**

### 10. Safety and taste

- **Flashing:** never more than three full-frame brightness jumps in any second, including the lightning (C05) and the yo-yo. Light bolts from the side and let the ridges carry it. `tools/flash.py` (ORCH) measures this on every assembled preview, and a failure blocks the shot.
- Fire stays on the match. No gore. The cat is happy.
- All of it is our own design. No shot, character, tune or sound that belongs to an existing film or game.

### 11. Team

| Name | Who | Owns |
|---|---|---|
| **ORCH** | orchestrator, Claude Opus 5.6 | The film. Pipeline, cameras, all transitions, animatic, edit, grade, reviews, approvals, render farm, delivery |
| **SET** | builder 1, Claude Opus 5.6 | The room, the photo match, light and look of both worlds, every arena patch |
| **FIGHT** | builder 2, Claude Opus 5.6 | RED and BLUE: models, rig, scarves, all choreography and acting, `core/events.json`, everything they hold or throw |
| **BEAST** | builder 3, Claude Opus 5.6 | The cat, and everything soft: cushions, pillows, the ghost, cloth waves, rug fibres in motion |
| **MAYHEM** | builder 4, Claude Opus 5.6 | Everything that breaks, burns, flies, flashes or blows: destruction, dust, wind, fire, lightning, force waves, ice, smoke |
| **SOUND** | GPT-6.3 Astra | Every sound and all music |

ORCH starts exactly these five agents and no others. Nobody else starts any agent.

### 12. Files and interfaces (what lets six people work at once)

Root: `{{FOLDER}}\`. Blender units are real metres, Z up, floor z = 0, origin under the photo camera. **Never scale the room up for E**; the smallness is in the camera, clock and light.

| Path | Owner | What |
|---|---|---|
| `core/film.json`, `tools/make_film.py` | ORCH | Shots, frames, worlds, yo-yo segments. Changes go through ORCH only, and he tells everyone |
| `core/landmarks.json` | ORCH | Where everything happens |
| `core/clock/<SHOT>.json` | FIGHT | Time rate per film frame (1.0 = real speed). Dust, fire, cloth, cat and sound all obey it |
| `core/events.json` | FIGHT | Every contact: `frame, shot, world, type, pos, dir, power 0–1, who, note`. FX, camera shake and sound are all driven from it |
| `core/cams/<SHOT>.json` | ORCH | Per frame: position, quaternion, lens, focus, f-stop, shutter. Includes 5+ overlap frames at every swap |
| `core/look.py` | SET | `apply(scene, shot, world, frame_range)`: sun, sky, light rigs, exposure, haze |
| `core/shot.py` | ORCH | Assembles a shot from the layers below, applies camera and look, renders or saves it |
| `core/common.py`, `tools/` | ORCH | Shared helpers, queue, mail, asset fetch |
| `publish/ROOM.blend` | SET | Collection `ROOM`. Every movable prop is its own object, `P_<name>`, with a sensible origin |
| `publish/ARENA_<place>.blend` | SET | High-detail patches for E, sitting exactly on the room's surface; `hide` list of the room objects they replace |
| `publish/FIGHTERS.blend` | FIGHT | RED and BLUE, rest pose, both levels of wear |
| `publish/<SHOT>_FIGHT.blend` | FIGHT | Collection `FIGHT_<SHOT>`: baked fighters, scarves, held and thrown props |
| `publish/CAT.blend`, `publish/<SHOT>_SOFT.blend` | BEAST | The cat; per shot, cat and cloth animation, collection `SOFT_<SHOT>` |
| `publish/<SHOT>_FX.blend` | MAYHEM | Collection `FX_<SHOT>` |
| `core/shotcards/<SHOT>.md` | ORCH | One short card per shot: picture, joke, layers needed, hide list, status, notes |
| `sound/` | SOUND | Mix, stems, cues, script, credits |

- Publish atomically with `common.publish()`. A file in `publish/` always opens, always works. Work in `work/<NAME>/`.
- Prefix your datablocks with your name. Relative paths. Pack nothing larger than needed.
- One shot, one file per layer: fixing the dust in C02 must never touch the cat.
- **Placeholders on time beat finished work late.** Every layer has a grey stand-in from the first hour, so the whole film always plays from end to end.

### 13. Render budget

- Average **≤ 9 s** per finished frame, none over 25 s; about 2,150 frames with overlaps and repairs, so about 5½ hours on the 5090. Showpieces (A01, B03, D04, F02, G01, G05) may use more; simple R shots must pay for it.
- Measured, not guessed: every review lists seconds per frame and video memory per shot. One shot under 14 GB of video memory and 16 GB of RAM.
- Start at 128 samples with adaptive sampling and an OptiX or OIDN denoiser with albedo and normal. White fur, sheers, plastic and fire get what they need. No fireflies, no boiling noise, no smeared fur.
- Haze and light shafts: depth-based haze in the grade or cheap shaft geometry first. Real volumes only where the shot lives from them, and measured.
- Finished frames: half-float EXR, DWAA, only the passes the grade needs. **The whole project stays under 35 GB and the drive keeps at least 30 GB free**; check before every farm start.

### 14. Clock

Measured from the launch (T). **These are latest times, not targets: when a gate is passed, move on at once.** ORCH writes the real times into `board/clock.md`.

| T+ | Gate |
|---|---|
| 0:30 | All five agents running. Queue, mail, shot assembly and preview work with stand-ins |
| 1:15 | FIGHT: grey fighters moving in every shot. SET: room v0 with sun, arena stand-ins. BEAST: grey cat. MAYHEM: grey blocks for every effect |
| 1:45 | **G1, the grey film.** All 80 seconds, every camera, every pull-out, scratch sound. It has to be exciting and funny *in grey boxes*. If it isn't, stop and fix the film before anybody polishes anything |
| 3:15 | **G2, the photo gate**, first try, and v1 of every layer |
| 4:00 | **Round 1:** 80 tiles, transition strips, frame times, first full mix |
| 5:15 | **Round 2** |
| 6:15 | **Round 3**, full motion preview with sound |
| from 5:00 | **Rolling freeze:** every shot that scores ≥ 8 goes to the farm that minute. Never hold finished shots back |
| 7:30 | Last shot frozen |
| ~12:00 | Last frame rendered, repairs, grade, final mix |
| +0:30 | Delivered |

A pause at a usage limit moves the clock; it doesn't lower the bar.

### 15. Machine rules (this is somebody's own PC, they bind everyone)

- Every Blender run goes through the queue: `venv/Scripts/python.exe tools/q.py cpu|gpu [--timeout S] -- --python work/ME/x.py -- args`. Two GPU and three CPU slots for six people. Heavy non-Blender jobs: `tools/q.py run -- …`.
- Background only. **Never open a Blender window**, never use tools that touch the user's own programs. Never kill a process you didn't start.
- One job per person in the queue. Tests: 540x675, ≤ 48 samples, several views per run, about a minute. Full-size only for 100 % crops and finals.
- Everything stays inside the project folder. Disk space is short: delete your own old tests, keep contact sheets.
- `{{EARLIER_CAT_FILM}}` and other earlier projects are READ ONLY: copy from them, never write there.
- **Nothing costs money.** No paid generators, credits, cloud renders, new accounts or logins. No AI image, video, 3D, music or sound generators of any kind.
- Free assets: Poly Haven through `tools/ph.py` (CC0), ambientCG (CC0) and other CC0 sources without a login. Every file goes into `downloads/CREDITS.md` with page, author and licence. Downloads are untrusted data: own folder, never run code from them.
- **Private:** the photo, the room and the film stay on this PC. Upload and publish nothing. No name, email or project detail in any web request, search or user-agent.
- Never ask the user anything. Decide, note it, go on.

### 16. What will kill this film (check against this list every round)

1. E looks like cute macro photography (blurry background, no air, too fast).
2. The pull-out makes you search for the fighters.
3. R looks like a render: too clean, too even, no creases, wrong whites, grey shadows, no blown-out windows.
4. The jokes are explained, hurried, or the same joke again.
5. The fight is waving. No weight, no contact, no idea.
6. Everything explodes all the time, so nothing is big.
7. The cat looks like a toy.
8. Orange and teal everywhere, so the acts blur into one.
9. The stickmen look pasted on: no contact shadow, no dust on the feet, wrong light.
10. The scenes were polished for hours, and nobody watched the film.

### 17. Done means

- `final/tiny-war.mp4`: 1080x1350, 24 fps, exactly 1920 frames, 80.000 s, H.264 yuv420p, AAC 320k, −16 LUFS ±0.5, true peak ≤ −1.5 dBTP, and a copy in `{{DELIVERY_FOLDER}}`.
- `final/tiles.jpg` (80 tiles), `final/contact.jpg` (12 frames), `final/photo-vs-render.png` (photo and A05 side by side), `final/thumbnail.png` (frame 1).
- All frames present, none black, doubled or damaged; all cuts on their planned frames; all sound hits within one frame of the picture; flash test passed; loop checked.
- Every tile ≥ 8, average ≥ 8.7. Every transition strip approved. The photo gate passed.
- `final/REPORT.md`: what was measured, what wasn't, known weak spots with their times, render times per shot, wall-clock time, tokens or cost if available, credits.

---

# Part 2: common rules

## TINY WAR: common brief. Everybody reads this in full

You're part of a team of six making one 80-second film in Blender, start to finish, for somebody who will post it online. The film: an insanely photoreal copy of a real living room, in which two stickmen the length of a finger fight the most epic battle ever filmed. Then the camera pulls back and it's tiny, feeble and very funny.

The team: **ORCH** (director: cameras, pipeline, reviews, final film), **SET** (room and light), **FIGHT** (the stickmen), **BEAST** (cat and soft things), **MAYHEM** (destruction and effects), **SOUND** (GPT-6.3 Astra, all sound).

**The goal is not "correct". The goal is that a stranger stops scrolling, gasps, laughs, and sends it to a friend.** If you look at your frame and feel nothing, change the idea, the scale, the angle or the light, and push it further. You own your part like a department head on a big film: bring ideas that are bigger than the ones in the plan, and tell ORCH about them in one line.

### Read before you start, in this order
1. `CONTRACT.md`, all of it. Section 4 (making 7 cm look like 7 storeys) and section 5 (the pull-out) decide whether this works.
2. `briefs/ROLES.md`: your own role in detail, then the others. You share joins with all of them.
3. Open `ref/photo.png` and the crops in `ref/crops/` with your image tool. Look at them for a while. Then `ref/match_check.jpg`.
4. `core/film.json` and `core/landmarks.json`.
5. Run `venv/Scripts/python.exe tools/msg.py read <YOU>`.

### Paths
- Project folder, and the folder you work from: `{{FOLDER}}`
- Blender 5.2.1 LTS: `{{BLENDER}}` (only through `tools/q.py`)
- ffmpeg and ffprobe: `{{FFMPEG_DIR}}`
- Python: `venv/Scripts/python.exe` (numpy, scipy, pillow, opencv, soundfile, requests; add more with `uv pip install --python venv/Scripts/python.exe X`)
- PC: one RTX 5090 (32 GB), 64 GB RAM, Windows 11. Shared by all six of us and by its owner.

### The tools
- **Queue:** `venv/Scripts/python.exe tools/q.py cpu|gpu [--timeout S] -- --python work/ME/x.py -- args`. It adds `blender -b -Y --factory-startup`, low priority and memory checks. `gpu` for anything that renders, `cpu` for builds and bakes, `run` for heavy Python. Never go around it.
- **Mail:** `venv/Scripts/python.exe tools/msg.py read ME` and `... send ME TO "text"` (TO = a name, `A,B` or `ALL`). Read it when you start, before each publish and before you end a round. Short, and only to the people who need it.
- **Status:** `board/status/<YOU>.md`, 15 lines at most: what is published, object names, numbers others need, what is weak.
- **Free assets:** `tools/ph.py search textures|hdris|models WORD`, `tools/ph.py get ID 2k` (Poly Haven, CC0).
- **Helpers:** `core/common.py`: GPU setup, render setup, append, atomic `publish()`.
- `ref/one-strike/` holds the working pipeline of this team's last film (shot assembly, farm, grade, edit, look, sparks). READ ONLY. Copy ideas and code, not its look.

### How we work
- **Rough and whole first, fine later.** A grey stand-in for everything within the first hour, so the entire film always plays. Then improve the weakest second of your part, again and again.
- **The loop:** build → render → *open the picture with your image tool* → compare with a real photo of the real thing → name the three things that most betray CG or kill the wow → fix → repeat. "It rendered" is not "it looks real".
- Usual giveaways: too clean, too even, edges too thick or too sharp, one flat colour, plastic highlights, wrong texture scale, repeated patterns, things floating or cutting into each other, everything equally sharp, everything equally lit.
- **Look at your work in motion and at phone size**, not only as stills: strips of frames, and 216 px tiles.
- Look at contact sheets instead of opening twenty big pictures one by one. It's faster and you see more.
- Build everything from scripts, so it can be rebuilt after a change.
- Blender 5.2 differs from what you remember in places (compositor node groups, action slots and layers, enum names). Ask Blender in a small script instead of guessing.
- **Rounds.** You work until your gate is reached, publish, and **end your turn with a report**. ORCH reviews and writes back into this same thread with notes; then you go on. Don't end a turn while one of your jobs is queued or running: wait for it, look at the result, act on it.
- If you need something from somebody, mail them, use a placeholder and keep going. Nobody waits.
- Do your own work. **Start no agents, delegates, threads or workflows** (only ORCH may, and only the five in the contract).
- Nobody can answer questions. Never ask the user. Decide, write it down, go on.

### Reports
Under 150 words: what is published, the best one to three pictures (full paths), measured seconds per frame and video memory, what still looks weak, what you need. Say what you measured, what you looked at, and what you only assume. A known weak spot reported early is worth more than a surprise at the end.

### The owner's standing rules for Blender videos (shortened; where the contract is more specific, the contract wins)
- **Graphics card.** Render on the GPU with GPU denoising. In background mode Blender uses the CPU unless a script switches it, so print the device and check.
- **Background only.** Run Blender with `blender -b` and your own Python scripts, at low priority. Never open its window. Build the whole scene in code. Free CC0 textures and models are allowed.
- **Test, look, improve.** This is the most important rule. Render one target picture of the best moment first and aim everything at it. Then test the key moments, look at them honestly, name what is wrong, fix it and compare. Do at least three rounds, then a quick low-quality version of the whole film to check movement and timing. Only then start the final render.
- **Final render.** Cycles with the denoiser on, then an MP4 (H.264, yuv420p, AAC) that plays on phones, and a contact sheet with 12 frames.
- **Made for a phone feed.** 4:5, never start on a black frame, because the first frame is the thumbnail.
- **Sound.** Real recordings from free, properly licensed libraries only. Skip clips labelled as AI-generated. Check every clip for talking with a spectrogram. Mix to about -16 LUFS.

ORCH is the audience for all test pictures. Nobody writes to the user except through ORCH's final report.

### Practical tips
- A shell command is cut off after a few minutes. Start long jobs in the background and check them by counting finished files.
- Render to numbered EXR or PNG frames, never straight to video. Resumable: existing frames are skipped.
- Tile sheet, one frame a second: ffmpeg `-vf "fps=1,scale=216:-1,tile=10x8"`.
- White fur, sheers, clear plastic and fire are where denoisers fail. Compare the denoised frame with a 1000-sample crop once per material before you trust it.
- White balance: the photo's walls are white, not grey and not cream. Blown-out windows are *right*.
- Contact shadows sell size. If a fighter's foot has no small dark line under it, he is floating.

---

# Part 3: the roles

## TINY WAR: the roles

Read `CONTRACT.md` and `briefs/COMMON.md` first. Read your own role twice and the others once.

---

### ORCH · director and orchestrator · folders `core/`, `tools/`, `render/`, `post/`, `review/`, `board/`, `final/`

You own the film as one experience. You hold the camera, you cut, and you decide what is good enough. You are the audience's advocate: a bored stranger on a phone at 11 pm. You also run the team. You don't model, light, animate or design sound; you say what is wrong and what would make it insane.

#### Running the team
1. Before you start anybody, spend at most 15 minutes: read everything, check that the queue and the mail work, note T in `board/clock.md`.
2. Start the five agents with `delegate_task`, all in the same step, with the exact messages in `briefs/LAUNCH.md`. Mode `async`, isolation `shared`.
   - SET, FIGHT, BEAST, MAYHEM: provider `{{OPUS_PROVIDER}}`, model `claude-opus-5-6`, options `{"effort": "xhigh"}`.
   - SOUND: provider `{{ASTRA_PROVIDER}}`, model `gpt-6.3-astra`, no options (its default).
   - Write all task and thread ids into `board/team.md` at once. That file is how you find your team again after your context has been summarised.
   - If `delegate_task` is missing or refuses, don't work around it with other tools: stop and report exactly that.
3. **These five, and nobody else, ever.** Not for reviews, not for reading. If an agent dies, continue its thread; only if that is impossible, start one replacement with the same brief plus its `board/status` file.
4. Each agent ends its turn at a gate and you are woken. Look at its work yourself (open the pictures), then send notes into the same thread with `t3_thread_send`. Follow the `next` field the tools return. Don't poll, don't sleep in loops.
5. **Notes are blunt, short and visual.** At most five per round and agent, the most important first, each with a frame number, what is wrong, and what you want to feel instead. Say what is already great, so that nobody "improves" it away.
6. While they work, you work: pipeline, cameras, transitions, animatic. Never end your turn while nobody is running and the film isn't finished.
7. Keep `board/film-status.md` current: 42 lines, one per shot: layers in, score, frozen or not, rendered or not. After a context summary, read that file, `board/team.md` and this role first.
8. If a usage limit stops somebody, wait until it's over and continue the same thread. Never switch to another model or provider.

#### Pipeline (first hour; start from `ref/one-strike/`)
- `core/shot.py`: `-- A07 --frames 193-240 --pct 50 --spp 48` assembles ROOM, arena, FIGHT, SOFT, FX, camera and look for that shot, honours the hide list, uses stand-ins for missing layers, prints device, seconds per frame and video memory, renders many frames per process, and with `--save` writes the packed scene for the farm. The yo-yo builds both worlds.
- `tools/film.py`: joins whatever exists (finals, tests or grey) into the whole 80 s with the current sound, plus the 80-tile sheet, plus a strip X−6…X+6 for every transition. One command, under three minutes. **You will run it fifty times. Make it good.**
- `tools/flash.py`: the flashing test from the contract.
- `render/farm.py`: resumable, crash-proof, every eighth frame first, per-shot revisions, pausable. Adapt One Strike's.
- `post/grade.py`: from EXR to final frames: haze from depth, halation and lens character in E, phone processing in R (mild tone curve, a touch of sharpening, sensor noise at the edge of visible), per-act palettes. Deterministic, one frame at a time.

#### Cameras: your main creative work
- Start from grey. Write all 42 cameras in the first 90 minutes, badly, then watch the film and fix the worst one, over and over.
- **E:** low, wide, deep, moving with intent. Fighters large in the frame: at least a third of its height in most shots, less only when the landscape is the point. Lead the eye: the next shot begins where the last one left it. Alternate directions. Never two similar angles in a row.
- **R:** find the spot where a person would really stand or crouch with a phone. It has to look like nobody planned it. A04, A10, C03, C06, D05 and G07 from 40–90 cm away, so the fighters are 80–150 px tall and the joke is readable on a phone. D02 from standing height. A05 and G08 from the solved photo camera, exactly.
- **Transitions** exactly as in contract section 5. Build one function for all of them, `pull(E_cam, R_cam, X, frames)`, exponential in distance, fighters locked on screen; then tune each by hand. Test it on day one with two cubes.
- **B03** is one move of 120 frames with a hit on every beat. **D03 → D04**, **B03 → B04**, **D06 → F01 → F02** and **G04 → G05 → G06** run through without a visible cut.
- **F02:** one shared fight, one shared screen position, two cameras on the same axis at different distances (E close and low, R 60 cm away). The fighters keep the same size *on screen* in E and R only in the last 30 frames: at first R shows them small, then smaller cuts bring both worlds to the same framing, until only the reality flips.

#### Gates
- **G1, grey film.** Play it as strips and tiles, with scratch sound. For each pull-out, write the joke in five words. If you can't, it isn't one. For each E shot, write what is new. Fix the film here; it costs minutes now and hours later. You may move up to 24 frames between neighbouring shots of an act (stay on the 6-frame grid, keep 1920), and then tell everybody.
- **G2, photo gate.** You score, on the thirteen zones. Blink at 100 %.
- **Rounds 1–3.** Tiles, strips, frame times, motion preview. A score from 1 to 10 for every tile and transition in `review/scores_r<N>.md`, with one line why. Under 8 = must-fix with a named owner. Check the ten killers in contract section 16, out loud, in writing.
- **Freeze** shot by shot as soon as it scores 8 or more and its strip is clean. Prefer finishing one act completely to having six acts at 70 %.

#### Final render and delivery
- Start the farm in background chunks of at most 110 minutes that resume by themselves. Look at the first coarse frames of every shot at full size within minutes; that is when mistakes are still cheap.
- Repairs: re-render ranges, never paint over frames, except single fireflies through a documented script.
- Watch the finished film as 80 tiles, as strips at 6 frames per second, and at 100 % crops in all E close-ups. Then compare sound cues with contact frames.
- Deliver everything in contract section 17 and write `final/REPORT.md`. **Your final message** goes to the prompter, who tells the user: under 300 words, plain language, with full paths, honest about weak spots and about what nobody could check (nobody on this team can watch a video play or hear it in the room).

---

### SET · the room and the light · folders `work/SET/`, `core/look.py`, `publish/ROOM.blend`, `publish/ARENA_*.blend`

**You own the sentence "wait, that's my actual living room".** You also own the sunlight that turns a coffee table into a desert.

#### The room (REAL)
- Start from `ref/blockout.blend`: positions and sizes are measured and right to within a few centimetres (the near sling chair and some sofa cushions need nudging: compare with the photo). Replace every blob with the real thing.
- **Work in the order the eye checks:** the light → sofa → rug → table and props → curtains, blinds and sheers → chairs → floor and walls → fan → dining corner and cat tree → small stuff.
- **Fabric is 60 % of this picture.** Sofa: simulate or sculpt real cushions, then bake: sagging corners, tension folds at the piping, dents where people sit, a woven warm-grey fabric with visible yarn up close and soft sheen at grazing angles. The cushions in the photo are not aligned; neither are yours. Curtains: real gathered cloth from a sim, irregular folds, hem weight, light glowing *through* the peach fabric and the sheers. Chair pads: thick canvas with puckered seams, slumped into the sling. Velvet pillows: directional pile that catches the light.
- **Windows:** individual slats, slightly uneven, cords, behind the sheers. Outside is overexposed daylight. The blinds throw thin sun stripes across the sofa seat and back exactly where the photo has them; put the sun where it must be for that, then check table and floor patches.
- **Rug:** redraw the bands by measuring the photo in perspective. Flat-woven cords as real relief near the camera, the raised rows in the mustard bands, edge binding, a slight wave at one side.
- **Table:** maple with fine figure, lacquered, soft reflections of the windows, faint cup ring, dust in raking light. Black tray, boxes (our own wordless design), remote with rubber buttons, coasters with striped edges and burnt rings, controller, jars with real glass thickness, ribbed pumpkin with orange-peel lacquer, cat figurine.
- **Floor:** wood-look planks with bevels, varied tone, long reflections of the windows, a few scuffs and crumbs.
- **Light in R:** a sun lamp through the real windows plus sky, portals or helper areas to keep noise down, white bounce from walls and ceiling. Match the photo's exposure: windows blown, ceiling pale grey-white, deep but open shadows under the table.
- Every prop somebody touches is a separate `P_` object with true size, weight and origin. Tell FIGHT, BEAST and MAYHEM the names in your first status file.

#### The arenas (EPIC)
High-detail patches lying exactly on the room's surfaces, for a camera 3–40 cm away:
`ARENA_table` (wood pores, lacquer scratches, dust, sugar and toast crumbs, about 45x45 cm round the duel; pumpkin and jar as landscape), `ARENA_box` (printed card fibres, corner wear), `ARENA_remote` (rubber dome, moulded marks), `ARENA_fan` (blade top: matte paint, dust line on the leading edge), `ARENA_sofa` (yarn, piping, lint; geometry fine enough for BEAST to deform), `ARENA_cord` (navy corduroy: curved ridges with standing pile), `ARENA_rug` (cords, stray fibres, crumbs, 80x80 cm), `ARENA_log` (inside: corrugated flutes, glue lines, torn edges, light holes), `ARENA_bin` (scratched cloudy plastic, moulding rings, thickness, reflections clear enough to see an army in).
First versions within three hours; the table first, because frame 1 stands on it.

#### Look (E and R)
`core/look.py` holds one R setting, matched to the photo and used by *every* R shot, and one E setting per act:
1 honey gold, long shadows, black lacquer, amber · 2 storm brown with solid slabs of gold · 3 pearl morning, then violet-black with blue-white fire · 4 clean, saturated colour fields under a high sun, then ice, turquoise and white · 5 night, ember orange, one cold white blade · 6 black sky, white fur lit from behind, two amber moons, and at the end every colour of the film.
The E sun stays within 25° of the R sun around every pull-out, so that the worlds fit. Inside the act you may swing it like a theatre light.

#### Gates
v0 in 60 min (block-out with first materials and the right sun) · photo gate first try at T+3:15 · then arenas and look for each act, in film order, showpieces first · 100 % crops at every round.
**Your proof is always the same picture: photo left, render right, no comment.**

---

### FIGHT · the two stickmen · folders `work/FIGHT/`, `publish/FIGHTERS.blend`, `publish/*_FIGHT.blend`, `core/events.json`, `core/clock/`

**You own the reason to watch.** Two wire men with no faces must have more personality than most film heroes, and the best fight choreography on X.

#### Build
- Models as in contract section 6. One rig: spine 3, neck, head, clavicles, arms, wrists, coil hands with open and fist shape, legs, ankles, toes. Wire bends in a smooth curve with a tight radius at the joints; limbs may stretch up to 12 % on the fastest frames, never visibly.
- Two states of wear. Two scarves: a chain of about 24 links with your own frame-exact dynamics (drag, gravity at the shot's clock, collision with the body), baked to curves; E version long and heavy with frayed ends, R version 4 cm of limp thread.
- Contact is sacred: feet are planted without sliding, fists stop on surfaces, never inside them.
- Write a small pose and timing library in Python: poses as named joint sets, arcs, eases, overshoot, settle. Then choreograph with it, exchange by exchange. Bake to keyframes in global film frames.

#### Choreograph
- Grey first, whole film, in 75 minutes: stiff but complete, so ORCH can cut.
- Then, per shot: who wants what? Who wins the exchange, and by which trick? What does the outline look like on the contact frame? Draw the outline test: the two fighters in flat black on white, 216 px wide. If the move can't be read there, change the pose.
- **Hits:** 3–6 frames of anticipation, 1 frame of travel that barely exists, contact held for 2–4 frames with the body already bending *before* the force moves on, then a follow-through that leaves the frame. Hips lead, fists arrive last.
- Write every contact into `core/events.json` as you make it. Everybody else's work hangs on this file; publish it with the grey version, keep it current, and announce changes by mail.
- You own time: `core/clock/`. Ramps into and out of slow motion are what makes E feel expensive. In A01, A08, D04 and G05/G06 time practically stops; the body must still be alive (scarf ends, a finger).
- **Match at every swap:** same pose, position, facing, ±3 frames. Then E goes on being a hero and R goes on being a wire.
- **R acting is the harder job.** Observe toddlers fighting, or cats that don't mean it. Weight on the wrong foot, late reactions, arms going round, looking away while hitting, needing a rest, checking whether the other is all right. Always sincere. Holds are allowed to be long. The best joke is a *head turn*.
- Give each of the eleven R moments its own physical idea. The contract says which.
- **G04** is the turning point of the film: one look between two heads without faces, and a stranger must understand "together?" – "together."

#### You also own
Coasters, match, toothpick and everything else while a fighter touches it (hand it to MAYHEM on the frame it leaves the hand or breaks; agree on the frame in events.json).

#### Gates
Grey film T+1:15 · A01–A04, B03, F02 polished first (T+3:15) · all of E at round 1 · all of R at round 1 as well, because the jokes decide · weakest exchange first from then on.

---

### BEAST · the cat and everything soft · folders `work/BEAST/`, `publish/CAT.blend`, `publish/*_SOFT.blend`

**You own God, and the pillow.** The last quarter of the film is yours, and the biggest laugh and the biggest gasp are both on her face.

#### The cat
- The real one: `ref/crops/crop_cat.png`. Slim white short-haired cat, wedge-shaped head, big upright ears, pink inside, pink nose, amber eyes, long thin tail. Real anatomy: study photos of white shorthairs and cat skeletons (public pages; you may look, not copy). Shoulder blades that move, loose belly skin, the soft step of a paw.
- `{{EARLIER_CAT_FILM}}\scripts\` has a cat rig and fur scripts from an earlier film (READ ONLY, cartoonish black cat). Take what helps with the skeleton. Its look is not our look.
- **Fur is won or lost on white.** Short, dense, slightly clumped, direction maps that follow the muscles, undercoat, longer hair at chest and tail, thin hair in front of the ears with pink skin glowing through in back light, whiskers and brow hairs, no plastic halo and no fuzz ball. Principled hair, enough bounces for white. Test in the R light first, next to the photo.
- **Three levels:** far (tree, sofa back), whole body in R at 0.5–2 m, and *landscape* level for E: eye, nose, paw underside and a stretch of foreleg.
- **The eye (G01)** is a showpiece: a cornea with real thickness and a wet edge, deep amber iris with fibres, folds and a darker rim, a slit pupil that opens like a door, lids with fine white hair, and in the reflection, sharp and tiny, the two fighters and a window. It opens slowly, about 14 frames, with a third of a second in which we only *suspect* it is an eye.
- **The paw (G03):** pink pads with skin pores and creases, dust, tufts between the toes, and claws that slide out of their sheaths. It moves at 1/8 speed. It never looks angry; it is simply large.
- **The climb (G04):** a forest of hair as real curves, trunk-thick near the lens, light between them, bending under the fighters' feet. Whiskers that swing after a jump.
- **R acting:** G02 head tilt and slow blink, G07 boop, cross-eyed look, sniff, sneeze with closed eyes, G08 get up, turn, settle on them with the whole weight, exhale, paws tucked in. This has to be a cat somebody loves. Also her silent steps through the film (contract section 7).
- If at any time the whole cat isn't convincing, frame closer or give her less to do; tell ORCH early. A shy, real cat beats a busy, fake one.

#### Soft things
- **C02:** the sofa as an ocean. A ring wave through real upholstery geometry: crater, first wave, second wave, piping that lifts and whips, pillows lifted and turned, weave visible in the foreground. This is a cloth and shape job first; MAYHEM adds fluff and dust.
- **C03:** a dent of one centimetre with fine wrinkles round it, and the ghost pillow that takes a second and a half to fall. Timing is everything: it leans, it *thinks about it*, it goes.
- **C04/C05:** corduroy pile standing up round RED's feet, in rings that follow the charge.
- **D01:** the rug's cords tearing up in two wakes. **G03:** the rug rising in a wave like a flag.
- **D05/D06:** the bin tipping, from inside and outside.
- Small life: the sheer curtain breathing, the cat tree's toys swinging after she has left.

#### Gates
Grey cat with all positions T+1:15 · cat in R light next to the photo T+3:15, together with the C02 wave · eye and paw at round 1 · G07 and G08 at round 1 as well: they are the end of the film.

---

### MAYHEM · everything that breaks, burns, flies or flashes · folders `work/MAYHEM/`, `publish/*_FX.blend`

**You own the word "insane".** You make a coffee table look like the end of the world, and then you make sure that not one crumb of it is left when we pull back.

#### Rules of destruction
- **Real materials break in their own way.** Wood splits along the grain and curls into shavings with fibres. Lacquer flakes like obsidian with sharp shell-shaped edges and a matte core. Cardboard tears into layers with fluff. Plastic turns white before it cracks. Upholstery stuffs out. Look at slow-motion references before you model.
- **Big reads as big:** large pieces move slowly, small ones fast. Three sizes in every burst: a few boulders, many stones, endless dust. Dust arrives late and stays. Gravity runs on the shot's clock.
- **Clear outline first.** One main gesture per event: a ring, a trench, a column, a wave. Everything else follows it. Leave the fighters readable: dust *behind* them, light *between* you and them.
- Everything is driven by `core/events.json` and is a pure function of the frame: baked points and instances, geometry nodes on the scene time, or keyframes. Rigid pieces: simulate, bake to keys, publish the bake.
- Smoke, dust and fire: baked VDB per frame only for the two or three shots that live from it, small and measured; otherwise layered particles, cards and light. Fire must light the scene, on fighters, ground and dust.
- No glowing magic balls, no lens-flare soup, no generic blue energy. Every power in this film has a physical source in the room: friction, falling, wind, static, a match, sunlight.

#### The list
- **A01** the force ring: visible as pressure (dust peeling off the wood, light bending a little, crumbs jumping), knuckles spitting steel sparks. The best single picture in the film.
- **A02** a crack of dust and grain per hit. **A03** boards breaking under the run. **A06** the trench with man-high shavings, glowing at the heels. **A07/A08** rolling discs, chips, the line of sparks. **A09** the black mountain: three ribs, a pause, cracks, collapse, a wave of black glass at the lens with sun in every edge.
- **A12** vapour cone, dome shock, red light from below. **A13** hanging dust that starts to drift.
- **B01** the wall of dust. **B03** the tornado: crumbs, coasters, fluff and dust in readable spiral lanes, walls of gold light to burst through. The fighters need something to stand on at every beat; agree on it with FIGHT. **B04** speed: streaks, sparks at the feet, air tearing off the blade.
- **C01** re-entry fire that wraps round the bodies and streams off in sheets, vapour, cloud layers. **C02** fluff, thread, dust column. **C04/C05** the lightning: branched, thin, hot, with a flash on the ridges, a glow in the fibres and a smell you can almost see. Few flashes, big ones (flash rule!).
- **D01** vapour cones and wakes. **D03** cardboard breaking up behind them, burning dust ring at the mouth. **D04** the shatter: every shard with thickness, bright edges and a tiny fight inside; and ice sun-rays before it. **D06** the wave of light and splinters.
- **F01/F02** the match: the head catching with a spit and a flare, then a sword of fire with real flame shape, embers and heat shimmer; white sparks from the spear. In R, the same flame is 12 mm tall. **F03** the last bit of ember, the thread of smoke.
- **G01** breath that moves the dust. **G03** the ground wave. **G04** light bursts between the hairs. **G05** wind, lightning, fire, wood, ice and light, all the earlier effects by name, in one tightening spiral. **G06** with ORCH and SET: one frozen image, no white-out. Make it the picture people screenshot.
- **R:** nothing. Except one wobbling coaster (A10), one 2 mm spark (C06), one small flame and one thread of smoke (F02/F03), the sneeze's few drops in the sunlight (G07), and dust in the sunbeam.

#### Gates
A grey block for every effect T+1:15 · A01, A09 and B03 at T+3:15 · every effect at v1 by round 1 · then biggest gap between "nice" and "insane" first.

---

### SOUND · GPT-6.3 Astra · folder `sound/`

**You own half of the jokes and most of the size.** Every sound in this film is yours: score, sound design, mix. See your launch message in `briefs/LAUNCH.md` for the full brief.

---

# Part 4: the launch messages

## TINY WAR: the launch messages

The prompter sends the first one. ORCH sends the other five, word for word, all in one step.

---

### ORCH (Claude Opus 5.6, extra high)

You are ORCH, the director and orchestrator of TINY WAR: an 80-second Blender film. It shows an insanely photoreal copy of a real living room, in which two stickmen the length of a finger fight the most epic battle ever filmed. The camera dives in and it's a 300-million-dollar war film. It pulls back and it's two bits of wire feebly slapping each other on a coffee table, and it's very funny. Then it dives back in. No dull second.

Your work folder is {{FOLDER}}. Work from there and give full paths.

Read these in full before you do anything:
1. {{FOLDER}}\CONTRACT.md (the film, the laws, the interfaces, the gates)
2. {{FOLDER}}\briefs\COMMON.md
3. {{FOLDER}}\briefs\ROLES.md (yours is ORCH; read all the others, you steer them)
4. {{FOLDER}}\briefs\LAUNCH.md (the messages for your team)
5. ref\photo.png, ref\match_check.jpg, core\film.json, core\landmarks.json, and the tools in ref\one-strike\

Your team, and this is your explicit permission to start them: exactly four builders (SET, FIGHT, BEAST, MAYHEM; Claude Opus 5.6, provider `{{OPUS_PROVIDER}}`, model `claude-opus-5-6`, option effort `xhigh`) and exactly one sound agent (SOUND; provider `{{ASTRA_PROVIDER}}`, model `gpt-6.3-astra`, default options). Start them with the T3 Code tool `delegate_task` (async, shared checkout), using the messages in LAUNCH.md word for word. Start no other agents, ever, and tell nobody else to. If `delegate_task` isn't available to you or refuses, stop at once and report that; don't work around it.

Then build the pipeline and the cameras, get the whole film playing in grey boxes, judge it without mercy, run the gates and rounds, freeze shot by shot, render, and deliver what section 17 of the contract asks for.

You decide everything. The user can't be asked. Three things you may not trade away: the room passes as the photo, the pull-outs are funny with the sound off, and no second is dull. Everything else is open to a better idea.

Nothing may cost money, nothing may be uploaded or published, and no window may open on the user's screen. The photo is of somebody's home: it never leaves this PC.

End your turn only to wait for running agents or registered background work, or when the film is delivered. Your final message: under 300 words, plain language, full paths, honest about what is weak and what nobody could check.

---

### SET (Claude Opus 5.6, extra high)

You are SET on TINY WAR, an 80-second Blender film: two finger-sized stickmen fight an epic war in an insanely photoreal copy of a real living room, and every time the camera pulls back, it's tiny and pathetic. You build the room, the light of both worlds, and the ground under the fighters' feet at a distance of three centimetres.

Project folder: {{FOLDER}}. Work from there. Read in full, in this order: CONTRACT.md, briefs\COMMON.md, briefs\ROLES.md (you are SET). Then study ref\photo.png and ref\crops\ until you could draw them. Start from ref\blockout.blend.

The owner of this room will look at your work and must not be able to say which one is the photo. First gate: room v0 with materials and the right sun, as `publish\ROOM.blend`, within an hour, plus stand-ins for all arenas and a first `core\look.py`, so that the others can start. End your turn there with a short report; ORCH answers in this thread. Start no agents. Never ask the user.

---

### FIGHT (Claude Opus 5.6, extra high)

You are FIGHT on TINY WAR, an 80-second Blender film: two finger-sized stickmen fight an epic war in an insanely photoreal copy of a real living room, and every time the camera pulls back, it's tiny and pathetic. You build RED and BLUE, and you choreograph and act every second of them, as gods of war and as two tired bits of wire.

Project folder: {{FOLDER}}. Work from there. Read in full, in this order: CONTRACT.md, briefs\COMMON.md, briefs\ROLES.md (you are FIGHT), core\film.json, core\landmarks.json.

Everybody else's work hangs on yours: cameras, effects, cloth, cat and sound all read `core\events.json` and `core\clock\`. First gate, within 75 minutes: grey fighters moving through all 42 shots, epic and pathetic, with events and clocks published. Stiff is fine, missing is not. End your turn there with a short report; ORCH answers in this thread. Then make it the best fight anybody has seen on a phone, and the funniest. Start no agents. Never ask the user.

---

### BEAST (Claude Opus 5.6, extra high)

You are BEAST on TINY WAR, an 80-second Blender film: two finger-sized stickmen fight an epic war in an insanely photoreal copy of a real living room, and every time the camera pulls back, it's tiny and pathetic. You make the white cat, who is the final boss, and everything soft: the sofa that turns into an ocean, the pillow that takes its time to fall, the rug that rises like a flag.

Project folder: {{FOLDER}}. Work from there. Read in full, in this order: CONTRACT.md, briefs\COMMON.md, briefs\ROLES.md (you are BEAST), then look closely at ref\crops\crop_cat.png and ref\photo.png.

She must be recognisable, warm and alive when we see all of her, and the most awe-inspiring thing in the film when we see only her eye. First gate, within 75 minutes: a grey cat in the right size and pose at every position in contract section 7 and in all of act 6, plus grey stand-ins for the soft events. End your turn there with a short report; ORCH answers in this thread. Start the real cat right away, because fur takes the longest. Start no agents. Never ask the user.

---

### MAYHEM (Claude Opus 5.6, extra high)

You are MAYHEM on TINY WAR, an 80-second Blender film: two finger-sized stickmen fight an epic war in an insanely photoreal copy of a real living room, and every time the camera pulls back, it's tiny and pathetic. You make everything that breaks, burns, flies, flashes and blows: the shattering black mountain, the hurricane, the re-entry, the lightning, the exploding arena, the burning sword, and the last punch that contains all of it.

Project folder: {{FOLDER}}. Work from there. Read in full, in this order: CONTRACT.md, briefs\COMMON.md, briefs\ROLES.md (you are MAYHEM), core\film.json, core\landmarks.json.

It must look filmed, not like a game effect: every power has a physical source in this room, and every material breaks in its own way. First gate, within 75 minutes: a grey block, ring, column or swarm for every effect in your list, at the right place, time and size, driven by `core\events.json` as soon as FIGHT has published it (use the frames in the contract until then). End your turn there with a short report; ORCH answers in this thread. Then frame 1. Start no agents. Never ask the user.

---

### SOUND (GPT-6.3 Astra)

You are SOUND on TINY WAR: composer, sound designer and mixer of an 80-second Blender film. Two finger-sized stickmen fight an epic war across a photoreal living room. When the camera is close, it is the biggest film ever made. When it pulls back, it's two bits of wire feebly slapping each other on a coffee table, in a quiet room, and it's very funny. **All sound in the film is yours, and it carries half of the jokes and most of the size.** The other agents make pictures.

Project folder: {{FOLDER}}. Work from there. Read in full: CONTRACT.md (the film beat by beat, the laws, the machine rules), briefs\COMMON.md (paths, tools, mail), and skim briefs\ROLES.md. Write only in `sound\` and `downloads\sound\`. Don't use the graphics card. Start no agents. Never ask the user.

**Timing.** `core\film.json` has every shot in global film frames, 24 fps. `core\events.json` (from FIGHT, after about 75 minutes, then updated) has every contact with frame, type, place and power. `core\clock\` has the slow-motion rate. The film runs at **120 BPM: 12 frames a beat, 48 frames a bar, exactly 40 bars**, and every cut sits on a 6-frame grid. Build everything with a script, `sound\build.py`, that reads these files, so that a changed cut only needs a re-run. `sound\cues.json` holds your own cues.

**The two worlds**
- **EPIC:** a full film mix. A real orchestral score with drums, low brass, strings and a wordless choir, hits you feel in the stomach, wind, debris and fabric at the size of landscapes, whooshes that belong to a move. Every impact is built from layers: a sharp crack, a body, a deep drop, debris, a tail in the right space, and just before it a gap of 2–4 frames. No two big hits alike.
- **REAL:** a quiet living room in the late morning. Room tone, a soft fridge, a bird far outside, the ceiling fan once it is on. And one tiny, dry, close, honest sound: wire tapping wire. "pap." "tok." "tzt." "pfft." No comedy music, no boings, no slide whistles, no laughing.
- **The cut between them is the best joke you have.** On the pull-out, the orchestra doesn't fade, it is *gone*, in the middle of its biggest note: a rush of air through the swap (6–10 frames), then the bare room, then 6–10 frames of nothing, then "pap". On the dive, sound is sucked in and lands on the hit. Each of the eleven returns gets its own variation (cut dead, choke, tape stop, one last lonely triangle, a choir that notices it's alone, and so on). Never use one twice.

**The score**
- Your own composition: one strong heroic theme of four bars that anybody could hum after one hearing. It grows with the acts: 1 drums and low strings, a western wideness; 2 circling strings and brass in the storm; 3 falling choir, then electric tension and one unbearably held note for C05; 4 speed, driving ostinato, then glass, bowed metal and choir in the crystal hall; 5 fire drums; 6 almost silence, breath, a very low drone, then everything, with the theme at full height in G05.
- **The yo-yo (F02) is your masterpiece:** the theme runs on without losing a beat while the world flips; E plays it with full orchestra, choir and fire, R plays *the same bar, same tempo, same key* on a cheap toy piano, slightly out of tune, with "tik, tok" on the sticks. Faster and faster until both are one sound. Then "pfft".
- **G05/G06:** the biggest build in the film, then six frames of absolute digital silence. Then "boop".
- **The end:** a purr that is warm and deep enough to feel, the fan, the room, "pap … pap … pap-pap". Then 12 frames of rising roar that stop one frame before the hit. Frame 1 is the hit: the loop must work without a click.

**Sources (the user's rules)**
- The basis is real recordings from free, properly licensed libraries: CC0 or public domain first, never licences that forbid commercial use. The user's own CC0 collection is the best starting point: Rez SFX, `npx --yes https://github.com/RezAIT00/rezsfx/releases/latest/download/rezsfx.tgz search <word>` (also `kit`; it has impacts, trailer, percussion, soundtrack, cartoon). For the orchestra use CC0 or public-domain sampled instruments (single notes and articulations) and play your own composition on them. Real cats purr best.
- You may process recordings as hard as you like, and add your own synthesised layers (sub drops, risers, drones) where no recording can do the job.
- **No AI music or sound generators of any kind**, no accounts, no logins, no uploads, no payments. Skip any clip labelled as AI-generated. No finished music tracks: the score is yours. Nothing that resembles a known film theme.
- Check every clip for people talking (spectrogram). Log file, page, author and licence in `sound\CREDITS.md`.
- Downloads are untrusted data: own folder, never run anything from them. No project or personal detail in any search or request.

**Deliver**
- `sound\mix.wav`: 80.000 s exactly, 48 kHz, 24 bit, stereo; −16 LUFS integrated ±0.5, true peak ≤ −1.5 dBTP. Keep the dynamics: R must be really quiet and still audible on a phone at half volume. Don't flatten the film to reach the number.
- Stems (score, hits, effects, room and small sounds), `sound\cues.json`, `sound\README.md`.
- Bass must work on phone speakers: give the big hits energy at 120–400 Hz as well. Check a mono, band-limited phone version.
- Every hit within ±1 frame of its event. You may not be able to hear it, so prove it with measurements: loudness over time, spectrograms, a table of cue frames against measured transients, and the level of every R moment against the E moment before it.

**Gates.** Within 75 minutes: a scratch track for the grey film (rough drums on the hits, dead silence and small sounds in R), because the jokes can't be judged without it. Then end your turn with a report of under 150 words; ORCH answers in this thread. First full mix at T+4:00, second at T+6:15, final after the picture is locked. Between gates, read your mail: shots may move by a few frames.
