const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8'),m=JSON.parse(read('work/metrics.json'));
const sim=read('work/sim.js')+read('work/motion.js').split('const islands=')[0];
const values=eval('"use strict";'+sim+';Array.from({length:2400},(_,i)=>(clock((i+1)/60)-clock(i/60))*60)');
const low=Math.min(...values),high=Math.max(...values);
console.log({low,high});
fs.writeFileSync('lamp/time.md',`# Exposure and physical time

The principal orbit lasts ${m.cycle.toFixed(3)} s. A continuous cubic Hermite clock maps the 40 second edit to that orbit. The clock uses positive derivatives at each knot. Measured over the individual 1/60 s capture intervals the range is ${low.toFixed(3)}× to ${high.toFixed(3)}×. The final output frame is intentionally exposed at the opening pose so A/B testing is exact before compression. The nominal clock reaches the next period at 40.

The approach, festival and bridge slow the action to let faces and footsteps resolve. Descent between towns and the long ascent accelerate. The ascent reaches the cap at about 24.2 seconds on screen, pauses and begins sinking near 26.6 seconds. The wide pass reveals the circulation, then the derivative eases back to its starting value. Factors below are simulated seconds per screen second, evaluated at integer screen times, not rounded exposure settings.

| Film s | Physical s | Factor | View |
|---:|---:|---:|---|
`+m.timed.map(([t,s,r])=>'| '+t+' | '+s.toFixed(4)+' | '+r.toFixed(4)+'× | '+(t<5?'Joining ports':t<10?'Summer street':t<13?'Copper coil':t<15?'Emergence':t<19?'Crossing':t<24?'Rising':t<28?'Glass ceiling':t<34?'Column':t<37?'Room':'Return')+' |').join('\n')+'\n');
fs.writeFileSync('lamp/worlds.md',`# Islands in the column

These counts are read from the generated scene via window.data.worlds. One building is one occupied lot, one person is a root with articulated limbs, and one ship is a single hull with an envelope and rigging. Frustum and distance culling can omit the fine geometry in other shots. The 96 runners are attributed once, 48 to either side of the birth bridge. The five foreground worlds have 14.5 mm nominal radius, about 145 m across at 1∶5,000. Heights are measured vertically from each rolling local surface.

| Town | Architectural emphasis | Buildings | People | Sky-ships |
|---|---|---:|---:|---:|
`+m.worlds.slice(0,5).map(o=>'| '+o.name+' | '+o.style+' | '+o.buildings+' | '+o.people+' | '+o.ships+' |').join('\n')+`

Citrine and Indigo share a moving fault line. Pomelo has market awnings and fresh produce on the sunward route. Aster carries the winter street, and Cove holds the far end of the crossing. Aster's snow collects on the conifers and roof faces. The bridge can be seen pulling back in two pieces.

A linear congruential stream seeded by island ID varies lot position, height, roof width, tint, pilasters, balcony rails, masonry wear, window occupancy, canopy clusters, and the palette of the harbour. Buildings share construction templates. Citizens vary in height, clothing, headwear, hair, expression of motion and gait phase. Their proportions are approximately 0.34 mm, with variation for hats and stature. They share an articulated rig. They follow authored lanes, without collision avoidance or individual pathfinding. This permits crowd overlaps. Streets, roofs, trees, small lights and the outer villages use actual instances. Window panes and surface wear are evaluated on the facade in the fragment shader.

## Outer settlements

These use simpler geometry at distance. They are seen in the background and column view.

| Settlement | Buildings | People | Sky-ships |
|---|---:|---:|---:|
`+m.worlds.slice(5).map(o=>'| '+o.name+' | '+o.buildings+' | '+o.people+' | '+o.ships+' |').join('\n')+'\n');

