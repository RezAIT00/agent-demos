from pathlib import Path
import json, math, datetime
read=lambda p: json.loads(Path(p).read_text(encoding='utf-8-sig'))
save=lambda p,s:Path(p).write_text(s,encoding='utf8')
sky=read('work/records.json')
def stamp(h):
 return (datetime.datetime(2010,9,23)+datetime.timedelta(seconds=round(h*3600))).strftime('%d Sep %H:%M:%S')
table=[]
for t,h,sa,se,ma,me,ev,g in sky['out']:
 table.append(f'| {t} | {stamp(h)} | {sa:.3f} | {se:.3f} | {ma:.3f} | {me:.3f} | {ev:.3f} | {g:.3f} |')
save('light/sun.md',f"""# A day at Saint Alix

The imaginary cathedral stands at latitude 49.000° N, longitude 0.000°, at sea level. The altar is due east. The film follows 23–24 September 2010. [NASA’s lunar phase catalogue](https://eclipse.gsfc.nasa.gov/phase/phases2001.html) gives full moon on 23 September at 09:17 UT, on the day of the [September equinox](https://eclipse.gsfc.nasa.gov/SKYCAL/SKYCAL.html?cal=2010).

## Ephemeris

I used Swiss Ephemeris 2.10.03 with the built-in Moshier calculation. The generation code in work/sky.py calls calc_ut with FLG_MOSEPH, FLG_EQUATORIAL and FLG_TOPOCTR and then converts equatorial to horizontal coordinates with azalt. This follows the [Swiss Ephemeris programming manual](https://www.astro.com/swisseph-download/doc/swisseph.pdf). Azimuth here runs clockwise from true north. Elevation is geometric, without refraction. Rise and set events use the refracted upper limb at 1013 hPa and 14 °C.

The sun rises at 05:47:39 UT at azimuth 89.11°, transits at 11:52:24 at altitude **40.857°**, and sets at 17:56:15 at azimuth 270.59°. At apparent rise and set the centre is below the horizon. For positive geometric solar elevation its direction has no north component on this date. The moon rises at 17:29:35 UT at azimuth 80.47° and crosses the meridian at 00:09:23 on 24 September at 48.03°.

The HTML contains topocentric world vectors every 120 seconds, interpolated and renormalized on playback. With azimuth A and altitude h, a unit vector toward the light is (−cos A cos h, sin h, −sin A cos h). For other explore dates the model uses tabulated daily solar declination and equation of time, and a lower-precision lunar orbit. Interactive seasonal paths are approximate.

## Clock and loop

The camera uses shape-preserving cubic interpolation for the clock. Town motion uses elapsed film seconds directly. The largest clock derivative sampled every 1/600 second is **{sky['max']:,.1f}×** at {sky['sl'][0]:.3f} s, around {stamp(sky['sl'][1])} UT. Daylight is compressed most aggressively around the morning-to-noon and afternoon transitions, with slower progress during the flight.

The first solar centre is at azimuth 97.0306°, elevation 6.0000°. Minimizing the three-dimensional chord distance to its direction the next morning gives 06:29:04 UT, azimuth 97.2849°, elevation 5.7044°. The remaining astronomical angular separation is **0.38911°**, roughly 4.8 cm transverse at a 7 m throw. During the final 1.82 s the displayed sun eases back to the opening direction. The last captured frame uses the opening pose and time, which makes the deterministic frames identical. The table retains the uncorrected physical positions. The elapsed celestial interval is about 23 h 59 min 39 s.

Night raises the direct-light compensation by up to log2(400000) or 18.610 stops. The source is selected during twilight and the lunar intensity is multiplied by 1/400000 before compensation. Display gain is applied before the ACES fitted curve. Ambient light, windows and practical lamps have separately controlled responses. This is an exposure model, without calibrated ISO or lux.

## Per-second log

Angles are degrees. ΔEV is the lunar compensation in stops. Gain is the additional linear lens exposure.

| Film s | UT | Sun az | Sun alt | Moon az | Moon alt | ΔEV | Gain |
|---:|---|---:|---:|---:|---:|---:|---:|
"""+'\n'.join(table)+'\n')
projection=read('work/throw.json')
rows=[]
for label,key in [('Shortest','lowest'),('Longest','highest'),('East maximum','east'),('West maximum','west'),('South maximum','south'),('North maximum, moon','north')]:
 d,i,x,y,z=projection[key]
 rows.append(f'| {label} | {i/60:.1f} | ({x:.2f}, {y:.3f}, {z:.2f}) | {d:.4f} | {d*.0093*1000:.2f} |')
