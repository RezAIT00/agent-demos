# The Great Turn · Train and passengers

## Research and design

- [JICA Technical Report 7, comparative train dimensions, page 130](https://openjicareport.jica.go.jp/pdf/12174462_02.pdf#page=130) gives a 3,360 mm body width and 25 m intermediate car length for the N700. The film's fictional eight-car train keeps its contracted 25.2 m pitch with a roughly 3.35 m body.
- [JR West, Tokaido–Sanyo Shinkansen interior design](https://www.westjr.co.jp/global/en/train/shinkansen/tokaido-sanyo-shinkansen/interior-design/) informed the lit ceiling, seat-back hardware and cabin details. [JR Central, N700A presentation, page 3](https://jr-central.co.jp/news/release/_pdf/000015533.pdf#page=3) informed the blues of the upholstery and pale headrest covers. [JR Kyushu, N700](https://www.jrkyushu.co.jp/english/train/700series.html) informed the warm timber tones inside the cab and around the glass.
- The supplied Japan reference in brief/sonnet-frames.txt informed the train's place in the landscape. The film brief and the existing project determine the rail path, service, story, camera interface and lead window position. All new train shapes, character geometry, joint motion, facial surfaces, glass markings and textures were made procedurally in this project. No logos, downloaded models, trace images or external textures are included.

## Layout in metres

The original track, service and car placement functions remain in place. Bogie centres are 17.5 m apart. The line crosses Japan at 7 m above sea level, bends over a 220 m radius shoulder, runs 474 m along the vertical face and turns up toward the Venetian lagoon. The midpoint station's 219 m platform and canopy sit at blade Z = 3609. At rest the foremost nose extends about 2.46 m beyond the platform end. The passenger doors fit. The platform lip is 80 mm from the step horizontally and 79 mm below it. The return curve has a 457 m radius. This is a fictional gravity system.

The car uses large observation windows with a 1.85 m row pitch. The lead pane is 1.53 m wide and 1.12 m high at [1.653, 2.41, 0] in car space. The cabin contains a kneeling child, a sleeping adult with spectacles, adjacent readers and travellers, raised luggage racks, lights, seat hardware, folding tables, switches and cab instrumentation. The line includes articulated gangways, bogies, overhead pickups and contact wire, fasteners, drainage, a walkway, line equipment, a canopied platform and a lined return tunnel.

## Checks

Run `node review/train/check.mjs` for the rail and gangway checks and `node review/train/pose-check.mjs` for finite vertices, hand clearance, motion and repeatable seeking. They use the project's source without a renderer. Outputs are in check.json and pose-check.json. The rail check samples the film and return at 60 Hz, including the end of the loop. The pose check samples the opening and closing gestures at 60 Hz, with half-second samples between them. It uses an inert canvas for the geometry measurements. See notes.md for the shot review and proof command.

## Limits

The face, clothes, arms and hands use an authored rig. The smaller occupants have fewer joints, and most seated figures and station passengers hold a fixed pose. There is no boarding animation or automatic door cycle. The rippling light across the child's face is a timed lighting cue. The droplets and finger wipe are a dynamic texture on the glass, with a separate reflection pass supplied by the director. There is no fluid simulation or ray-traced shadow from the whale on the child. The geometry checks do not certify a collision-free flight, passenger physics, terrain clearance over the entire return journey or the encoded master.
