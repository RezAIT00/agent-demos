# RAIN  core/rain.py  (v1 works; looks still improve under the same calls)
- `S.rain()` after S.camera(). All time from CAM (S.time), pure function of frame. Real-time shots (S10) switch to streaks by themselves.
- `density, size` (size 1.5-2 in wides), `layers=('near','mid','far')`, `near/mid/far=dict(count=,size=,density=,box=)`, `clear=.12` (m to lens), `avoid=[((x,y,z),r)]`, `wind=(.9,.25)`.
- `splash=(x0,x1,y0,y1)` region of crowns/jets on the water (exactly on the ripple centres), None = off; `splash_density, splash_size`.
- `impact=[a,b]` (collections/objects): rain bursting off helmets, shoulders, blade; `hits=1400` at once, `impact_kw=dict(size=,spread=,up=,box=((lo),(hi)))`. Baked at build frame: static surfaces.
- `drip=[a,b]` (collections: finds hanging edges itself) or `[(x,y,z),...]`: drops that swell, hang and fall.
- `time={frame: seconds}` own time curve.
- Ripples: `from rain import ripple_group` -> node group RAIN_Ripples (Strength, Density -> Normal, Height). S.rain() keys its time.
- Materials: `rain.water_glass()` = RAIN_Water, clear IOR 1.333, turns soft when out of focus. `RAIN_WaterMid` = with 10 % back-light scatter.
- S01 = TWO passes of the same file. 1) `--set mode=plate --exr --tag plate --out render/plates/S01 --range 1-108 --step 1` (full res EXR `S01_plate_####.exr`). 2) normal render (frames 1-78 need the drop; from f79 the frame IS the plate, 1:1).
