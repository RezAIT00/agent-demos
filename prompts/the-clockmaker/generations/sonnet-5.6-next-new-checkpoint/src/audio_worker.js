// Renders the score off the main thread while the world is being built.
import { renderScore } from './audio.js';
onmessage = () => { const a = renderScore(); postMessage(a, [a.left.buffer, a.right.buffer]); };
