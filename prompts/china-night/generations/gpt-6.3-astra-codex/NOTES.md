# Lantern Tide · China at Night

The island is a festival-night montage. Its neighborhoods are condensed and rearranged for the orbit. The four tallest Shanghai landmarks share one height scale. Smaller subjects, including the people, tower spheres, pagodas and roof ridges, are enlarged for readability. The lighting cues, dragon, lantern release and drone choreography are original. Their simultaneous appearance is artistic license, and real displays vary by date.

## Viewing

Open [china-night.html](china-night.html) directly in a WebGL 2 browser. It starts immediately, with a square image centered in the viewport. Internet access is needed for the pinned Three.js 0.180.0 ES module from jsDelivr. There are no image, audio, font, asset or other script dependencies. The companion [china-night.mp4](china-night.mp4) plays offline.

Add `?render=1` for manual control. When `window.ready` is true, `window.renderAt(t)` draws one finished image for a time in seconds. The optional `size` parameter sets the square render dimension in this mode. The capture run used 3240.

## Reference choices

- **Pudong.** [The four tower heights and profiles](https://www.shanghaitourism.org/lujiazui-pudong-skyline/) guided the 0.073-unit-per-metre skyline. Shanghai Tower rises 632 m and turns 120° through its height. The model has a tapered, rounded triangular section with cool blue and white seams, a bright crown and red obstruction lights. [The lighting designer](https://na.traxon-ecue.com/project/shanghai-tower/) describes programmable media lighting and a dot display at the crown. The 492 m Shanghai World Financial Center has a real void below the top bridge and a blue edge treatment. The [Oriental Pearl](https://english.shanghai.gov.cn/en-ShanghaiMust-Visit/20261211/a0abe30a9c7c497ba12a7323ea8836f1.html) reaches 468 m with the mast. Its three shafts support a larger lower globe, a smaller upper globe and the observation capsule, rendered in moving pink and violet bands. Jin Mao's 420.5 m height rounds to the brief's 421 m. Tiers of warm light trace its octagonal setbacks. The contrasting colors draw on [Shanghai by night](https://www.shanghai.gov.cn/english2019/pdf/2021-ShanghaiBasicFacts.pdf#page=62).
- **Huangpu and the Bund.** A warm row of stone facades across the water includes the Customs House clock, the dome of the former HSBC building and the Peace Hotel's green copper pyramid. The [Bund landmark guide](https://www.shanghai.com.sg/places/the-bund) identifies all three. Changing colors on the opposite bank and the illuminated cruise boats produce rippled streaks on the water.
- **Simatai.** [Beijing's description of the evening walk](https://english.visitbeijing.com.cn/article/4JoMRBKIGWo) informed the amber grazing light on the masonry. Paired parapets follow stair treads along a winding ridge. Four internally lit towers have stepped window surrounds, battlements and warm sills.
- **Beijing.** The [Meridian Gate](https://www.dpm.org.cn/Uploads/pdf/2196/T00006_00.pdf#page=1) projects on both sides. The [Hall of Supreme Harmony](https://intl.dpm.org.cn/hallsinfo/374.html?_wap=1) stands above three marble tiers behind it. Gold double eaves, red columns, white rails and a corner tower frame the courtyards and moat. The red wash is inspired by the [2019 Lantern Festival opening](https://www.ecns.cn/hd/2019-02-20/detail-ifzeratr8871607.shtml), a special event. Market signs use color and stripes only.
- **Guilin and the Li River.** [Shanhu Lake](https://myguilin.com/attractions/tworivers.html) is the setting of the nine-storey gold Sun and seven-storey silver Moon pagodas. Here the lake joins the river in front of stepped limestone silhouettes, a stone arch and terraces. Cyan, lilac and green uplights pick out the lower rock faces. [Cormorant fishing](https://myguilin.com/experiences/cormorant-fishing.html) inspired the low rafts with bow lanterns, boatmen and perched birds.
- **Chongqing.** [Hongyadong](https://visitcn.com.cn/en/attractions/chongqing/hongyadong) stacks stilt-house facades against a cliff. Timber posts, warm windows, amber balcony lines and dark ridged roofs distinguish it from the palace.
- **Harbin.** [Ice and Snow World](https://www.harbiniceandsnowworld.com/news/harbin-ice-world-open?lang=en) builds large illuminated ice structures. The castle is an original cluster of faceted spires with cycling pastel light and icy battlements.
- **Xi’an.** The [seven-storey brick pagoda](https://www.travelchinaguide.com/attraction/shaanxi/xian/bigwildgoose.htm) tapers in square stages. Warm floodlighting outlines the cornices above the moving jets of the [North Square fountain](https://www.travelchinaguide.com/attraction/shaanxi/xian/dayan-pagoda-square.htm).
- **Train.** The [Fuxing](https://in.china-embassy.gov.cn/eng/xwfw/zgxw/201709/P020210622243861716734.pdf#page=19) inspired the light body, red waist stripe, dark window band and streamlined ends. A hidden return section closes the route through the mountain.

## Rendering

The scene batches 50,286 solid parts into instanced meshes. A seeded generator lays out masonry, roof tiles, foliage, lights and crowds just once. All 1,554 animated groups are posed from one periodic phase. The camera sweeps ±22.5° with smooth elevation and distance changes. The 288 drones interpolate among sampled lotus, fish and heart outlines. The simulation uses no elapsed-frame integration, temporal noise or feedback buffers.

A 224 × 168 × 160 volume stores overlapping colored light contributions at half-unit spacing. Moving lights supplement it on the water and near the street, train and boats. A 3072² filtered moon shadow map covers static objects. Depth-based ambient occlusion, camera-facing scatter, five bloom scales and an ACES filmic fit finish the linear HDR image. A reflected camera clipped at the waterline feeds all main horizontal water surfaces. Procedural waves distort and stretch its image. The falls use emissive stepped ribbons, moving streaks, droplets and spray. The tiny Xi’an fountain basin is a lit solid with animated jets. Lighting, shadows and reflections are approximations suited to live playback.

## Reproducing the MP4

Run these commands in the delivery directory with Node, Microsoft Edge, FFmpeg and ffprobe on the machine. The capture helper serves the HTML on a randomly chosen 4xxxx port on loopback. Only the movie build uses Playwright.

```powershell
npm.cmd install --no-save --no-package-lock playwright-core@1.66.0
node capture.cjs render 3240 0 3 6 9 1.375 11.966666666666667 1.375 12 3
Move-Item -LiteralPath .\proof\encode.mp4 -Destination .\china-night.mp4 -Force
ffprobe -v error -count_frames -show_streams -show_format -of json china-night.mp4
```

The helper checks the renderer via `WEBGL_debug_renderer_info` and rejects software rendering. The verified device was ANGLE on an NVIDIA GeForce RTX 3090 using Direct3D 11. It calls `renderAt(i / 30)` exactly once per encoded frame for indices 0–359. Each lossless 3240 × 3240 PNG is piped to the same FFmpeg process. The visual page and the exported movie use the same HTML.

```text
ffmpeg -hide_banner -loglevel warning -y -f image2pipe -c:v png -framerate 30 -i pipe:0 -an -vf scale=1080:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p -c:v libx264 -profile:v high -preset medium -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart proof/encode.mp4
```

## Verification

Repeated, nonsequential PNG captures at 1.375 s and 3 s matched byte for byte. The 0 s and 12 s PNGs shared SHA-256 `7587d7f09bd02041266d23fc068d33dbfe75e735e110dbe48560508effcc3a08`. The normal file-open path was tested separately with live animation and no WebGL errors. No duplicate endpoint was added to the video.

FFprobe decoded one H.264 High video stream at 1080 × 1080, 30/1 fps, yuv420p, 360 frames and 12.000000 seconds. The silent file is 21,116,628 bytes. The encoder reports CRF 15.0. The moov box precedes mdat.

I reviewed decoded frames 0, 90, 180, 270 and 359, played the MP4 through the wrap in Edge, and inspected a [consecutive-frame strip](proof/seam.png) spanning frames 354–359 and 0–5. The average absolute change in luma at the boundary was 5.30 levels, close to the neighboring steps of 5.07–5.16. The camera, train and water continue through the cut. The PNGs in [stills](stills/) are decoded frames 0, 63, 180 and 270 in order.

```powershell
ffmpeg -v error -y -i china-night.mp4 -vf "select='eq(n,0)+eq(n,63)+eq(n,180)+eq(n,270)'" -fps_mode passthrough -start_number 1 stills/china-night-%02d.png
```

Total wall-clock build time including reference checks, implementation, test renders, encoding and review was 22 minutes 56 seconds.
