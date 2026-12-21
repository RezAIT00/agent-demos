import { placeholder } from './placeholder.js';
// Used by ?only=...: builds the cheap placeholder of a world, keeping that world's real camera keys.
import { PLACE } from './places.js';
export async function create(E, i, mod) { const c = PLACE[i](); if (mod.CAM) c.cam = mod.CAM; return placeholder(E, c); }
