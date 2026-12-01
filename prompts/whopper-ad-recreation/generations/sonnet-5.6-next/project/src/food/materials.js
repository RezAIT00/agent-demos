// Food material palette. Hex values were picked by eye / colour picker from reference frames
// and are used as albedo parameters of the procedural surfaces.
import * as THREE from 'three';
import { mat } from '../core/material.js';

let cache = null;
export function foodMats() {
  if (cache) return cache;
  const D = THREE.DoubleSide;
  cache = {
    bunTop: mat('bunTop', { a: '#ad7032', b: '#caa06c', c: '#8a4c1e', d: '#ddc496', p: [0.03] }),
    bunHeel: mat('bunHeel', { a: '#c58238', b: '#9a5216', c: '#e8c590', p: [0.07] }),
    bunInside: mat('bunInside', { a: '#ecc58a', b: '#bd7a35', c: '#a25a1e', d: '#8f4f1e', p: [0, 0.9] }),
    sesame: mat('sesame', { a: '#ecdcb6', b: '#cfaa70' }),
    patty: mat('patty', { a: '#6e3820', b: '#9a5229', c: '#c87c42', d: '#e0b282', p: [0.96, 176, 0.42, 1.0] }),
    pattyDry: mat('patty', { a: '#432214', b: '#66391f', c: '#8e5832', d: '#bf9470', p: [0, 0, 0, 0.45] }),
    tomato: mat('tomato', { a: '#8e1503', b: '#bb2c06', c: '#d57750', d: '#d09a50', p: [0.8], q: [0.55] }),
    onion: mat('onion', { a: '#e2dccb', b: '#f2eee0', c: '#c6bfa8', p: [0.55], q: [0.08] }),
    pickle: mat('pickle', { a: '#8a8718', b: '#48500c', c: '#bcb040', d: '#dccb7c', p: [1.2], q: [0.04] }),
    lettuce: mat('lettuce', { a: '#aebb7a', b: '#647c27', c: '#83953a', d: '#c3cb98', p: [0.85], q: [0.35], side: D }),
    lettuceDark: mat('lettuce', { a: '#7c9044', b: '#33500e', c: '#4e681d', d: '#909e64', p: [0.55], q: [0.35], side: D }),
    ketchup: mat('sauce', { a: '#6f0b02', b: '#9e1d06', p: [0.15, 0.8, 0.8] }),
    mayo: mat('sauce', { a: '#ece3cc', b: '#f6f0df', p: [0.24, 0.5, 0.8] }),
    mustard: mat('sauce', { a: '#c98a06', b: '#e6aa12', p: [0.16, 0.8, 0.8] }),
    cheese: mat('cheese', { a: '#e99411', b: '#f8b52c', side: D }),
    bacon: mat('bacon', { a: '#4c0d04', b: '#8c2710', c: '#b9603a', d: '#dc9f74', side: D }),
  };
  return cache;
}
