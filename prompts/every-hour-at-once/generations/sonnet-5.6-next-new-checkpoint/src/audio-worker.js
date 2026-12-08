// the score is synthesised off the main thread so the loading ring never stalls
import { renderScore } from './audio.js';
self.onmessage = () => {
  const a = renderScore();
  self.postMessage(a, [a.left.buffer, a.right.buffer]);
};
