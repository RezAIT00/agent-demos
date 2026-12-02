// ---------------------------------------------------------------------------
// The shared uniform block.
// ---------------------------------------------------------------------------
const MAX_LIGHTS = 24;
const vec4Array = n => Array.from({ length: n }, () => new THREE.Vector4());
const blackTex = dataTex(new Float32Array([0, 0, 0, 1]), 1, 1);
const clearTex = dataTex(new Float32Array([0, 0, 0, 0]), 1, 1);

defU('uTime', 0); defU('uPixelAngle', 0.0008); defU('uCamPos', V3()); defU('uCamUnder', 0);
defU('uHaze', 1.0);
defU('uTransLUT', blackTex); defU('uSkyLUT', blackTex);
defU('uSunDir', V3(0, 1, 0)); defU('uMoonDir', V3(0, 0.5, 0.5).normalize()); defU('uSunE', V3(22, 22, 22)); defU('uMoonE', V3(0.01, 0.012, 0.016));
defU('uNightSky', V3()); defU('uSunTrans', V3(1, 1, 1)); defU('uMoonTrans', V3(1, 1, 1)); defU('uMoonPhase', 0.62); defU('uStarVis', 0);
defU('uOvercast', 0);
defU('uCloudDome', blackTex); defU('uEnvMap', blackTex);
defU('uCloudShape', null); defU('uCloudDetail', null); defU('uWeatherMap', blackTex);
defU('uCloudP', new THREE.Vector4(900, 1500, 0.4, 0.5)); defU('uCloudP2', new THREE.Vector4(1, 0, 0.2, 0)); defU('uCloudOff', V3());
defU('uCloudShadow', blackTex); defU('uCloudShadowXf', new THREE.Vector4(0, 0, 6000, 1));
defU('uBoltPos', V3(0, 600, 1000)); defU('uBoltI', 0);
defU('uKeyDir', V3(0, 1, 0)); defU('uKeyColor', V3(1, 1, 1));
defU('uFog', new THREE.Vector4(0.0001, 700, 0, 0));
defU('uWet', 0); defU('uRain', 0); defU('uWindDir', new THREE.Vector2(1, 0)); defU('uWindSpeed', 5);
// textures
defU('uNoiseTex', null); defU('uWoodTex', null); defU('uGrimeTex', null); defU('uCanvasTex', null); defU('uFoamTex', null); defU('uRippleTex', null);
// local lights
defU('uLightPos', vec4Array(MAX_LIGHTS)); defU('uLightCol', vec4Array(MAX_LIGHTS)); defU('uLightAxis', vec4Array(MAX_LIGHTS)); defU('uLightMeta', vec4Array(MAX_LIGHTS));
defU('uNumLights', 0);
// shadows
defU('uShadowAtlas', null); defU('uAtlas0', new THREE.Vector4()); defU('uAtlas1', new THREE.Vector4()); defU('uShadowMat0', new THREE.Matrix4()); defU('uShadowMat1', new THREE.Matrix4());
defU('uShadowInfo', new THREE.Vector4(1 / 2048, 1 / 4096, 40, 120)); defU('uShadowDepthRange', new THREE.Vector4(200, 300, 0, 0));
defU('uPointShadow', null); defU('uPointShadowInfo', new THREE.Vector4(0, 0, 0, 0)); defU('uSubSample', 0);
// ocean
defU('uDispArr', null); defU('uMomArr', null);
defU('uCascL', V3(751, 117, 17)); defU('uCascOff', [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()]);
defU('uFoamHist', blackTex);
defU('uFocus', new THREE.Vector4(0, 0, 0, 0)); defU('uFocus2', new THREE.Vector4(0, 0, 0, 0));
// ship
defU('uShipMat', new THREE.Matrix4()); defU('uShipInv', new THREE.Matrix4()); defU('uHullLUT', blackTex); defU('uHullLUTXf', new THREE.Vector4(-36, -7, 72, 14));
defU('uShipState', new THREE.Vector4(0, 0, 0, 0)); // speed, heave, wake strength, bow wave height
defU('uShipTrail', Array.from({ length: 24 }, () => new THREE.Vector4()));
defU('uBiolum', 0);
defU('uSurfA', new THREE.Vector4());
defU('uSunLight', V3()); defU('uMoonLight', V3()); defU('uBoltDir', V3(0, 1, 0)); defU('uBoltLight', V3()); defU('uSunDiskE', V3());
defU('uHullEnds', new THREE.Vector4(29.3, -28.6, 5.4, 0)); defU('uOceanOrigin', new THREE.Vector2()); defU('uHs', 1);
// rooms
defU('uRoomAmb', Array.from({ length: 8 }, () => V3()));
defU('uRoomSky', Array.from({ length: 8 }, () => V3()));
defU('uHatchOpen', 1);
defU('uDebugBack', 0);
defU('uOceanMask', 0);
defU('uSection', new THREE.Vector4(0, 0, 0, 0));   // (nx, nz, offset, on) in ship space
defU('uSoftDepth', blackTex); defU('uSceneBehind', blackTex); defU('uViewport', new THREE.Vector2(1, 1));
defU('uClipPlane', new THREE.Vector4(0, 0, 0, 1e9));
