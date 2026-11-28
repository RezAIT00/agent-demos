// WP-F public entry point.   import { installPlayer } from './player/index.js';   installPlayer(engine)  -> engine.player
//
// engine.player API (contract 4.6 + extras)
//   .ship   { pos vel quat angVel(ship-local rad/s) mode:'combat'|'cruise'|'atmo'|'landed'|'warp'|'dead' throttle boosting gearDown speed altitude nearest
//             + assist gear(0..1) heat(0..1) density groundAlt vertSpeed gForce up g }.  pos/vel are universe doubles; vel is RELATIVE to the reference body
//             (the nearest body inside 40 radii: the ship rides with its motion; below the atmosphere it also co-rotates). .carry = this frame's frame displacement.
//   .stats  { hull hullMax shield shieldMax energy energyMax warpCharge }   .model (WP-E ShipModel)   .tier  .mods (from engine.game.mods())
//   .teleport(pos,quat?,vel?,{cruise:true}?)  .damage(amount,dirLocal?)  .respawn()  .setTier(n)  .inject({action:value})  .snapshot()
//   .camera { mode:'chase'|'cockpit'|'orbit'|'cinematic', setMode(name, fn(rig,dt,engine)?), cycle(), shake(a), snap(), lookAt(posUniv,up?),
//             pos quat fov (rig pose, univ), chaseBack=2.2 chaseUp=0.6 aimAhead=0.5 (ship lengths) baseFov=58 chaseExtra, orbit:{yaw,pitch,dist,spin} }
//   .autopilot { goTo(pos,{speed,tolerance,hold}) orbit(body,alt,rate?,{normal?}) descendTo(body,lat,lon,alt,{speed,gamma,lowAlt,lowSpeed,lowDist,flare,hold})
//                land(body,lat,lon,opts) takeoff(alt) hover() release() status() active }   (lat/lon radians, planet-local: +Y north, lon 0 = +Z)
//                events: 'autopilot:done' {kind}.  Deterministic (dt only): identical runs are bit-identical.
//   .warpCtl { request(systemId) T:{spool,jump,arrive} active stage }  - listens to 'warp:request' {systemId}
//   events emitted: landed {body} takeoff {body} player:hit {amount} player:destroyed player:mode {mode,from} body:approach {body} warp:start warp:arrived warp:denied
// ---- WP-F2 cinematic flight tools (for the film director) -------------------------------------------------------------------------------------------
//   autopilot.followLine(body, spec, opts)  terrain-following flight along a line / waypoints at `agl` metres above ground (30-300 m), deterministic, never clips terrain
//        spec: {lat0,lon0,lat1,lon1} | {waypoints:[{lat,lon}|[lat,lon]...]} | [waypoints] (radians).  opts: { agl=120, speed=160, bank=1, lookAhead, scurve:true|{amp,wavelength,phase},
//        aglVariation:{amp,wavelength}, climb=0.5, descent=0.3 (rad), aLat=28, start:'here'|'line', end:'hover'|'continue'|'release', duration (s), then:(ap)=>{} }.  info: {progress 0..1, alt, speed}; event 'autopilot:done' {kind:'follow'}.
//        Typical film use:  autopilot.followLine(body, line, {agl:60, speed:220, scurve:true, end:'continue'}); ... later autopilot.land(body, lat, lon).
//   autopilot.flyAlong(points3D, opts)       smooth spline through 3D points (universe metres, or planet-local if opts.body).  opts: { speed=200, bank=1, aLat=30, minAgl, up, end, closed }
//   autopilot.land(body, lat, lon, {gearAlt=100, speed})  CINEMATIC landing from any state: glide path (6.5 deg) -> gear down by ~100 m -> flare (round-out, nose up) -> hover-settle ~4.5 m
//        -> 1.0 m/s touchdown -> 'landed' event.  ship.thrust (0..1) = effective engine output (hover ~0.7) for thruster dust / audio.  Picks the flattest dry spot within 0.5 km.
//   player.camera.shot(name, opts) / camera.blendTo(name, seconds, opts) / camera.setMode('cinematic', fn)  -- library in cinecam.js (also: import { cine } from './player/index.js'):
//        orbitShip{radius,height,rate,start} trackSide{distance,height,side,lead} lowAngleFlyby{ahead,side,agl,fovFar,fovNear} heli{distance,height,lag,drift} tailCam{distance,height}
//        noseCam{forward,up} lookAtBody{body|'nearest'|'star',back,right,up,shipWeight} pullBackReveal{from,to,duration,ease} blend(a,b,seconds,{ease}) ; every shot also takes
//        fov:number|{from,to,duration,delay,ease}|fn, smooth, handheld:{amp,freq,seed}, minAlt, groundClamp.  Distances in metres or {L:n} (ship lengths).  Built-ins for blending: cine.chase(), cine.cockpit().
//        camera.groundAt(pos) / camera.clampToGround(pos, minAlt) helpers.  Offsets live in a horizon basis (planet up) so shots stay level over terrain.
// ---- WP-F3 automatic dogfight cinematographer (for the film director) ------------------------------------------------------------------------------
//   player.camera.shot('dogfight', { seed:5, cutEvery:[2.2,4.0], killDur:1.7, blendT:0.7, slowmo:0.3, slowDur:0.4, killRange:2000, shots:['chase','wing','enemyPOV','flythrough','establishing'],
//        handheld:{amp:0.15,freq:0.9} })   -- also cine.dogfight(opts).  Start it after engine.combat.demoPilot.enable(...).  Reads engine.combat (target, enemies) and the
//        'enemy:destroyed' event; picks deterministic angles (Rng(seed) + camera time only): chase, wing (looking along the bolts), enemyPOV (over the targeted enemy's shoulder),
//        flythrough (camera ahead on the flight path), establishing (planet / cruiser backdrop) and kill (HARD cut to the explosion, FOV punch + shake, player passes through frame).
//        Every other change is a smooth cross-blend (longer when the camera has far to travel).  Player + target (+ explosion) are kept in frame, the camera never enters a ship or planet.
//        camera.slowmo (0.25..1, default 1): set to opts.slowmo for opts.slowDur s (film time) after a kill - the capture hook may scale its per-frame dt by it.  camera.director = {shot,t,cuts,kills,blend}.
// ---- WP-F3 low-flight safety + teleport revive ----------------------------------------------------------------------------------------------------------
//   Manual flight with flight-assist ON in the atmosphere gets a predictive ground assist (Player._groundAvoid): the straight-line path is sampled 0.4..3.3 s ahead through planet.surfaceAt,
//   wanted clearance 18 + 0.05*speed m, smooth up-acceleration (<= 170 m/s^2) + nose-up bias; pitch-down / descend input cuts it to 20 %, assist OFF = fully manual, autopilot guidance untouched.
//   Ground contact is forgiving: damage = 0.9*(impact-12) (capped at 45 % hull unless > 170 m/s AND head-on), 0.6 s of reduced repeat damage, bounce + tumble.
//   player.teleport(pos, quat, vel, opts) revives a dead ship (hull/shield/energy full, heat 0, mode 'combat') and emits 'player:revived'.
// Systems: flight (order 20: update + model sync), camera rig (order 40), fx (order 60). Safe if world / input / combat / game are absent.
import { buildPlayerShip as defaultBuildPlayerShip, makeShipEnvironment } from '../ship/index.js';
import { Player, TUNE } from './player.js';
import { CameraRig } from './camera.js';
import { Autopilot, latLonDir } from './autopilot.js';
import { WarpController } from './warpctl.js';
import { PlayerFx } from './fx.js';
import { cine } from './cinecam.js';
import { SurfacePath, Spline3 } from './path.js';

