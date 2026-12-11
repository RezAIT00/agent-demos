// Writes solved.js: the answers of the choreography's hand search, so neither the film nor the
// live page has to search while it loads. Run after changing the score, the keys or the hand:
//   node src/reveal/bake.mjs
import fs from 'node:fs';
import { score } from '../score/score.js';
import { layout } from '../piano-data/layout.js';
import { Performance } from '../physics/performance.js';
import { Kinematics } from '../physics/kinematics.js';
import { createChoreography } from './choreo.js';

const answers = [];
createChoreography({
  score, layout, kin: new Kinematics(layout, new Performance(score)),
  record: (name, answer) => answers.push(`  '${name}': ${JSON.stringify(answer)},`),
});
fs.writeFileSync(new URL('./solved.js', import.meta.url), `// Written by bake.mjs. Do not edit.\nexport const SOLVED = {\n${answers.join('\n')}\n};\n`);
console.log(answers.length, 'poses written');
