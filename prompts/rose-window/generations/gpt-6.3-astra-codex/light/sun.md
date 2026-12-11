# A day at Saint Alix

The imaginary cathedral stands at latitude 49.000° N, longitude 0.000°, at sea level. The altar is due east. The film follows 23–24 September 2010. [NASA’s lunar phase catalogue](https://eclipse.gsfc.nasa.gov/phase/phases2001.html) gives full moon on 23 September at 09:17 UT, on the day of the [September equinox](https://eclipse.gsfc.nasa.gov/SKYCAL/SKYCAL.html?cal=2010).

## Ephemeris

I used Swiss Ephemeris 2.10.03 with the built-in Moshier calculation. The generation code in work/sky.py calls calc_ut with FLG_MOSEPH, FLG_EQUATORIAL and FLG_TOPOCTR and then converts equatorial to horizontal coordinates with azalt. This follows the [Swiss Ephemeris programming manual](https://www.astro.com/swisseph-download/doc/swisseph.pdf). Azimuth here runs clockwise from true north. Elevation is geometric, without refraction. Rise and set events use the refracted upper limb at 1013 hPa and 14 °C.

The sun rises at 05:47:39 UT at azimuth 89.11°, transits at 11:52:24 at altitude **40.857°**, and sets at 17:56:15 at azimuth 270.59°. At apparent rise and set the centre is below the horizon. For positive geometric solar elevation its direction has no north component on this date. The moon rises at 17:29:35 UT at azimuth 80.47° and crosses the meridian at 00:09:23 on 24 September at 48.03°.

The HTML contains topocentric world vectors every 120 seconds, interpolated and renormalized on playback. With azimuth A and altitude h, a unit vector toward the light is (−cos A cos h, sin h, −sin A cos h). For other explore dates the model uses tabulated daily solar declination and equation of time, and a lower-precision lunar orbit. Interactive seasonal paths are approximate.

## Clock and loop

The camera uses shape-preserving cubic interpolation for the clock. Town motion uses elapsed film seconds directly. The largest clock derivative sampled every 1/600 second is **22,578.7×** at 36.373 s, around 24 Sep 02:31:54 UT. Daylight is compressed most aggressively around the morning-to-noon and afternoon transitions, with slower progress during the flight.

The first solar centre is at azimuth 97.0306°, elevation 6.0000°. Minimizing the three-dimensional chord distance to its direction the next morning gives 06:29:04 UT, azimuth 97.2849°, elevation 5.7044°. The remaining astronomical angular separation is **0.38911°**, roughly 4.8 cm transverse at a 7 m throw. During the final 1.82 s the displayed sun eases back to the opening direction. The last captured frame uses the opening pose and time, which makes the deterministic frames identical. The table retains the uncorrected physical positions. The elapsed celestial interval is about 23 h 59 min 39 s.

Night raises the direct-light compensation by up to log2(400000) or 18.610 stops. The source is selected during twilight and the lunar intensity is multiplied by 1/400000 before compensation. Display gain is applied before the ACES fitted curve. Ambient light, windows and practical lamps have separately controlled responses. This is an exposure model, without calibrated ISO or lux.

## Per-second log

Angles are degrees. ΔEV is the lunar compensation in stops. Gain is the additional linear lens exposure.

| Film s | UT | Sun az | Sun alt | Moon az | Moon alt | ΔEV | Gain |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0 | 23 Sep 06:29:25 | 97.031 | 6.000 | 282.045 | -5.871 | 0.000 | 1.660 |
| 1 | 23 Sep 06:31:34 | 97.440 | 6.348 | 282.449 | -6.198 | 0.000 | 1.640 |
| 2 | 23 Sep 06:35:19 | 98.160 | 6.959 | 283.160 | -6.773 | 0.000 | 1.510 |
| 3 | 23 Sep 06:40:47 | 99.211 | 7.845 | 284.199 | -7.604 | 0.000 | 1.196 |
| 4 | 23 Sep 06:48:12 | 100.642 | 9.041 | 285.613 | -8.724 | 0.000 | 1.245 |
| 5 | 23 Sep 06:56:10 | 102.191 | 10.320 | 287.145 | -9.919 | 0.000 | 1.266 |
| 6 | 23 Sep 07:04:43 | 103.866 | 11.684 | 288.803 | -11.189 | 0.000 | 1.293 |
| 7 | 23 Sep 07:13:08 | 105.536 | 13.020 | 290.455 | -12.429 | 0.000 | 1.357 |
| 8 | 23 Sep 07:21:36 | 107.229 | 14.349 | 292.131 | -13.659 | 0.000 | 1.282 |
| 9 | 23 Sep 07:29:16 | 108.782 | 15.545 | 293.668 | -14.761 | 0.000 | 1.263 |
| 10 | 23 Sep 08:21:44 | 119.968 | 23.367 | 304.704 | -21.880 | 0.000 | 1.297 |
| 11 | 23 Sep 10:42:30 | 157.392 | 38.618 | 340.467 | -35.012 | 0.000 | 1.327 |
| 12 | 23 Sep 11:37:21 | 175.028 | 40.754 | 356.599 | -36.555 | 0.000 | 1.273 |
| 13 | 23 Sep 11:55:29 | 181.016 | 40.852 | 2.012 | -36.529 | 0.000 | 1.214 |
| 14 | 23 Sep 12:01:10 | 182.894 | 40.818 | 3.706 | -36.465 | 0.000 | 1.117 |
| 15 | 23 Sep 12:05:03 | 184.181 | 40.778 | 4.866 | -36.406 | 0.000 | 1.123 |
| 16 | 23 Sep 12:09:21 | 185.595 | 40.717 | 6.140 | -36.327 | 0.000 | 1.017 |
| 17 | 23 Sep 12:13:46 | 187.050 | 40.636 | 7.451 | -36.230 | 0.000 | 1.016 |
| 18 | 23 Sep 12:18:36 | 188.633 | 40.526 | 8.877 | -36.105 | 0.000 | 1.043 |
| 19 | 23 Sep 12:24:45 | 190.639 | 40.356 | 10.684 | -35.920 | 0.000 | 1.083 |
| 20 | 23 Sep 12:31:48 | 192.930 | 40.117 | 12.748 | -35.670 | 0.000 | 1.084 |
| 21 | 23 Sep 12:39:18 | 195.345 | 39.815 | 14.926 | -35.362 | 0.000 | 1.154 |
| 22 | 23 Sep 12:48:00 | 198.117 | 39.402 | 17.429 | -34.950 | 0.000 | 1.156 |
| 23 | 23 Sep 12:57:28 | 201.092 | 38.879 | 20.117 | -34.438 | 0.000 | 1.157 |
| 24 | 23 Sep 13:15:58 | 206.773 | 37.642 | 25.269 | -33.249 | 0.000 | 1.289 |
| 25 | 23 Sep 14:29:03 | 227.088 | 30.409 | 43.955 | -26.445 | 0.000 | 1.283 |
| 26 | 23 Sep 15:35:24 | 242.687 | 21.496 | 58.633 | -18.052 | 0.000 | 1.260 |
| 27 | 23 Sep 16:24:44 | 252.984 | 13.995 | 68.446 | -10.907 | 0.000 | 1.250 |
| 28 | 23 Sep 16:53:48 | 258.708 | 9.366 | 73.923 | -6.456 | 0.000 | 1.250 |
| 29 | 23 Sep 17:11:26 | 262.100 | 6.511 | 77.171 | -3.692 | 0.000 | 1.236 |
| 30 | 23 Sep 17:29:32 | 265.542 | 3.556 | 80.466 | -0.817 | 0.000 | 1.206 |
| 31 | 23 Sep 17:46:05 | 268.670 | 0.839 | 83.458 | 1.840 | 0.526 | 1.192 |
| 32 | 23 Sep 18:11:03 | 273.378 | -3.257 | 87.957 | 5.873 | 16.573 | 1.206 |
| 33 | 23 Sep 18:48:13 | 280.474 | -9.314 | 94.721 | 11.903 | 18.610 | 1.278 |
| 34 | 23 Sep 19:10:29 | 284.833 | -12.884 | 98.867 | 15.499 | 18.610 | 1.404 |
| 35 | 23 Sep 19:45:11 | 291.881 | -18.292 | 105.562 | 21.020 | 18.610 | 1.586 |
| 36 | 24 Sep 00:24:07 | 10.572 | -40.864 | 185.371 | 47.972 | 18.610 | 1.327 |
| 37 | 24 Sep 05:23:53 | 84.936 | -4.953 | 265.459 | 14.563 | 18.610 | 1.253 |
| 38 | 24 Sep 06:10:01 | 93.664 | 2.598 | 274.036 | 7.309 | 0.000 | 1.240 |
| 39 | 24 Sep 06:23:28 | 96.219 | 4.795 | 276.508 | 5.203 | 0.000 | 1.357 |
| 40 | 24 Sep 06:29:04 | 97.285 | 5.704 | 277.535 | 4.331 | 0.000 | 1.660 |
