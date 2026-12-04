// Assembles src/* into a self-contained index.html
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const read = (f) => fs.readFileSync(path.join(dir, 'src', f), 'utf8');

const css = read('styles.css');
const artwork = read('artwork.js');
const app = read('app.js');
const body = read('body.html');

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lunarium No. 4 — A Mechanical Day/Night Instrument</title>
<meta name="description" content="Lunarium No. 4. A hand-wound kinetic instrument that turns the sky of your desk from alabaster to obsidian. 214 parts. Edition of 100.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='10' fill='none' stroke='%23211C16' stroke-width='1.5'/%3E%3Cpath d='M12 2a10 10 0 0 1 0 20z' fill='%23211C16'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
${css}
</style>
</head>
<body>
${body}
<script>
${artwork}
${app}
</script>
</body>
</html>`;

fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log('index.html written:', html.length, 'bytes');