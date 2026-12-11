# Contact model and checks

The game is integrated in deck coordinates at 2,000 Hz (0.5 ms), with millimetres, seconds and kilograms. Render poses interpolate adjacent stored states. The camera and train have their own motion. No time curve places the ball along a precomputed route. The planar solver has explicit ramp, airborne, bumper dwell, catch, reserve and eject states. It does not integrate the full electromechanical assemblies or arbitrary 3D rigid bodies.

## Sphere and deck

[PB116 specifications](https://www.marcospecialties.com/pinball-parts/PB116) give m = 0.080 kg and r = 0.01349375 m. The [solid sphere inertia and incline result](https://mochizuki-tus.github.io/UnivPhys_Textbook_EN/ch10_rigid_body.html) give I = 2mr²/5 = 5.82660125 × 10⁻⁶ kg m². With g = 9.80665 m/s² and [6.5° pitch](https://sternpinball.com/wp-content/uploads/2018/11/Wheel_of_Fortune_Manual.pdf#page=21), downhill acceleration before friction is 1.1101443 m/s².

The two rolling components are stored as equivalent surface velocities. Each step adds gravity and measures the slip vector between translation and surface motion. The friction impulse per mass is limited to the smaller of 0.105 g cos θ Δt and slip/3.5. Translation loses this impulse, angular surface speed gains 2.5 times the impulse, from mr²/I. This clamp admits static rolling without alternating the sign of slip. There is no extra rolling resistance. The kinetic coefficient is a design estimate for a clean lacquer surface. At a contact a separate spin component exchanges tangential impulse, capped at 0.13 times the normal impulse. Drawn orientation accumulates two roll angles. The reflection is sampled afresh.

## Check from rest

In a clear lane the centre begins one radius from Z = 0 and stops being timed at the pivot line Z = 941. Travel is 0.92750625 m. Pure rolling gives a = 5g sin θ/7 = 0.79296021 m/s² and t = √(2s/a) = 1.529493804 s. Running the same roll function until the crossing took 3,059 steps, or 1.529500 s. Difference +0.006196 ms. This checks the integrator against its analytic limit, without obstacles. See [checks.json](checks.json).

## Rebound

Reference ranges come from [Visual Pinball's material recommendations](https://github.com/vpinball/vpinball/blob/master/docs/PhysicValues.txt). They are pinball solver values and should not be interpreted as laboratory measurements of these particular fabricated surfaces. The table uses e = 0.80 for energized rubber fronts before the kick, 0.40 for wood, 0.45 for steel guides and guide ends, 0.55 for flipper rubber while moving or down and 0.14 for the damped catch at the upper stop. The 0.75 shooter exit, 0.42 wire, 0.78 equal-mass ball rebound and 0.12 pre-kick bumper response are design estimates. Sub-60 mm/s contacts have zero normal bounce. Impact audio gates at 58 mm/s with a 16 ms repeat lockout per part and ball.

A drop leaf yields forward. With steel ball mass m, effective moving leaf mass M and plastic e = 0.36, the post-contact forward ratio (m − eM)/(m + M) is 0.81 for M = 12.99 g. The impulse routine represents that one-dimensional forward transfer using a signed response of −0.81 and immediately opens the collision gate. The art yields longitudinally up to 12 mm while the initial spring stroke takes 22 ms. The bank resets after 270 ms, rising over about 106 ms. The wind paddle takes 12% of longitudinal speed. Its displayed angle approaches 42 radians with a 0.25 s decay time.

## Actuation and energy check

The [Stern coil reference](https://sternpinball.com/wp-content/uploads/2018/11/CSIManual.pdf#page=63) lists a 3.6 Ω 23-800. A [50 V application](https://bmigaming.com/Games/Manuals/stern-pinball/acdc-le-pinball-machine-service-manual-1-stern-pinball.pdf#page=12) and [measured coil data](https://mayapinball.com/papers/pinball-coil-data/) motivate a reference L ≈ 16 mH, using 25 nH/turn² × 800². For a single pulse use τ = L/R = 4.44 ms, I(t) = 50(1 − exp(−t/τ))/3.6. The source delivers E = 50²/R × (T − τ(1 − exp(−T/τ))). At T = 18 ms this is about 9.47 J. A ball initially at rest receives speed √(2ηE/m). These are equivalent work fractions for chosen mechanism strengths. Coil travel, magnetic saturation, impact angle and heat loss have no separate model.

| Mechanism | Model speed or impulse per mass | Equivalent fraction at 18 ms |
|---|---:|---:|
| Three tower rings | 0.860, 0.910, 1.590 m/s radial after 18 ms | 0.31%, 0.35%, 1.07% |
| Harbour sling | 1.380 inward and 0.560 uphill m/s | 0.94% |
| North catapult | 0.590 right and 1.080 uphill m/s | 0.64% |
| Relay kicker | 1.710 m/s at −0.204 rad from uphill | 1.24% |
| Stadium | −0.563, +1.599 m/s after 150 ms hold | 1.21% |
| Hangar | +1.474, −0.669 m/s | 1.11% |
| Automatic rail | 3.615 m/s uphill | 5.52% |

The slings use an instantaneous effective impulse with a 100 ms refractory interval. Tower switches hold through an 18 ms effective pulse. A held socket damps the offset from its seat at 210/s for 40 ms before firing. The elevated highway applies extra downhill acceleration of 0.15g on its rising section. Height comes from the ramp plane. The stadium ejects into free fall from 53 mm above nominal centre height. The two other balls release on the same switch. In play mode the manual spring produces 0.890–3.960 m/s based on charge over approximately 0.92 s. The nudge adds 0.137 m/s laterally and 0.102 m/s uphill. Tilt accumulates 0.4 per nudge, decays at 0.32/s and disables flippers above 1 for 2.5 seconds. These are game design parameters.

The [three-inch flipper family](https://www.actionpinball.com/parts.php?item=03-7253) is modelled by a rotating capsule with a 66 mm centre arm and 10 mm tip radius. Throw = 1.06 rad (60.73°). The power stroke is 31 ms, return 57 ms. Mean powered angular speed is 34.19 rad/s, with 2.257 m/s tip-centre speed. An equivalent 0.000085 kg m² moving assembly stores about 0.050 J at this speed, against 18.4 J of source work at 31 ms. Contact uses velocity at the projected point on the rotating bat. The switch times came from testing candidate hold and release steps. The assumptions are energy checks, not measured force curves.

## Bounds and limitations

The peak recorded planar speed is 3.771163 m/s. At one step that moves the centre at most 1.886 mm, compared with a 26.9875 mm ball. Contacts test proximity against an expanded segment or circle and resolve penetration. A one-way gate, tripped targets, balls in the elevated channel and reserve states use separate collision masks. Small steps reduce tunnelling risk but this is not continuous time-of-impact detection. There is no general proof for arbitrary player trajectories. Contact geometry omits scenic meshes. The moving target art is a visual response to the physical switch opening. Machine impulses, damped capture and reset timing are equivalent rules. No claim of measured solenoid transfer efficiency is made.


## Score audit

The [solver audit](contact-audit.json) repeats the game with additional contact logging. Of the logged notes, 49 refer to contact responses including the firing of the five struck pop rings. Six switches and four releases account for the other notes. The 1,518 low-speed solver steps omitted from the score include contacts maintained under gravity. The 16 ms lockout gates one further orbit impulse at 0.9995 s game time. The audit lists all suppressed steps separately. After a ball crosses Z = 1050 it stops scoring and continues its free fall behind the apron until its top is below the deck.

