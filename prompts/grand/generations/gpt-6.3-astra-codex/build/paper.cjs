const fs=require("fs")
const source=fs.readFileSync("build/physics.js","utf8")
new Function('fs',source+'\n('+write.toString()+')()')(fs)
function write(){
const out=(p,x)=>fs.writeFileSync("piano/"+p,x+'\n')
const fmt=(x,n=6)=>x.toFixed(n)
const seconds=(v)=>{let l=0,h=50;for(let i=0;i<60;i++){let k=(l+h)/2;if(tm(k)<v)l=k;else h=k}return (l+h)/2}
let total=wires.reduce((a,s)=>a+s.q.T,0)
let data=notes.map((e,j)=>{
 let {q}=e
 let audioSample=round(seconds(round(e.start*48000)/48000)*48000)
 let f=round(audioSample/800)
 return {strike:j+1,frame:e.frame,filmSeconds:e.t,realSeconds:e.start,key:q.i+1,midi:q.m,pitch:q.name,hand:e.hand,hammer:q.i+1,strings:e.ids,unison:q.str.map(s=>s.id),velocity:e.vel,releaseReal:e.off,releaseFilm:seconds(e.off),dampingReal:e.free,unaCorda:e.u,sustain:e.pedal,contact_ms:e.contact*1000,sourceSample:round(e.start*48000),filmAudioSample:audioSample,audioFrame:f,pictureFrame:e.frame,offsetFrames:f-e.frame}
})
out('strikes.json',JSON.stringify(data,null,2))
let spanMax=0
for(let e of notes){let chord=notes.filter(v=>v.hand===e.hand&&v.start<=e.start&&e.start<v.off).map(x=>x.q.m);spanMax=max(spanMax,max(...chord)-min(...chord))}
let report={notes:notes.length,contacts:data.reduce((a,e)=>a+e.strings.length,0),times:new Set(data.map(x=>x.frame)).size,maxOffset:Math.max(...data.map(e=>abs(e.offsetFrames))),keyspan:spanMax,lastOff:max(...notes.map(e=>e.off)),count:wires.length,lowA:Q[0].c,highA:Q[84].c,B:[min(...Q.map(q=>q.B)),max(...Q.map(q=>q.B))],tension:total}
fs.writeFileSync("build/music.json",JSON.stringify(report,null,2))
console.log(report)
out('scaling.md',`# Grand · Scale and regulation

One millimetre on the piano represents one citizen metre. The concert reference is the [274 cm Steinway D](https://steinway.com.au/steinway-grands/model-d/) with a published maximum speaking length of 201 cm. The render uses a procedural interpretation of its construction.

## Data lineage

The fitted scale and hammer data for C1 through B7 are the 84 rows of Appendix A of Chabassier and Duruflé, [Physical parameters for piano modeling](https://www.researchgate.net/publication/265569903_Physical_parameters_for_piano_modeling), INRIA RT 425 (2012). The paper uses a photograph and fitted string parameters, with effective density for wrapped strings. Each note row here expands into one row per physical string. The four starred endpoint notes extend adjacent trends. A0 is anchored to the maker's longest length. The diameters, register end values, tensions, and hammer parameters of the extrapolated rows are engineering estimates. Frequency is tuned independently of the rounded source tensions.

The section map follows [Figure 8 in A Pedagogical Guide to Extended Piano Techniques](https://scholarshare.temple.edu/server/api/core/bitstreams/e03bf342-058d-4d79-978a-21a1fa30ad34/content#page=44). A0–E1 are singles, F1–A1 doubles and B♭1–C8 triples. [Bolduc's model D agraffe set](https://shop.pianosbolduc.com/products/steinway-agraffes-complete-set) independently gives 8 singles, 5 doubles and 40 triples before the capo section. The bass group ends at E2. G6 is the last damped note, leaving 17 permanently open notes. The table totals **${total.toLocaleString('en-US')} N** or ${fmt(total/9806.65,2)} metric tonnes-force. The 20-tonne class is consistent with the [maker's scale description](https://steinway.com.au/steinway-grands/model-d/).

The [Steinway regulation chart, Hamburg D and C](https://www.indyptg.org/PTG/SteinwayServiceManuals/Chp6.pdf#page=4) lists 47–49 mm blow. This design uses 48, a nominal 1.5 mm escapement zone, a 17.28 mm checked distance and about 10 mm key dip. I chose a 3.20 mm shift for a 3.22 mm model string spacing. This follows the functional regulation principle of clearing the left trichord string described in the [shift pedal section of the Kawai grand regulation manual](https://anyflip.com/qjsq/uodn/basic). The distance is derived for this layout. The 26 mm main string height and raised 48 mm bass plane are scene dimensions. The pin, case, bridge and action placements are constructed geometry, with some simplified clearances and intersections.

## From density to winding

d is the effective steel core diameter. For effective density ρ above 7850 kg/m³ in the bass, a round copper wire of diameter w has helix centre diameter d+w. A close-packed thin-pitch approximation gives π w(d+w) = d² (ρ−7850)/8960. The positive root sets pitch, and the outer diameter is d+2w. This is an equivalent single layer. The report does not give factory winding gauges or reveal the actual layer count. Plain wire uses zero winding. Reference engineering values are E = 200 GPa, steel 7850 and copper 8960 kg/m³.

## Tuning

Use SI units in B = π³Ed⁴/(64TL²). The stiffness comes from the core. In [Fletcher's stiff-string treatment](https://howtotunepianos.com/wp-content/uploads/2019/07/Harvey_Fletcher_Inharmonicity_JASA_V36_N1_Jan_1964.pdf) the undispersed string frequency is the multiplier in n f₀ √(1+Bn²). Here f1 denotes the actual first partial, so f₀ = f1/√(1+B). A4 centres on 440 Hz. Each unison steps by 0.29 cent.

To approximate octave matching I used a partial order z decreasing smoothly from 6.1 in the low bass to 1.18 near A4. The cents increment per octave is 600 log₂[(1+4 z² B_low)/(1+z² B_high)]. Accumulate outward from A4 with a fractional central octave. The resulting Railsback-style curve is specific to this implementation. A0 is ${fmt(Q[0].c,3)} cents and A7 is +${fmt(Q[84].c,3)} cents.

|Key|Pitch|Stretch ¢|Centred Hz|Strike mm|Hammer g|Felt p|K (N m⁻ᵖ)|
|---:|---|---:|---:|---:|---:|---:|---:|
${Q.map(q=>'|'+[q.i+1,q.name,fmt(q.c,4),fmt(q.f,4),q.H,q.M,q.p,q.K.toExponential(4)].join('|')+'|').join('\n')}

## Individual strings

Starred pitch names denote extrapolation. Each length is the complete speaking length between termination points. Diameter columns are in millimetres. B is dimensionless.

|ID|Key|Pitch|Material|L mm|Core|Wrap|Outside|T N|f1 Hz|B|
|---:|---:|---|---|---:|---:|---:|---:|---:|---:|---:|
${wires.map(s=>{let q=s.q;return '|'+[s.id,q.i+1,q.name+((q.i<3||q.i===87)?'⋆':''),q.wind?'Cu on steel':'steel',q.L,fmt(q.d,3),fmt(q.wind,4),fmt(q.D,4),q.T,fmt(s.f,5),q.B.toExponential(7)].join('|')+'|'}).join('\n')}`)
out('score.md',`# Grand · Lantern Song

Original miniature in C major, in a gentle two-beat pulse with a half-second subdivision. The opening G hangs alone. E–G–C–B answers it above a broken fifth, the answer returns under una corda, then climbs to an A before the broad C major chord. The closing phrase reduces the material to a soft C triad. The pedal changes clear the bass at phrase boundaries.

The score has ${report.notes} hammer events in ${report.times} onset groups with ${report.contacts} direct string contacts. The last key comes up ${fmt(report.lastOff,3)} mechanical seconds after the first strike. Simultaneous hand spans reach at most ${spanMax} semitones. Velocity is a dimensionless score value on a 1–100 scale. Key and hammer numbering starts at A0 = 1. Start and release are mechanical seconds. The final pair of columns gives shift and sustain at contact.

|Frame|Hand|Pitch|Key|Hammer|Direct strings|Start|Release|Velocity|Shift|Sustain|
|---:|---|---|---:|---:|---|---:|---:|---:|---|---|
${data.map(e=>'|'+[e.frame,e.hand,e.pitch,e.key,e.hammer,e.strings.join(', '),fmt(e.realSeconds),fmt(e.releaseReal),e.velocity,e.unaCorda?'down':'up',e.sustain?'down':'up'].join('|')+'|').join('\n')}

The encore shares the first event of the next cycle. No extra strike is counted at the end. The JSON includes every unison member, duration of contact, release, damper time, 48 kHz source and output sample positions and the schedule check.`)
out('time.md',`# Grand · Film clock

The rate is a piecewise cubic smoothstep. Between adjacent rate knots (a,p) and (b,q), let u=(t−a)/(b−a). The accumulated time in this interval is (b−a)[pu+(q−p)(u³−u⁴/2)]. The derivative is p+(q−p)u²(3−2u). There are no phase resets in the piano voice during the shot.

The opening and landing approach run at 1/1000. Speed reaches unity at 4 and again at 36. The fermata runs at 1/300 between 29.87 and 35.13. The C1 period is ${fmt(1000/Q[3].f,2)} ms. The constant-rate plateau covers ${fmt((35.13-29.87)*Q[3].f/300,3)} of one fundamental cycle. The ramps on both sides carry the rest of the oscillation. The held chord starts at 29. The soundtrack is resampled at τ(t) including reverb, mechanical sounds and the audience. The camera travels in film time.

The knots (film seconds, rate) are ${clock.map(x=>'('+x[0]+', '+fmt(x[1],7)+')').join(', ')}.

## Sync audit

The strike list drives sound and image. For each scheduled source impulse the test rounded its mechanical sample to 48 kHz, inverted the clock by 60 bisections, then rounded its film sample to the nearest 800-sample frame. The largest difference from the scheduled image contact is **${report.maxOffset} frames**. This is an event timing test. A microphone peak includes the felt attack and resonant response and can occur later. In the slow opening, for instance, the first partial initially lies below audibility.

The closing approach reuses the first event across the loop boundary. To ensure an exact source still, the last few frames hold the initial pose and grain phase. The soundtrack tapers to zero.

|Film s|τ seconds|dτ/dt|
|---:|---:|---:|
${Array.from({length:51},(_,i)=>'|'+[i,fmt(tm(i),8),fmt(tm(i,true),8)].join('|')+'|').join('\n')}

|ID|Note|Image frame|Audio sample|Audio frame|Δ frames|
|---:|---|---:|---:|---:|---:|
${data.map(e=>'|'+[e.strike,e.pitch,e.frame,e.filmAudioSample,e.audioFrame,e.offsetFrames].join('|')+'|').join('\n')}`)
}

