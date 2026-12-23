# REFUGE | Second bird pass | 23 December 2026

**PASS at 15:32 local. Use all 182 beauty and 70 wire frames from master D. No rerenders recommended.** Minor straw shimmer, a small glint under B's wing at f665 and a faint shadow change along the lower-left edge.

## Scope and method

The comparison uses the rendered PNGs from the D master and the corresponding original C and C2 plates. Original and new bird beauty frames use 48 and 24 samples respectively. Each image is decoded at 1920 × 1080, checked for corruption, measured and hashed on RGB pixels to catch exact repeats. Adjacent frames are compared for a freeze or change in brightness and colour. The three-frame check searches for isolated bright points and for larger patches that appear for a single frame, using two independent motion estimates. Additional pin checks include both endpoints.

For detail, the evaluated birds2 rig and frozen camera supply the projected regions and lid positions. An image region can include the other bird, background or occluders, especially under rapid motion. The fuzz measurement follows a narrow strip around the body outline. It includes both feather and background pixels. The nest region excludes the projected birds. Exterior measurements leave a margin around the birds and nest. Motion blur can extend beyond it. The signed exterior comparison averages colour over 32 × 32 pixels so that isolated sample noise has less influence.

The pair comparisons use the same two frame numbers in each version. A shared optical flow is estimated from both versions and applied to the previous frame of each pair. The fine-detail measurement compares two Gaussian filter widths, 0.58 and 1.65 px, after this motion correction. Extra detail can raise this measurement even when it moves correctly. Native-size crops were reviewed to distinguish noise, moving edges, glints and animation. These checks cover source plates and the wipe position, ahead of captioning and video compression.

## Observations

- **f539–557.** The first blink is on the covered side of the wipe. A closes again at f553 and reopens cleanly. The new fine straw moves slightly more than the existing thick twigs, particularly where it crosses the orange cable. There is a subtle darker patch on a separate orange hose at the lower-left edge around x400, y1050. The difference is most evident side by side at f550–570 and recedes to the bottom edge. No contour change or abrupt flash.
- **f558–580.** B enters, crosses A and alights. The apparent large changes above the nest at f564–569 coincide with B's blurred wings. The large luma transition at f569–570 is smaller than in the original. The f573 sharp rim and toes are visible between softer views with the same timing as before. B's first blink is largely obscured by head motion. The eye reopens with one clear reflection by f578.
- **f581–608.** The thinner crest tips change sharpness as the heads move, particularly f582–587 and f593–597. No missing crest or jump in outline. A and B close together at f603. The white eye reflections disappear under the lids. The darkening of the tuft when B turns is present in both versions.

[First look at f620](qa/birds2/first620.png) · [First look at f716](qa/birds2/first716.png) · [Lower-left hose](qa/birds2/lowerleft.png) · [Wing crossing and differences](qa/birds2/enterdiff.png) · [Landing](qa/birds2/land.png) · [Nest strands](qa/birds2/straw1.png) · [A’s crest](qa/birds2/headA.png) · [B’s crest](qa/birds2/headB.png) · [Tuft in shade](qa/birds2/tuftDark.png)

- **f609–628.** Both birds reopen their eyes after the next two blinks. The tuft is clearly held at f618–624, then B withdraws. A's cheek sharpens briefly at the change of direction on f619 in both versions. The neighbouring frames soften with head motion. The nest detail stays continuous. The early pilot f620 sits in the run without an exposure change.
- **f629–647.** The render session restart at f632 coincides with B's blink. Mean image brightness changes by only −0.071/255. A's crest bends into the turn. The tuft compresses twice at the rim, then lifts as the bill opens. Bright points at f628, 634, 639 and 642 are on moss and stalks to the left. The dark blue tail overlaps the moss in projection.

[Opening blinks](qa/birds2/blink1.png) · [Landing and settling blinks](qa/birds2/eyes2.png) · [Paired blinks](qa/birds2/eyes3.png) · [Crest](qa/birds2/crestB3.png) · [Wing](qa/birds2/wingA3.png) · [Handoff](qa/birds2/exchange.png) · [Moving cheek](qa/birds2/cheekX.png) · [Straw at the handoff](qa/birds2/strawx.png) · [First tuck](qa/birds2/turn1.png) · [Moss points](qa/birds2/alerts5.png)

- **f648–657.** The bill tip descends into the bundle. B's eyes close as A holds its lids shut. The crest tips sharpen at f654 as the head slows in both versions. A's finer crest shows a larger change in fine detail, with no missing feathers.

[Deep tuck](qa/birds2/press2.png) · [Crests, original above new](qa/birds2/peak654.png) · [Moss and tail](qa/birds2/moss6.png)

- **f658–667.** Both eye reflections return as the birds reopen their eyes. A tiny warm fleck below B's folded wing at f665 (1462, 698) reaches luma 201. Four pixels exceed 160. A faint warm sliver is present at this moving edge in adjacent images. A small glint can be seen for one frame at native size, away from the bill contact. No repeat or broad flash. Keep f665.

[Eye closures and reopening](qa/birds2/eyes4.png) · [Last push](qa/birds2/tuck3.png) · [f665 in context](qa/birds2/detail665.png) · [f665 at 4×](qa/birds2/pin665.png)

