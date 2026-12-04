const fs = require('fs');
const path = require('path');
const dir = __dirname;
const srcDir = path.join(dir, 'src');
const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();
const body = files.map((f) => `// ---- ${f} ----\n` + fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Paris 1888 — The Eiffel Tower Rising</title>
<style>
  html, body { margin: 0; padding: 0; height: 100%; background: #1a1410; overflow: hidden; }
  canvas { display: block; }
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
  }
}
</script>
</head>
<body>
<script type="module">
${body}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, 'paris.html'), html);
console.log('built paris.html from', files.length, 'chunks,', html.length, 'bytes');