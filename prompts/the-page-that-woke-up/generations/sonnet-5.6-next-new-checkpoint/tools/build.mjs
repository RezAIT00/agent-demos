// Concatenates src/ into the single self-contained HTML file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const read = f => readFileSync(join(src, f), 'utf8');

// Strip comments from the shipped script (the page reads its own source aloud as light,
// so the shipped file carries no prose). Keeps strings, templates and regexes intact.
function stripComments(code) {
  let out = '', i = 0;
  const n = code.length;
  let lastSig = '';
  const regexAllowed = () => /[=(,:;!&|?{}\[+\-*%<>~^]$/.test(lastSig) || lastSig === '' || /\b(return|typeof|case|of|in)$/.test(lastSig);
  const templateStack = [];
  let depth = 0;
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === '/' && d === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; out += ' '; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < n && code[j] !== c) { if (code[j] === '\\') j++; j++; }
      out += code.slice(i, j + 1); i = j + 1; lastSig = 'a'; continue;
    }
    if (c === '`' || (c === '}' && templateStack.length && templateStack[templateStack.length - 1] === depth)) {
      if (c === '}') templateStack.pop();
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === '`') { j++; break; }
        if (code[j] === '$' && code[j + 1] === '{') { j += 2; templateStack.push(depth); break; }
        j++;
      }
      out += code.slice(i, j); i = j; lastSig = code[j - 1] === '{' ? '{' : 'a'; continue;
    }
    if (c === '/' && regexAllowed()) {
      let j = i + 1, cls = false;
      while (j < n && code[j] !== '\n') {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === '[') cls = true; else if (code[j] === ']') cls = false; else if (code[j] === '/' && !cls) break;
        j++;
      }
      if (code[j] === '/') { out += code.slice(i, j + 1); i = j + 1; lastSig = 'a'; continue; }
    }
    if (c === '{') depth++;
    if (c === '}') depth--;
    out += c; i++;
    if (!/\s/.test(c)) lastSig = /[A-Za-z0-9_$]/.test(c) ? (/[A-Za-z0-9_$]$/.test(lastSig) ? lastSig + c : c) : c;
  }
  return out.split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l.length && !/^\s*\/\//.test(l)).join('\n');
}

const files = readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const js = files.map(f => stripComments(read(f))).join('\n');
const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n{2,}/g, '\n');
const html = `${read('head.html').trimEnd()}
<style>
${css.trim()}
</style>
</head>
${read('body.html').trimEnd()}
<script type="module">
${js}
</script>
</body>
</html>
`;
if (/<\/script/i.test(js)) throw new Error('script contains a closing script tag');
writeFileSync(join(root, 'the-page-that-woke-up.html'), html);
console.log(`built ${files.length} scripts, ${(html.length / 1024).toFixed(0)} KB`);