- **f668–686.** A leaves the tuft in the near rim, then lifts. The white tail patch passes across the marked hose at f675–677. The neighbouring frame changes at the bill tip near f679 and f683 follow head motion. The multiple small highlights on the rim at f678 coincide with a moving shadow in both versions. The next four blinks close and reopen without a stuck lid or catchlight.

[Release](qa/birds2/release.png) · [Tail overlap](qa/birds2/behindTail.png) · [Blinks](qa/birds2/eyes5.png) · [Recovery](qa/birds2/recover.png) · [Rim glints](qa/birds2/pin8.png) · [Tail and bill motion](qa/birds2/jump8.png)

- **f687–705.** A closes its bill after the chirp by f693. The centre of the cage (x1010–1034, y421–457) changes from luma 26.4 at f693 to 187.1 at f694, dips to 42.2 at f697, and rises again to 189.2 at f702. The flash is intentional. At those three lit frames, mean luma in this small patch is within half a level of the original on a 0–255 scale. A small difference in shadow on the moss at the extreme left at f697 coincides with the tail passing above it. No second exposure jump at the change of master.

[Chirp](qa/birds2/chirp.png) · [First light in both versions](qa/birds2/firstLight.png) · [Flash, dip and rise](qa/birds2/lampRise.png) · [Tail near the left edge](qa/birds2/edgeLamp.png)

- **f706–720.** Both birds have open, near-black eyes with distinct highlights by f716. The last two blinks close at f712 and f714. The early pilot f716 and final session’s f720 sit in sequence. Mean full-image luma changes by −0.018/255 at f720. The lamp centre finishes at 200.5/255. The new straw is visible at the lower rim with a little grain, particularly in the isolated warm point at f706 (1322, 1020).

[Last four blinks](qa/birds2/eyes6.png) · [Crest in final light](qa/birds2/lateCrest.png) · [Late straw](qa/birds2/lateFine.png) · [f706 point](qa/birds2/latePin.png) · [Last ten frames](qa/birds2/finish.png) · [Final frame overview](qa/birds2/last.png)

## Paired measurements

All 181 adjacent beauty pairs were compared with the original same-frame pairs. On the 0–255 luma scale, median absolute frame-to-frame change over the birds decreases from 20.0 to 18.6. The median motion-corrected change in fine detail goes from 2.50 to 2.28 on the birds, 2.48 to 2.28 at the body edges, 3.62 to 3.82 on the crest and 2.18 to 3.10 on the nest. Background values move from 0.84 to 0.87. Fine straw shows the greatest increase, partly from adding visible strands. The change is consistent through the shot. Individual points do flicker on the finest tips. No sustained crawling or broad flash was found.

[Pair summaries and measured light response](qa/birds2/readout.json) · [Per-frame differences](qa/birds2/deltas.json) · [Motion-corrected detail](qa/birds2/fine.json) · [Projected eye and feather positions](qa/birds2/pose.json)

## Wire and wipe

All 70 wire frames decoded. Compared the old and new wire on every frame. There are small pixel coverage differences, averaging under 0.41 levels per frame outside the birds after 24 px smoothing. No changed background contours were apparent. The actual render log lists BIRD_A_fuzz, BIRD_B_fuzz and NEST_fine as hidden. Native wire crops confirm the clean rim and crest.

Reviewed all 17 return positions at f539–555 in full-height, native-size strips with the rule removed, including the zero-width wire end. The split joins the bill at f547, crest and shoulder at f548 and tail at f549–550. No visible broken outline or offset in time. Full-frame registration at zero offset is at least 95.65% of the best local match. For the bird alone, the largest discrepancy at its crossing is at the moving bill at f547, where a shift of two pixels left and one down scores higher. The bevel and blurred edges limit registration precision. I see no reason to move it. In wire the dark eye area reads as the same ink tone as the lid. No claim about eye reflections is possible there.

[Arrival](qa/birds2/approach.png) · [Wire movement](qa/birds2/wirefold.png) · [Wire eyes](qa/birds2/wireEyes.png) · [Old and new nest](qa/birds2/wireRim.png) · [Old and new crest](qa/birds2/wireCrest.png) · [Native f539–546](qa/birds2/seam539.png) · [Native f547–555](qa/birds2/seam547.png) · [Bird crossings](qa/birds2/match.png) · [Edge registration](qa/birds2/marks.json) · [Wire differences](qa/birds2/wire_diff.json)

## Provenance

The logged paths, master release and controls match. Camera, controls, light script, wipe and pull match the original exports. Verified 252 source PNGs, 250 adjacent frame pairs, 248 three-frame windows and 17 overlapping beauty and wire positions. The inspection covered 16 blink events for A and 11 for B, including the wire-only portion. No missing, unreadable, duplicate, frozen or blank images. The six large beauty exposure changes coincide with the landing and lamp cue. No wire exposure alerts. No source, scene or video was changed.

[Source verification](qa/birds2/verification.json) · [Scanner summary](qa/birds2/summary.txt) · [Frame report](qa/birds2/report.json)
