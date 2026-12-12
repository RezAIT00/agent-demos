# United States · Grand Canyon · country 4

The scene is a compressed journey from the South Rim into the Inner Gorge. Desert View, the wrangler’s shed, South Kaibab crossing, river camp and rapid share a continuous invented route. This is a scenic composite. It should not be used for navigation.

## Field references and interpretation

- The National Park Service describes how the [Grand Canyon formations](https://home.nps.gov/grca/learn/nature/geologicformations.htm?simple=True) and [Paleozoic succession](https://home.nps.gov/articles/000/grcatime-layered-paleozoic-rock.htm) alternate between cliff and slope. A common folded height field drives both the profile and the bands of rock. Dark gorge basement gives way to talus, broken red walls, pale resistant shelves and a wooded rim. Recesses, side valleys, fractured stone and asymmetric capped promontories break the outline.
- The [Hermit Trail](https://www.nps.gov/places/000/hermit-trail.htm) informed the stair-like traverses, stone retaining edges and water bars. [NPS mule trip footage](https://home.nps.gov/grca/learn/photosmultimedia/b-roll_hd07.htm) informed the walk, spacing and pause of the pack string. The crossing is based on the [Arizona ASCE history of Kaibab Suspension Bridge](https://www.azsce.org/groups/committees/history-heritage/kaibab-suspension-bridge/). The main span is about 134 m (440 ft), with skewed stone and timber approaches laid out for this bend.
- [USGS on debris flows in Grand Canyon](https://pubs.usgs.gov/fs/FS-019-01/) informed the constriction, standing waves downstream of the rocks, eddies and dry bar inside the next bend. The occupied rafts, tie-offs, drying line and camp equipment draw on [NPS river trips](https://www.nps.gov/grca/planyourvisit/whitewater-rafting.htm) and [campsites](https://www.nps.gov/grca/planyourvisit/campsite-information.htm).
- [Mary Colter](https://www.nps.gov/articles/marycolter.htm), the [Desert View Watchtower](https://www.nps.gov/places/000/desert-view-watchtower.htm) and its [historic nomination](https://npgallery.nps.gov/NRHP/GetAsset/eba37eb6-39b3-4bee-88eb-d876128caace/) guide the scale and silhouette. The masonry shaft tapers from 9.14 to 7.32 m in diameter over a height of 21.34 m, with an adjoining low circular lounge and lookout terrace. The lodges, parking loop and occupied tack room are original additions.
- NPS species accounts for [California condors](https://www.nps.gov/grca/learn/nature/california-condors.htm) and the [yellow-backed spiny lizard](https://www.nps.gov/grca/learn/nature/spiny-lizard.htm) informed flight silhouette, roughly 2.9 m wingspan, pale underwing panels, animal posture and scale pattern. Three condors take independent paths. Smaller ravens work the rim.
- The supplied full-resolution 07_united_states.png was the framing and narrative reference. No photo, borrowed model or rendered reference is embedded in the scene. The landscape, materials, animals, architecture and props are generated in code.

## Scale and cameras

All coordinates are in metres on face 4. The longitudinal survey uses radial distance 500–3600 m, with a continuous channel at zero, a series of ten turns climbing from the crossing to the rim, and the main lookout settlement near elevation 365 m. Regional relief and distance between sites are compressed to fit the wedge. Each person, boat, animal, room and instrument keeps a local human scale.

- **match** looks upstream from (4, 50, 3340). The main raft breaks through the foreground standing wave, with two scarps enclosing the suspension bridge and camp farther upstream. Jade water and warm sandstone give the eye a route through the frame.
- **street** is at human eye height on the mule track. **inside** is in the rim tack room. **pump** gives a closer look at the hinged handle, moving piston, water stream and rising pail level. The common operation control starts or releases the pump.
- **macro** follows the small lizard by the cooler at the river camp near station 2926. **camp** opens out to the bar and the drying line. **action**, **front** and **shadow** look into the rapid at station 3219. **back**, **tower**, **village** and **high** give different approaches to the rim.
- At film time 44–49.15 s the descent passes the arrested load and mule string, follows the banking condor from above into the gorge, catches the raft punching through the wave, then climbs out. The shared transition and geological section are handled separately.


## Visual review and verification

The first oblique had a clean bend and lost the activity at water level. The revised composition puts occupied yellow and orange boats below the bridge, a foreground creek boat and distinct wakes across the channel, with rock eddies flanking a clear tongue. The camera is a little farther downriver than in the reference to keep the foreground wave. The camp is small at this real distance. Its stove, drying clothes, pitches, tracks, tied boats and moving lizard can be inspected directly in the camp and macro views. The valley’s second reach is more exposed than in the supplied frame. A shorter, more distant bridge in the image is the tradeoff for keeping the full foreground boat and wave.

The shelf turns are cut into the terrain samples as well as modelled on top. A second pass brought the lower retaining stones out to the outer edge, deepened the narrow joint in the red buttress, moved the pale sand boundary down to the bar and broke the symmetry of the paired raft wakes. A planted court joins the lookout and lodge. The stable door frames an unladen fifth mule, a hitch rail and reins beyond the pump and saddle. The upper trail crosses the service road to the settlement. At river level an arched timber-lined approach leads into the opposite abutment.

- The ray test in condor-shadow.mjs intersects the elevated condor’s shadow with the generated cliffs. At 63 s it crosses (111.18, 321.89, 2867.18). At 63.75 s it falls on (53.71, 280.76, 2817.73), about 86 m away across the intervening cut. The **spire** camera observes the first ledge. The shadow is projected onto the actual carved surfaces. The separate diving bird is the one followed in the main film.
- The CPU-only route-check.js runs inside probe.mjs at 120 samples per second over the country’s own camera keys. The lowest sampled clearances were 1.88 m above the terrain lookup, 3.18 m above water and 2.95 m to the diving bird’s wing line. Minimum distance to the estimated pack envelope was 0.84 m and to the raft centre was 6.58 m. This is a geometric estimate using the local keys. It excludes the shared cut transition.
- A second animated mesh test sampled the actual actor vertices at 120 Hz. The nearest sampled points were 1.03 m from a mule, 2.80 m from the condor, 4.61 m from the raft and 26.78 m from the kayak. This compares the camera to the modelled surfaces and omits the shared people rigs.
- The trail check sampled all eleven traverses at half-metre radial intervals. A first pass found ten turn entries where the walking height followed the lower tread. After switching to the nearest centreline, all 5,129 samples agreed to within one centimetre. The route covers about 3.61 km before the service-road link and has a steepest local grade of 21.9%. The height comparison also confirmed that the correction preserved the country geometry used in the last proofs.
- The geometry check inspects country geometry before shared visibility culling, with simplified stand-ins for the common people rigs. Seven times from 0 through 192 s returned no nonfinite vertex positions. The maximum boundary excess was about 0.12 mm from writing the survey edge to float buffers. The same check opens the pump, observes the lever, piston, stream and a 232 mm water-level rise, then closes the valve and verifies the return to rest.
- The trail eye is 1.65 m over the tread. The macro focus point is 250 mm from the lens. Main film stills around 45.55, 46.35 and 47.60 s show the stopped pack, wing and whitewater respectively. The **kayak** camera shows the single paddler farther upstream.

## Limits

The river uses an analytic standing-wave profile, local hull and paddle displacement cues, animated foam, refraction, screen-space reflections and ballistic droplets. It is a staged passage, with no fluid solver. The condor projection uses a simplified silhouette. The public height lookup returns one surface per point, even at rock overhangs and portals. Slopes and tributaries are compressed and occasionally steeper than real trails. Distant paddlers and lodge visitors have simpler bodies and motion than the leading crew. Some contact shadows and small details disappear at long viewing distances. The tower and lodges are exterior studies. The working interior is the separate tack room. The shared cutaway, waterfall passage, composite film and exports are outside the country module.






## Local proof set

Full-resolution 1920 × 1080 views from the isolated proof build are in this directory. Start with the bend, mule trail, tack room, macro lizard, rapid and Desert View. The kayak, bar camp, pump, ledge shadow at 45 s, spire shadow at 63 s and lodge are additional inspection angles. The long shot keeps a pale seam in the red wall but removes the isolated red rectangle previously visible above camp. The closer shadow views show the feathered wing tips and tail on two different rock faces.

The mule stop, condor dive, wave impact and pullback sample the live film camera. Earlier design iterations may remain among the other numbered frames. This proof build loads one country and does not establish final whole-world frame rate.