export { Player, TUNE, CameraRig, Autopilot, WarpController, latLonDir, cine, SurfacePath, Spline3 };

/**
 * opts: { buildPlayerShip?: ({tier,seed,livery})=>ShipModel (default: WP-E's), tier?: 1..5 }.
 * Also creates WP-E's PMREM ship environment (idempotent) so hull metals/glass look right in the game, not only in E's dev scenes.
 */
export function installPlayer(engine, opts = {}) {
  if (engine.player) return engine.player;
  const build = opts.buildPlayerShip || defaultBuildPlayerShip;
  if (build === defaultBuildPlayerShip && engine.renderer) { try { makeShipEnvironment(engine.renderer); } catch (e) { console.warn('[player] ship environment failed: ' + (e && e.message)); } }
  const p = new Player(engine, { ...opts, buildPlayerShip: build });
  engine.player = p;
  p.camera = new CameraRig(p);
  p.autopilot = new Autopilot(p);
  p.warpCtl = new WarpController(p);
  p.fx = new PlayerFx(p);
  p.cine = p.camera.cine = cine;
  engine.addSystem({ name: 'player.flight', update: (dt, e) => p.update(dt, e), sync: (e) => p.sync(e), pending: () => p.warpCtl.pending(), dispose: () => p.warpCtl.dispose() }, 20);
  engine.addSystem({ name: 'player.camera', update: (dt, e) => p.camera.update(dt, e) }, 40);
  engine.addSystem({ name: 'player.fx', update: (dt, e) => p.fx.update(dt, e), sync: (e) => p.fx.sync(e), dispose: () => p.fx.dispose() }, 60);
  return p;
}
