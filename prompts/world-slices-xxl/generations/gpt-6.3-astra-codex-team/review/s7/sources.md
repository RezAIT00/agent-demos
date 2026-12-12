# Section 7 • Two migrations

The section for this revision sits at z=3587 on the Kenya–Canada blade, between the two outward-facing ground frames. Its entrance is in the open cut. Everything in the images is generated from the same mesh and animation code as the flight.

## Reference decisions

- [University of Michigan on blue wildebeest](https://animaldiversity.org/accounts/Connochaetes_taurinus/) informed the sloping back, raised shoulders, blade-shaped dark stripes, whiskery beard and laterally spreading, upturned horns. The ford has 120 animals of different sizes. Their strides are driven by distance travelled, with separate timing for each leg and movement in the tail and head.
- [Alaska Department of Fish and Game's coho description](https://www.adfg.alaska.gov/index.cfm?adfg=cohosalmon.printerfriendly) informed newly returned silver fish, a darker spotted upper back, 0.69 m nominal adult length and a pale lower flank. The coho have individual scale, phase and lane, a flexing tail and a coordinated lateral turn. They swim in the opposite blade direction to the herd.
- [University of Michigan on the aardvark](https://animaldiversity.org/accounts/Orycteropus_afer/) informed the projecting muzzle, long ears, stout forefeet and tapered tail. The animal occupies an exposed den inside the ferruginous red bank, with dark volcanic rock behind it.

## Layout and timing

The shallow ford is at blade y≈1.96 and the opposite riverbed near y≈−1.5, a separation of about 3.5 m. The gallery stands on a 2.63 m wide plank deck at y=−0.958. Two lines of open trusses repeat at 5.88 m centres with a glazed skylight, window frames and caged work lamps. A ranger kneels at x=0.184, z=3594.79. The dented blue lip of a cream mug, the folded survey sheet, shoulder radio and field flask are modelled at human scale.

The A-side keys pass the herd, then the roots, then the ranger and pull out across the two runs. The B-side keys follow the front lane as the school swerves at 130.21 s. The same opposing currents rotate with the surrounding rock at the Turn. Other useful bookmarks are `ford`, `gallery`, `ranger`, `mug`, `run`, `mouth` and `den`. The den lies at x=11.54, y=0.902, z=3598.46.

## Limits

The deep reach of each river is compressed to fit the gallery mouth, with channels disappearing behind the side buttresses. The underground animals are a local procession separate from those on the two surfaces. Hooves, falling laterite, tea ripples, the ranger's glance and the shoal turn share a timed response. They use procedural motion and scattering instead of a physical pressure solver. The gallery can be approached from the cut. Walkable transitions and spatial audio are shared engine responsibilities.


## Geometry checks

The section-only CPU pass visited 77 mesh objects and counted approximately 1.88 million triangles before camera culling, including 609 coho. Water shafts share one instanced submission. The tested vertex buffers and instance matrices contained finite coordinates. Comparing transforms at 146.72 s before and after visits to 74.21 s and 58.53 s gave identical results.

A 90 Hz local sweep against CPU triangles estimated the nearest tested surface at 0.74 m on the A side (74.13 s) and 0.83 m on the B side (130.66 s). It used the shared monotone cubic interpolation in rotated coordinates. It excludes shader-animated fish and herd, particles, light volumes and other sections.


## Visual review

Inspected the supplied 1920×1080 painted chamber and underwater cut as lighting and depth references. The gallery proof now shows the full hoof line, the ranger and the inverted coho together. The viewer can see fish moving through the rear windows while looking at the ranger. Adjusting the Canada lens left space for the front coho's tail during its turn. The densest part of the shoal still has occasional silhouette overlaps. The compact den and the repetition of the trusses are visible from the off-axis approach.
