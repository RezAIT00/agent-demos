void main() {
  vec2 ndc;
  vec3 rd = camRay(gl_FragCoord.xy, ndc);
  vec4 c = render(uRo, rd, ndc);           // rgb radiance, a = hit distance along the ray
  float z = c.a * dot(rd, uCamM[2]);
  vec3 col = c.rgb;
  if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
  fragColor = vec4(clamp(col, 0.0, 6.0e4), clamp(z / uFocus, 1.0e-3, 6.0e4));
}