save('light/projection.md',f"""# Projection and scale

## Geometry

Coordinates are metres. Positive X is south, positive Y up, negative Z east. The nave is 16 m wide and 36 m long. The east and west fronts are at Z = −14 and +22. Their roses are centred 10.61 m above the datum with a glazed radius near 5.83 m. Three lancets extend from Y = 0.22 m toward the lower rim. The north and south walls are at X = −8 and +8, with roses centred at Z = 0 and Y = 7.36 m. The clustered piers stand at X = ±4.64 m every 4 m except at the crossing. The floor rises to Y = 0.065 m over the three steps between Z = −0.94 and −0.80 m.

For a surface point P and unit source direction d, intersect P + t d with the two vertical wall planes facing the source. Keep the nearest positive distance t and use the in-plane horizontal coordinate and the hit height to sample the aperture. Finite disc size gives a transverse footprint of about **0.0093 t** for a nominal 0.53° diameter. Mip selection is log2 of this width times 128 texels per metre. The finest level limits spatial resolution to about 7.8 mm. A 25 m throw therefore gives 232.5 mm, a 7 m throw about 65.1 mm. The beam footprint along a horizontal floor is foreshortened in reverse by 1/sin h, with 11.47× stretch at 5° and 9.57× at 6°.

The opening canal lies near (−0.863, 0, −7). Its ray travels about 7.09 m and crosses the east glass close to 0.74 m high. At this elevation the lowest part of the circular rose itself would reach a horizontal floor more than 45 m away. I used the low coloured lights of the central east lancet for the opening triplet, and the west lancets for much of the long sunset light. The high rose illuminates elevated masonry. This is a departure from attributing the opening directly to the circular window.

## Sampled throws

The reproducible survey in work/instrument.cjs samples every sixth frame on a 10 cm floor grid and 10 × 20 cm end-wall grids using the generated aperture alpha, the active direction and the simplified pier test. It accepted {projection['N']:,} sample rays. The values below are sampled extrema for these receivers, including moonlight, before the minimum texture-filter width. They do not bound every possible point arbitrarily close to the glass. Broadening is transverse to the ray.

| Case | Film s | Receiver (X, Y, Z) m | Throw m | Disc width mm |
|---|---:|---|---:|---:|
"""+'\n'.join(rows)+"""

## What the shaders do

Stone receives the aperture at its own surface coordinates. Miniature components share the sample at their foundation to keep a house attached to the ground. Paving rises first, architectural mass follows, and the small inhabitants and lamps use a higher threshold. Falling light traverses those ranges in reverse. Different parts of a building can share a threshold. The limited number of stages and footprint samples can be seen along fast edges.

The analytic pier test approximates a cluster by a 0.54 m radius cylinder. A camera-centred 2048² orthographic map follows the selected source for direct shadows. A depth-aware 24-sample volume integral draws the shafts with seeded density, with additional geometry for motes. The implementation does not ray-trace every carved occluder for every scatter sample. Occlusion, coloured spill and emissive bounce are approximations. The north aperture casts no direct solar image on this date. The far edge of the south projection can reach toward the north side, where the strip of floor against the wall is bare.

The vertical sensor dimension in the lens approximation is 24 mm. The camera derives focal length from angle of view and computes a circle of confusion using subject distance, focus distance and f-number. A finite disc gather approximates bokeh and is capped at 19 render pixels. Offline rendering accumulates two or four linear-light samples before tone mapping, reducing the shutter interval during the fastest camera moves. A deterministic fine grain follows conversion to display colour.
""")

