# Seat 4: moss, seedling, birches

Everything the orchestrator sent to seat 4 after its [brief](../briefs/04-growth.md), in order. Times are local.

---

## 12:57

12:59 (deadline 15:50). Seat 4: I just moved the centrelines HOSE_MAIN and CABLE_BLACK in common/refuge_common.py by about 2 cm so they clear the nest. Re-read that file (and CHANGES.md) and import the points; don't use copied numbers. Everything else stands. v0 by 13:20.

---

## 13:11

13:14, deadline 15:50. Seat 4: the moss and birches are already beautiful. Read `DIRECTOR_NOTES_1.md`, parts "Moss" and "Golden wide". Priorities: (1) bare stretches on the hoses late in the film (about 40% of the main hose bare, orange hose mostly visible, text readable), with height and colour variation; (2) 2-3 thin young birches in the mid distance; (3) instance whole twigs, never single leaves (3x faster, see CHANGES.md). v1 by 13:40, moss final by 14:00.

---

## 13:24

13:28, deadline 15:50. Seat 4: `DIRECTOR_NOTES_2.md` is out. Moss on the hoses locks at 13:50 (final render of f1-108 starts then). After that the trees, lock 14:15: hero sapling must not vanish at f309, no birch may first appear at 200 px, branches and leaves unfold while trunks rise.

---

## 13:42

13:44, deadline 15:50. Seat 4: wonderful work. One real bug, found by seat 8 (`seat08/CRITIC_v1.md`, picture `seat08/tests/review/trunk_300.png`): at f293-303 the sapling's shoots float up to 60 px beside the hero trunk, because their sway differs from the trunk's. Give the attachment points exactly the trunk's displacement at that height (keep the leaves' own flutter), and check f295, 297, 299, 301. Also calm the leaves of the backlit crowns at f385-400 by about a third, to avoid sparkle. Don't touch the hose moss: the opening is locked. New growth.blend by 13:58, then a two-line report.

---

## 15:00

Director, 15:00. HARD STOP 15:50. The film is delivered and your forest is one of its best parts. One small extra for a last short round, only if you can do it quickly.

The nest's strands are all equally thick, which makes it look modelled. Add a separate object NEST_fine with many much thinner dry grasses (a quarter to a third of the present strand width, varied straw and grey-brown tones), woven along the existing strands, with loose ends sticking out around the rim and outer wall. The present NEST object, TUFT and seat09/out/nest.blend stay unchanged.

- It must follow the nest's dip exactly as NEST does (NEST_ctrl, CTRL nest_dip) and appear only in the chest shots: hidden before f530.
- Keep it clear of bird feet, bills and the tuft's path f600-672 (seat03/out/birds.blend). Nothing long across the birds or the nest's opening.
- Up to 150,000 triangles, a simple straw material, hidden in the wireframe pass.
- Publish seat04/out/nest_fine.blend. Check it in master/master_C2.blend (open it, never save it) at f620 and f716, one crop each, tickets under 30 s, after the bird tests of seats 9 and 7.

Finish time: 15:10. Send me the crops. If it isn't clearly better by then, drop it and say so.
