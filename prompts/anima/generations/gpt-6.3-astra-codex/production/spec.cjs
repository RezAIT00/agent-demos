const fs=require('fs'),{strings,notes}=JSON.parse(fs.readFileSync("score.json"));
const body=`# Four strings

The score uses equal temperament at A4 = 440 Hz. I use the Medium column of the [Jargar Classic setup listed by Stringers](https://www.stringersmusic.com/products/jargar-classic-cello-a-string). Specific production sets vary. The supplied kilopond figures are nominal, converted using 1 kp = 9.80665 N. The stage model uses the listed gauges even where an upper string is thinner than one millimetre.

| String | Open Hz | Diameter mm | kgf | Tension N | Linear mass g/m |
|---|---:|---:|---:|---:|---:|
${strings.map(s=>'| '+[s.name,s.f.toFixed(4),s.diameter.toFixed(2),(s.T/9.80665).toFixed(1),s.T.toFixed(4),(s.mu*1000).toFixed(6)].join(' | ')+' |').join('\n')}

Assuming 0.690 m open length, μ = T/(2 L₀ f₀)². The mass is inferred from tension and pitch. The winding is not treated as a solid cylinder. Mersenne's law gives L = √(T/μ)/(2f). A stop shortens the speaking section by L₀ − L. Small time-varying intonation changes on stopped pitches are layered onto these nominal centres. String stiffness, stretch on stopping and nut compensation are neglected.

| String | Played pitch | Hz | Speaking mm | Stop from nut mm |
|---|---|---:|---:|---:|
${[...new Map(notes.map(n=>[n.midi,n])).values()].sort((a,b)=>a.midi-b.midi).map(n=>'| '+[n.string,n.pitch,n.frequency.toFixed(4),n.length.toFixed(3),Math.abs(n.stop).toFixed(3)].join(' | ')+' |').join('\n')}

The event list in the score is in seconds, film frames, Hz, nominal relative amplitude and mm. Both voices of a double stop share a frame and stroke number. The rendered string is a cylinder plus a luminous swept lens. Its full envelope is defined in the body notes. The finger and bow are posed from scheduled lengths and strokes. The arm rig approximates motion between grips.
`;
fs.writeFileSync('cello/strings.md',body);console.log(body);

