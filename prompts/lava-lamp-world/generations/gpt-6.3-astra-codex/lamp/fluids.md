# The lamp and its working fluids

## Physical reference

The reference is the Premier 52 oz lamp. [LAVA's bulb chart](https://lavalamp.com/Faq/) and [instruction sheet](https://www.lavalamp.com/wp-content/uploads/2023/12/8.14.2023-Lava-Lamp-US-Instruction-Manual-.pdf) specify a 16.3 inch lamp, 40 W A15 incandescent, E26, 270–350 lm and 2300 K. A [52 oz product listing](https://www.schylowisp.com/The_Original_Lava_Lamp_Large_52oz_163_Vivid_Twilight_Classic_Liquid_Motion_Lamp_Orange_Lava_and_Purple_Liquid_Item_5119_Amazon_Exclusive/p/445155/) gives a 6 inch envelope and 5.8 inch foot. The mesh spans −127 to +287 mm vertically, 148 mm across the foot and 147.2 mm at the belly. The profile, wall and fill heights are estimates. The copper-coloured helix makes 137 turns at mean radius 48 mm. Its colour is an art choice. [Walker, US3570156A](https://patents.google.com/patent/US3570156A/en) describes the divergent and convergent sides and a coiled-wire surface tension breaker.

One modelling unit is a millimetre. The ground datum is the surface of the pool. The hot bulb is represented radiometrically by a source below that surface, inside the metal base. The rendering omits a separate visible filament mesh.

## Material inputs and limits of the data

The [ACS account of the commercial formula](https://cen.acs.org/articles/86/i7/Lava-Lamps.html) describes a trade secret. These are working proxies for a density-adjusted paraffin mixture and a water carrier. This is a graphics model, with no assumption that the ingredients or fitted constants describe the current retail fill.

| Input | Value used | Basis |
|---|---:|---|
| Reference density | Both phases 987.7 kg/m³ at 50 °C | Water reference and assumed neutral point. [GB2524156B, p. 4](https://patentimages.storage.googleapis.com/00/52/0d/0560f83e11cd84/GB2524156B.pdf#page=4) describes the wax becoming lighter than water around 40–50 °C. This blend density is fitted, not a measured paraffin density. |
| Carrier expansion | 0.000456 K⁻¹ | Secant fit to 992.22 and 983.20 kg/m³ at 40 and 60 °C in the [water table](https://volupe.com/support/air-and-water-properties/). |
| Wax expansion | 0.000900 K⁻¹ | Effective value from the [VideoPhysics lamp model](https://www.videophysics.com/lava-lamp). |
| Dynamic viscosity | Carrier 0.00055 Pa s, molten wax 0.00342 Pa s | Carrier frozen near 50 °C between tabulated 0.6527 and 0.4660 mPa s. Wax from [Selvakumar et al., Table 1](https://research.birmingham.ac.uk/files/193967064/SelvakumarR2023Melting.pdf#page=4). That table's pure paraffin density, 760 kg/m³, would never sink in water. |
| Interfacial tension | 0.008 N/m | Approximate surfactant plateau from [APTEFF 48, Fig. 1](https://doi.org/10.2298/APT1748221M), paraffin oil against aqueous SDS at 30 °C. Extrapolated to hot wax. |
| Optical indices | Air 1, carrier 1.333, glass 1.52 | [OpenStax table A19](https://texascourses.org/resource/reference-tables), room temperature water and crown glass. [Paraffin oil](https://www.sigmaaldrich.com/AS/en/product/sial/76235) has nD 1.473. Wax is treated as a diffuse, scattering surface. There is no transmitted geometric ray through wax. |

For each phase the law is ρ(T) = 987.7 / [1 + β(T − 50)]. At 40 °C, wax and carrier are 996.67 and 992.22 kg/m³. At 60 °C they are 978.89 and 983.22 kg/m³. The solver compares the wax's own temperature against the local carrier temperature. Temperature and density refer to the moving mixture, including supercooled liquid, without explicit latent heat.

## Solver

The deterministic track integrator uses a 20 ms fixed step. It pre-rolls several cycles and stores a complete periodic orbit. The bath goes from 57 to 43 °C over the column. The bottom heat target reaches 68 °C at 40 W and the cap target is 32 °C. Thermal relaxation varies from 24 s in the interior to 4 s at contact. These time constants and the mean loss to the wall are fitted. A separate heat equation in the glass is omitted. Each phase-shifted seed reads its own interpolated height, velocity and temperature. Smaller tracks are synchronised to the principal period by a slight time rescaling.

An interfacial seed at the bottom grows at the positive part of the Rayleigh–Taylor rate √[(g Δρ k − σ k³)/(ρ₁+ρ₂)] with a 105 mm wavelength. This selected long mode represents the finite pool. Below threshold its amplitude stays fixed. For a released blob, the drag closure is Cᴅ = 0.5 + 24/Re, Re = 2r ρ |U| / μ. Balance gives 0.5 U² + 12μ U/(rρ) = 8rg |Δρ|/(3ρ). The code solves the positive root and applies the sign of buoyancy. A 0.16 mobility at 14.5 mm radius, varying as 1/√r, represents return flow and confinement. Velocity responds over 0.38 s. The model gives about 14–15 mm/s in ascent and 8–10 mm/s on descent, comparable in order of magnitude to [VideoPhysics' 17.8 mm/s example](https://www.videophysics.com/lava-lamp). That comparison is to a published model, not independent tracking of this lamp.

At the cap height is constrained until cooling reverses the drive. At the bottom a 2.4 s capture and collapse stands in for film disruption and reheating on contact with the coil. The tangential currents, contact pairings and lateral trajectories are choreographed. In the opening pair, contact is delayed by a fitted film drainage interval of 0.145 s. A common growing ridge displaces the shorelines and bridge ends. Both lobes share one subsequent descent. The birth pair has two warm heads, an underlying pool connection, and a separate lateral bridge on the neck. Its Rayleigh–Plateau closure uses 5.3 times [√(ρa³/σ) + μwax a/σ] at a = 4.5 mm, about 0.572 simulated seconds, with the remaining radius scaled by time-to-break to the 2/3 power. The script chooses when that mode begins. The bridge separates at 18.6 s. The neck and pool connections are geometric approximations. This is neither a conservative surface reconstruction nor a general collision solver. Secondary worlds can overlap in projection and some may interpenetrate at the top.

## Light

The illumination model uses upward bulb radiance, a height- and temperature-dependent scattering length, a thickness approximation in wax, and exponential extinction with coloured in-scattering in the carrier. A shader samples the rendered world with the refracted air/glass/water direction and a Schlick term at the vessel. Highlights, streaks, room reflections, indirect bounce and the far wall are approximations. This is a screen-space optical model. The lantern and window shaders act as bright local transmission and emissive accents. They do not trace a path to the bulb. There are no other scene lights. The rough metal and wood shaders, chromatic fringe, lens blur, antialiasing and grain are procedural.

