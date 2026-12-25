// Programmes graphiques : matières, mer, ciel, nuages volumétriques et rendu final.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
`;

const COMMON = `
uniform highp sampler3D uNoise;
uniform vec3 uSunDir, uSunColor, uZenith, uHorizon, uAmbient, uEye;
uniform float uTime, uR, uSea, uCover, uNight, uWet, uMist, uFlash;
const float PI = 3.14159265;
float sat(float x) { return clamp(x, 0., 1.); }
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uHorizon, uZenith, 1. - exp(-h * 3.6));
  float s = max(dot(d, uSunDir), 0.);
  return c + uSunColor * (pow(s, 7.) * .055 + pow(s, 90.) * .16) * (1. - uCover * .7);
}
// Ombre des nuages au sol : la même carte pour la mer et la cité.
float cloudShadow(vec3 p) {
  vec2 q = (p.xz - uSunDir.xz / max(uSunDir.y, .25) * p.y) / uR;
  float n = texture(uNoise, vec3(q.x * .16 + uTime * .0021, .3, q.y * .16 + uTime * .0012)).r;
  return 1. - .5 * smoothstep(.62 - uCover * .3, .86 - uCover * .3, n) * (.5 + uCover * .5);
}
`;

const OBJECT_VERTEX = `${HEAD}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec4 aExtra;
uniform mat4 uView, uModel; uniform vec4 uInst[50]; uniform vec2 uWind; uniform float uTime, uGrow, uInstScale;
out vec3 vPos, vNormal, vLocal; out vec4 vExtra; out vec3 vColor; flat out int vMat;
const vec3 COATS[6] = vec3[6](vec3(.85,.54,.36), vec3(.5,.7,.79), vec3(.89,.76,.42), vec3(.71,.45,.6), vec3(.58,.72,.44), vec3(.9,.86,.77));
void main() {
  vec4 inst = uInst[gl_InstanceID % 50];
  vec3 p = aPos * uInstScale; p.y *= uGrow;
  float c = cos(inst.w), s = sin(inst.w);
  mat3 turn = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
  p = turn * p + inst.xyz;
  vec4 world = uModel * vec4(p, 1.);
  int mat = int(aColor.a * 255. + .5);
  if (aExtra.x > 0.) {
    float gust = sin(uTime * 1.9 + world.x * .9 + world.z * .7 + aExtra.y * 6.) + .5 * sin(uTime * 4.3 + world.x * 2.1);
    if (mat == 8) world.xz += vec2(sin(uTime * 13. + aExtra.y * 40.), cos(uTime * 11.)) * aExtra.x * .12;
    else { float k = aExtra.x * (mat == 10 ? .035 : .07); world.xz += uWind * (gust * .5 + .5) * k; if (mat == 10) world.y += sin(uTime * 7. + world.x * 3.) * .02 * aExtra.x; }
  }
  vPos = world.xyz; vLocal = aPos; vNormal = mat3(uModel) * (turn * aNormal);
  vColor = pow(aColor.rgb, vec3(2.2)); if (aColor.r + aColor.g + aColor.b > 2.99) vColor = pow(COATS[gl_InstanceID % 6], vec3(2.2));
  vMat = mat; vExtra = aExtra;
  gl_Position = uView * world;
}`;

const DEPTH_FRAGMENT = `${HEAD} void main() {}`;

const OBJECT_FRAGMENT = `${HEAD}${COMMON}
in vec3 vPos, vNormal, vLocal; in vec4 vExtra; in vec3 vColor; flat in int vMat;
uniform sampler2D uTiles, uGlow; uniform sampler2DShadow uShadow; uniform mat4 uLight; uniform vec4 uHover, uSelect; uniform vec3 uGhost; uniform vec2 uScars; uniform float uCut, uBuild, uShadowTexel, uDetail, uHit, uBase, uDisc;
out vec4 outColor;
const float CELL = 45.;
float shadow(vec3 n) {
  if (uShadowTexel <= 0.) return 1.;
  vec4 q = uLight * vec4(vPos + n * .018 * max(1., uR * .08), 1.);
  vec3 p = q.xyz * .5 + .5;
  if (any(lessThan(p.xy, vec2(.002))) || any(greaterThan(p.xy, vec2(.998))) || p.z > 1.) return 1.;
  p.z -= .0005;
  float s = 0.;
  for (int i = 0; i < 9; i++) s += texture(uShadow, vec3(p.xy + (vec2(i % 3, i / 3) - 1.) * uShadowTexel * 1.1, p.z));
  return s / 9.;
}
float edge(float d, float w) { return 1. - smoothstep(w * .5, w, abs(d)); }
vec3 tri(vec3 p) { return vec3(texture(uNoise, p).r, texture(uNoise, p * 2.7 + .3).r, texture(uNoise, p * 7.1 + .7).g); }
float segment(vec2 p, vec2 d) { float t = sat(dot(p, d) / dot(d, d)); return length(p - d * t); }

void main() {
  if (uGhost.x + uGhost.y + uGhost.z > 0.) {
    if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard;
  }
  // Coque brisée : chaque moitié s'arrête sur une cassure déchiquetée.
  if (uCut != 0. && vLocal.x * uCut < (texture(uNoise, vec3(vLocal.yz * .9, .2)).g - .5) * .3) discard;
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vPos);
  if (dot(n, v) < -.3 && vMat != 4 && vMat != 7) n = -n;
  vec3 albedo = vColor; vec3 glow = vec3(0.); float rough = .85, spec = .04, ao = 1., thin = 0.;
  vec2 along = normalize(abs(n.x) + abs(n.z) > .01 ? vec2(-n.z, n.x) : vec2(1., 0.));
  float s = dot(vPos.xz, along);
  float near = uDetail;

  if (vMat == 1) {
    // Tuiles en écailles, rangées décalées.
    float row = (vPos.y - uBase) * 26.; float line = floor(row); float r = fract(row);
    float cell = fract(s * 17. + mod(line, 2.) * .5);
    float lip = smoothstep(.0, .3, r) * smoothstep(0., .12, min(cell, 1. - cell));
    float tone = hash21(vec2(line, floor(s * 17. + mod(line, 2.) * .5)));
    albedo *= mix(1., (.62 + .5 * lip) * (.82 + tone * .34), near);
    n = normalize(n + vec3(0., (r - .5) * .5 * near, 0.) + vec3(along.x, 0., along.y) * (cell - .5) * .35 * near);
    rough = .6; spec = .06;
  } else if (vMat == 2) {
    float row = floor((vPos.y - uBase) * 13.); vec2 c = vec2(fract(s * 7. + mod(row, 2.) * .5), fract((vPos.y - uBase) * 13.));
    if (abs(n.y) > .8) { vec2 q = vPos.xz * 7.; row = floor(q.y); c = vec2(fract(q.x + mod(row, 2.) * .5), fract(q.y)); }
    float joint = smoothstep(0., .09, min(c.x, 1. - c.x)) * smoothstep(0., .14, min(c.y, 1. - c.y));
    float tone = hash21(vec2(row, floor(s * 7. + mod(row, 2.) * .5)));
    albedo *= mix(1., (.6 + .42 * joint) * (.84 + tone * .3), near) * (.8 + .4 * tri(vPos * .22).x);
    albedo = mix(albedo, vec3(.07, .12, .035), smoothstep(.62, .8, tri(vPos * .17 + .2).y) * smoothstep(.35, 0., (vPos.y - uBase)) * .7);
  } else if (vMat == 3) {
    float g = texture(uNoise, vec3(vLocal.xz * 3.1, vLocal.y * .7)).g; albedo *= .72 + g * .55;
  } else if (vMat == 4) {
    float t = tri(vPos * 1.1).z; albedo *= .34 + t * .72; thin = .55; n = normalize(n + (vec3(t, tri(vPos * 1.4 + .4).z, tri(vPos * 1.2 + .8).z) - .5) * .9 * near); rough = .8;
    ao = .72 + .28 * sat(n.y);
  } else if (vMat == 5) {
    float on = step(vExtra.y, uNight * .72) * step(.15, uNight);
    float flick = .9 + .1 * sin(uTime * 2.3 + vExtra.y * 90.);
    glow = vec3(1., .56, .2) * on * 2.7 * flick;
    albedo = mix(vec3(.045, .075, .1), vec3(.2, .12, .05), on); rough = .12; spec = .3;
  } else if (vMat == 6) { rough = .3; spec = .65; }
  else if (vMat == 8) { glow = vColor * (1.2 + uNight * 2.3) * (.88 + .12 * sin(uTime * 3. + vLocal.y * 9.)); }
  else if (vMat == 9) {
    vec2 q = vPos.xz * 1.4; float a = texture(uNoise, vec3(q, uTime * .05)).r, b = texture(uNoise, vec3(q * 1.7 + .4, uTime * .07)).r;
    n = normalize(vec3(a - .5, 2.2, b - .5)); albedo = mix(vec3(.004, .05, .065), vec3(.018, .16, .165), a); rough = .04; spec = .5;
  } else if (vMat == 10) { albedo *= .85 + .25 * texture(uNoise, vPos * .9).g; thin = .35; }
  else if (vMat == 11) {
    // Peau : grandes écailles souples, plis et reflets mouillés près de l'eau.
    float cells = texture(uNoise, vLocal * 1.35).g; float fine = texture(uNoise, vLocal * 3.6).g;
    albedo *= .5 + .62 * smoothstep(.12, .6, cells) + .22 * fine;
    albedo = mix(albedo, albedo * vec3(.72, .95, .75), texture(uNoise, vLocal * .5).r);
    n = normalize(n + (vec3(texture(uNoise, vLocal * 1.35 + .02).g, texture(uNoise, vLocal * 1.35 + vec3(0., .02, 0.)).g, fine) - cells) * .5);
    rough = .38; spec = .09; thin = .1;
  } else if (vMat == 12) {
    vec2 q = min(vExtra.zw, 1. - vExtra.zw); vec3 k0 = tri(vPos / uR * .8); q += (k0.xy - .5) * .05; float d = q.x * q.y / max(q.x + q.y, .001) * 1.75;
    float rings = .5 + .5 * sin(sqrt(max(d, 0.)) * 46. + k0.z * 2.2);
    float seam = smoothstep(0., .05, d); vec3 k = k0;
    vec3 horn = mix(vColor * .62, vColor * vec3(1.7, 1.5, 1.1), smoothstep(.1, .5, d) * (.55 + k.x * .6));
    albedo = horn * (.8 + .2 * rings) * (.3 + .7 * seam) * (.7 + k.z * .55);
    albedo = mix(albedo, vec3(.05, .12, .03) * (.6 + k.z), smoothstep(.52, .72, k.y + (1. - seam) * .22 + smoothstep(.0, -.1, (vPos.y - uBase) / uR) * -.1) * .8);
    float tide = smoothstep(.09, .0, (vPos.y - uBase) / uR + .4); albedo *= 1. - .5 * tide;
    n = normalize(n + (k - .5) * .35 + vec3(0., (rings - .5) * .12, 0.)); rough = mix(.5, .16, tide); spec = .07;
    // Cicatrices : fissures sombres après une plongée, coutures d'or une fois guéries.
    float far_ = length(vLocal.xz), turn_ = atan(vLocal.z, vLocal.x);
    for (int i = 0; i < 6; i++) {
      if (float(i) >= uScars.x) break;
      float at = i == 5 ? -1.1 : 1.45 + (float((i + 1) / 2) * (i % 2 == 0 ? .52 : -.52));
      float jag = (abs(fract(far_ * 5. + float(i) * .37) - .5) - .25) * .13 + (abs(fract(far_ * 13. + float(i) * .61) - .5) - .25) * .05;
      float gap = abs(turn_ - at + jag) * far_, width = .02 * smoothstep(1.62, 1.2, far_) + .004;
      float line = smoothstep(width, width * .55, gap) * smoothstep(.98, 1.05, far_);
      if (float(i) < uScars.y) { albedo = mix(albedo, vec3(.72, .42, .07), line); rough = mix(rough, .22, line); spec = mix(spec, .6, line); glow += vec3(1., .6, .18) * line * (.02 + uNight * .45); }
      else { albedo *= 1. - line * .93; albedo += vec3(.16, .05, .03) * smoothstep(width * 2.2, width, gap) * (1. - line) * smoothstep(1., 1.05, far_); }
    }
  } else if (vMat == 13) {
    vec3 q = vPos / min(uR, 9.); vec3 k = tri(q * .55); float slope = n.y; float h = (vPos.y - uBase) / uR;
    n = normalize(n + (k - .5) * vec3(1.1, .5, 1.1));
    float strata = .5 + .5 * sin((vPos.y - uBase) / uR * 210. + k.x * 9.);
    vec3 rock = mix(vec3(.075, .068, .062), vec3(.25, .22, .185), k.y) * (.78 + .24 * strata) * vColor * 3.4;
    vec3 grass = mix(vec3(.022, .052, .013), vec3(.075, .105, .03), k.x);
    float green = smoothstep(.6, .8, slope + k.z * .16) * smoothstep(.2, .1, h + k.x * .06);
    green *= 1. - step(.9, vExtra.y) * .85;
    float snow = smoothstep(.2, .245, h + k.x * .07) * smoothstep(.38, .66, slope + k.y * .15);
    albedo = mix(mix(rock, grass, green), vec3(.78, .85, .95), snow); rough = mix(.95, .5, snow); ao = .55 + .45 * smoothstep(.2, .6, k.y + .15);
  } else if (vMat == 14) {
    // Eau vive : rides sur la roche, filets déchirés en chute libre.
    vec2 q = vExtra.zw; float free = vExtra.y, layer = vColor.r * 7.; float side_ = abs(q.x - .5) * 2.;
    float slide = q.y * mix(5., 1.1, free) - uTime * mix(.32, .62, free);
    float broad = texture(uNoise, vec3(q.x * mix(.35, .55, free) + layer, slide * .5, layer * 1.7)).r;
    float strands = texture(uNoise, vec3(q.x * mix(.9, 1.9, free) + layer * 2., slide * mix(1., .34, free), layer)).g;
    float f = broad * .5 + strands * .6; float rag = side_ * side_ * side_;
    if (f < free * (.27 + .13 * sat(q.y)) * step(.5, free) + rag * .52) discard;
    float foam = smoothstep(mix(.6, .34, free), mix(.86, .74, free), f + q.y * .1 * free + rag * .12);
    albedo = mix(mix(vec3(.012, .1, .13), vec3(.1, .27, .32), free), vec3(.66, .77, .81), foam);
    spec = mix(.35, .08, foam); rough = mix(.12, .7, foam); thin = .5 * free; glow = vec3(.05, .07, .1) * foam * uNight * .5;
    n = normalize(n + vec3(strands - .5, 0., broad - .5) * mix(.7, .35, free));
  } else if (vMat == 15) {
    vec3 q = normalize(vLocal - vec3(.8, .225, .178 * sign(vLocal.z))); float r = length(q.xy - vec2(.12, .06));
    vec3 iris = mix(vec3(.55, .2, .02), vec3(.95, .62, .12), smoothstep(.65, .25, r) * (.7 + .3 * sin(atan(q.y, q.x) * 26.)));
    float slit = smoothstep(.13, .17, length((q.xy - vec2(.12, .06)) * vec2(1.7, .8))); albedo = mix(iris * .8 * slit, vec3(.02), smoothstep(.62, .74, r));
    rough = .05; spec = .5; glow = iris * slit * .15 * step(r, .62);
  } else if (vMat == 7) {
    // Sol de la cité : terrains fondus, rues, quadrillage de chantier.
    vec2 g = vLocal.xz + 22.5; vec3 k = tri(vPos * .13); float fine = texture(uNoise, vPos * .9).g;
    vec2 warp = (vec2(k.x, k.y) - .5) * .5;
    vec4 raw = texelFetch(uTiles, ivec2(floor(g)), 0);
    vec3 sum = vec3(0.); float total = 0., stony = 0.;
    for (int j = 0; j < 4; j++) {
      vec2 c = floor(g + warp - .5) + vec2(j & 1, j >> 1); vec4 t = texelFetch(uTiles, ivec2(c), 0);
      vec2 f = abs(g + warp - c - .5); float w = pow(sat(1. - f.x), 3.) * pow(sat(1. - f.y), 3.) + 1e-4;
      int id = int(t.r * 255. + .5); vec3 a;
      if (id == 1) a = mix(vec3(.12, .062, .025), vec3(.2, .12, .045), fine);
      else if (id == 2) a = mix(vec3(.018, .04, .012), vec3(.045, .075, .022), fine);
      else if (id == 3) a = mix(vec3(.10, .09, .075), vec3(.235, .21, .175), k.z) * (.7 + fine * .4);
      else if (id == 4) a = mix(vec3(.03, .075, .032), vec3(.07, .13, .055), fine);
      else if (id == 5) a = mix(vec3(.13, .15, .07), vec3(.27, .25, .17), k.z);
      else if (id == 0) a = mix(vec3(.026, .062, .014), vec3(.092, .135, .034), sat(k.x * .9 + fine * .55 - .25));
      else a = mix(vec3(.028, .06, .015), vec3(.085, .115, .035), k.y);
      sum += a * w; stony += (id == 3 ? 1. : 0.) * w; total += w;
    }
    albedo = sum / total; float lived = raw.a;
    albedo = mix(albedo, mix(vec3(.13, .1, .065), vec3(.24, .195, .135), k.y) * (.7 + fine * .45), smoothstep(.2, .6, lived) * .85 * smoothstep(.0, .16, .5 - max(abs(g.x - floor(g.x) - .5), abs(g.y - floor(g.y) - .5)) + (fine - .5) * .12));
    vec2 p = g - floor(g) - .5; int bits = int(raw.g * 255. + .5); float road = 9.;
    if ((bits & 1) != 0) road = min(road, segment(p, vec2(.5, 0.))); if ((bits & 2) != 0) road = min(road, segment(p, vec2(-.5, 0.)));
    if ((bits & 4) != 0) road = min(road, segment(p, vec2(0., .5))); if ((bits & 8) != 0) road = min(road, segment(p, vec2(0., -.5)));
    if ((bits & 16) != 0) road = min(road, segment(p, vec2(.5, .5))); if ((bits & 32) != 0) road = min(road, segment(p, vec2(-.5, -.5)));
    if ((bits & 64) != 0) road = min(road, segment(p, vec2(.5, -.5))); if ((bits & 128) != 0) road = min(road, segment(p, vec2(-.5, .5)));
    float paved = 1. - smoothstep(.075, .1, road + (fine - .5) * .03);
    vec2 cob = g * 15.; cob.x += mod(floor(cob.y), 2.) * .5; vec2 cf = abs(fract(cob) - .5); float stone = 1. - smoothstep(.34, .5, max(cf.x, cf.y));
    albedo = mix(albedo, mix(vec3(.13, .1, .07), vec3(.42, .36, .27) * (.75 + .4 * hash21(floor(cob))), mix(.75, stone, near)), paved);
    n = normalize(vec3((fine - .5) * .5, 1., (k.z - .5) * .5) + vec3(cf.x - .25, 0., cf.y - .25) * paved * near * .5);
    float puddle = uWet * smoothstep(.56, .62, texture(uNoise, vec3(g * .11, .7)).r);
    rough = mix(.95, .08, puddle); spec = mix(.03, .25, puddle); albedo *= 1. - .4 * puddle; if (puddle > .5) n = vec3(0., 1., 0.);
    // Repères de construction.
    vec2 e = .5 - abs(p); float border = min(e.x, e.y); float px = fwidth(g.x) + fwidth(g.y);
    int mark = int(raw.b * 255. + .5); bool inside = raw.r < .9;
    if (inside && uBuild > 0.) {
      float line = 1. - smoothstep(.012 + px * .4, .022 + px * .9, border);
      if (mark == 1 || mark == 2) {
        vec3 tint = mark == 2 ? vec3(1., .74, .16) : vec3(.3, .95, .5); float pulse = .5 + .5 * sin(uTime * 3.2 - length(g - 22.5) * .9);
        float ringed = 1. - smoothstep(.008 + px * .3, .026 + px * .7, abs(border - .075));
        glow += tint * (.018 + .022 * pulse + ringed * .2) * uBuild * (1. + uSunColor.r * .35); albedo = mix(albedo, tint * .3, .2 * uBuild);
      } else { albedo *= mix(1., .55, uBuild); glow += vec3(.03, .04, .04) * line * uBuild; }
    }
    vec2 h = abs(vLocal.xz - uHover.xy); float hd = max(h.x, h.y); vec2 q = abs(vLocal.xz - uSelect.xy); float sd = max(q.x, q.y);
    vec3 tone = uHover.w > 1.5 ? vec3(.4, 1., .5) : uHover.w > .5 ? vec3(1., .3, .22) : vec3(.9, 1., .85);
    if (uHover.z > 0. && hd < .5) glow += tone * (edge(hd - .465, .05 + px * .6) * 1.1 + .1);
    if (uSelect.z > 0. && sd < .5) glow += vec3(1., .74, .28) * (edge(sd - .455, .06 + px * .6) * (1.3 + .3 * sin(uTime * 4.)) + .07);
    if (length(vLocal.xz) > uDisc) discard;
  }
  albedo *= mix(1., .72, uWet * (vMat == 9 || vMat == 7 ? .4 : 1.)); rough = mix(rough, min(rough, .35), uWet * .8 * sat(n.y + .2)); spec += uWet * .04;

  float nl = dot(n, uSunDir); float lit = sat(nl); float sh = lit > 0. ? shadow(normalize(vNormal)) * cloudShadow(vPos) : 1.;
  vec3 h = normalize(v + uSunDir); float a2 = rough * rough; a2 *= a2; float nh = sat(dot(n, h)); float dd = nh * nh * (a2 - 1.) + 1.;
  float fres = spec + (1. - spec) * pow(1. - sat(dot(v, h)), 5.);
  vec3 direct = uSunColor * (albedo * (lit * sh + thin * sat(-nl * .5 + .25) * .7) + lit * sh * fres * a2 / (PI * dd * dd + 1e-4) * .32);
  float contact = vMat == 7 || vMat == 13 || vMat == 12 || vMat == 11 ? 1. : mix(.62, 1., smoothstep(0., .22, (vPos.y - uBase)));
  vec3 ambient = mix(uAmbient * vec3(.62, .58, .5), uAmbient + uZenith * .25, n.y * .5 + .5) * ao * contact;
  vec3 env = skyBase(reflect(-v, n)); float vf = pow(1. - sat(dot(n, v)), 5.);
  vec3 color = direct + albedo * ambient + env * mix(spec, 1., vf) * (1. - rough) * (1. - rough) * .9;
  vec3 lamp = uShadowTexel > 0. ? texture(uGlow, (vPos.xz + 22.5) / CELL).rgb : vec3(0.);
  color += (albedo + .015) * lamp * uNight * 1.45 * exp(-max((vPos.y - uBase), 0.) * 2.6) * (.55 + .45 * abs(n.y));
  color += glow + albedo * uFlash * 2. + uHit;
  if (uGhost.x + uGhost.y + uGhost.z > 0.) color = color * .5 + uGhost * (.55 + .2 * sin(uTime * 5.));
  outColor = vec4(min(color, 24.), 1.);
}`;

const SCREEN_VERTEX = `${HEAD} out vec2 vUv; void main() { vUv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;

// Bruit 3D périodique calculé une fois par la carte graphique.
const NOISE = `${HEAD} in vec2 vUv; uniform float uSlice; out vec4 outColor;
vec3 h3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float worley(vec3 p, float f) { p *= f; vec3 c = floor(p), r = p - c; float d = 1.; for (int i = 0; i < 27; i++) { vec3 o = vec3(i % 3, (i / 3) % 3, i / 9) - 1.; vec3 q = o + h3(mod(c + o, f)) - r; d = min(d, dot(q, q)); } return 1. - sqrt(d); }
float perlin(vec3 p, float f) { p *= f; vec3 c = floor(p), r = p - c, u = r * r * r * (r * (r * 6. - 15.) + 10.); float v[8]; for (int i = 0; i < 8; i++) { vec3 o = vec3(i & 1, (i >> 1) & 1, i >> 2); v[i] = dot(h3(mod(c + o, f)) * 2. - 1., r - o); } return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y), mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z); }
void main() { vec3 p = vec3(vUv, uSlice); float a = 0., k = .5; for (float f = 4.; f < 40.; f *= 2.) { a += perlin(p, f) * k; k *= .55; }
  float w = worley(p, 4.) * .6 + worley(p, 8.) * .27 + worley(p, 16.) * .13; float base = clamp(a * .9 + .5, 0., 1.);
  outColor = vec4(clamp(mix(base, w, .35) * 1.15 - .05, 0., 1.), clamp(worley(p, 10.) * .65 + worley(p, 20.) * .35, 0., 1.), base, 1.); }`;

const CLOUDS = `${HEAD}${COMMON}
in vec2 vUv; uniform mat4 uInverse; uniform sampler2D uDepth; uniform int uSteps; uniform vec2 uWind; uniform float uClear, uShift; out vec4 outColor;
const float LOW = .34, TALL = 1.2;
vec3 drift_() { return vec3(uWind.x, 0., uWind.y) * uTime * .0032; }
// Cumulus : base plate, sommets bourgeonnants ; le bruit cellulaire creuse les bords.
float density(vec3 p, bool fine) {
  vec3 q = p / uR; float h = (q.y - LOW) / TALL; if (h < 0. || h > 1.) return 0.;
  vec3 drift = drift_(); float region = texture(uNoise, vec3(q.x * .033, .5, q.z * .033) + drift * .5).b;
  vec3 body = texture(uNoise, q * vec3(.105, .12, .105) + drift).rgb;
  float cover = mix(.4, .63, uCover) + (region - .5) * .75;
  float d = (body.r * .7 + body.g * .3 - (1. - cover)) * 4.2;
  d -= h * h * mix(1.5, .7, uCover); d *= smoothstep(0., .07, h);
  if (d <= 0.) return 0.;
  if (fine) {
    float big = texture(uNoise, q * .52 + drift * 2.).g, small = texture(uNoise, q * 1.7 + drift * 3.5).g;
    float carve = big * .62 + small * .38; carve = mix(carve, 1. - carve, smoothstep(.05, .3, h));
    d -= carve * 1.15 * (1. - .5 * sat(d));
  }
  return clamp(d * 2.6, 0., 1.);
}
float lobe(float mu, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5); }
void main() {
  vec4 far = uInverse * vec4(vUv * 2. - 1., 1., 1.); vec3 dir = normalize(far.xyz / far.w - uEye);
  float z = texture(uDepth, vUv).r; vec4 hit = uInverse * vec4(vUv * 2. - 1., z * 2. - 1., 1.); float limit = z < 1. ? length(hit.xyz / hit.w - uEye) : 1e6;
  if (dir.y < 0.) limit = min(limit, (uSea - uEye.y) / dir.y);
  // Le regard vers la cité reste toujours dégagé.
  float open = 1.; if (dir.y < -.001) { vec3 g = uEye - dir * uEye.y / dir.y; open = smoothstep(uClear, uClear + 1.1, length(g.xz) / uR); }
  float lo = (uR * LOW - uEye.y) / dir.y, hi = (uR * (LOW + TALL) - uEye.y) / dir.y; float a = max(min(lo, hi), 0.), b = min(min(max(lo, hi), limit), uR * 26.);
  if (open <= 0. || b <= a) { outColor = vec4(0., 0., 0., 1.); return; }
  a = max(a, uR * .8); b = min(b, a + uR * 14.);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uShift);
  // Rien ne se glisse entre le joueur et sa tortue.
  float near_ = min(length(uEye), uR * 7.);
  // Grands pas dans le vide, pas fins dans la matière.
  float unit = max((b - a) / float(uSteps) * 1.5, uR * .05); float t = a + unit * jitter; int idle = 9;
  vec3 sum = vec3(0.); float pass = 1.; float mu = dot(dir, uSunDir); float phase = mix(lobe(mu, .62), lobe(mu, -.18), .55);
  vec3 low = (uAmbient * .62 + uHorizon * .16) * (1. - uCover * .62), high = (uAmbient * 1.05 + uZenith * .5 + uHorizon * .22) * (1. - uCover * .5);
  float bolt = uFlash > 0. ? smoothstep(.56, .72, texture(uNoise, vec3(uEye.xz * .01 + dir.xz * .16, floor(uTime * .5) * .37)).b) : 0.;
  for (int i = 0; i < uSteps * 2; i++) {
    if (t > b) break;
    vec3 p = uEye + dir * t; float stride = unit * (.6 + .8 * sat((t - a) / (uR * 9.)));
    if (idle > 4) { if (density(p, false) > 0.) { idle = 0; t = max(a, t - stride * .8); } else t += stride; continue; }
    stride *= .36; float d = density(p, true) * open * smoothstep(near_ * .6, near_ * .95, t);
    if (d > .004) {
      idle = 0;
      float light = 0., reach_ = .07; for (int j = 0; j < 4; j++) { light += density(p + uSunDir * uR * reach_, j < 2) * reach_ * .62; reach_ *= 2.; }
      float h = sat((p.y / uR - LOW) / TALL);
      // Trois diffusions successives : cœur dense, lisière dorée, ombre jamais bouchée.
      float beam = exp(-light * 13.) * phase + exp(-light * 4.2) * .42 + exp(-light * 1.3) * .13;
      float powder = 1. - .55 * exp(-d * 7.);
      vec3 c = uSunColor * beam * powder * .62 + mix(low, high, h * h) * (.5 + .4 * (1. - d)) * (.55 + .45 * exp(-light * 5.)) + vec3(.65, .78, 1.) * uFlash * bolt * 3.4 * exp(-light * 3.);
      c = mix(c, uHorizon * .95, 1. - exp(-t / uR * .036));
      float k = exp(-d * stride / uR * 17.); sum += pass * c * (1. - k); pass *= k; if (pass < .015) { pass = 0.; break; }
    } else idle++;
    t += stride;
  }
  outColor = vec4(sum, pass);
}`;

// Les images précédentes, reprojetées, affinent les nuages sans les flouter.
const SETTLE = `${HEAD} in vec2 vUv; uniform sampler2D uNew, uOld; uniform mat4 uInverse, uBefore; uniform vec3 uEye; uniform float uR, uFresh; out vec4 outColor;
void main() {
  vec2 px = 1. / vec2(textureSize(uNew, 0)); vec4 now = texture(uNew, vUv), lo = now, hi = now, mid = now;
  for (int i = 0; i < 9; i++) if (i != 4) { vec4 s = texture(uNew, vUv + (vec2(i % 3, i / 3) - 1.) * px); lo = min(lo, s); hi = max(hi, s); mid += s; }
  vec4 far = uInverse * vec4(vUv * 2. - 1., 1., 1.); vec3 dir = normalize(far.xyz / far.w - uEye);
  float t = (uR * .75 - uEye.y) / dir.y; if (t < 0. || t > uR * 12.) t = uR * 12.;
  vec4 at = uBefore * vec4(uEye + dir * t, 1.); vec2 uv = at.xy / at.w * .5 + .5;
  bool lost = uFresh > .5 || at.w <= 0. || any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)));
  outColor = lost ? mid / 9. : mix(clamp(texture(uOld, uv), lo, hi), now, .12);
}`;

// Particules : panaches, flammes, gerbes, étincelles et écume posée sur l'eau.
const PUFF_VERTEX = `${HEAD}
layout(location=0) in vec4 aSpot; layout(location=1) in vec4 aMove; layout(location=2) in vec4 aLife; layout(location=3) in vec4 aTint; uniform mat4 uView; uniform vec3 uEye; uniform float uSea; out vec2 vUv; out vec3 vAt; flat out vec4 vLife, vTint; flat out int vKind; flat out float vSize;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vUv = c; vKind = int(aMove.w + .5); vLife = aLife; vTint = aTint; vSize = aSpot.w;
  vec3 look = normalize(uEye - aSpot.xyz), p = aSpot.xyz;
  if (vKind == 4 || vKind == 5) p += vec3(c.x, 0., c.y) * aSpot.w;
  else if (vKind == 3) { float l = length(aMove.xyz); vec3 axis = l > 1e-5 ? aMove.xyz / l : vec3(0., 1., 0.); p += axis * c.y * (l + aSpot.w) + normalize(cross(axis, look)) * c.x * aSpot.w; }
  else { vec3 right = normalize(vec3(look.z, 0., -look.x)), up = cross(look, right); float a = aLife.y * 6.28; p += (right * (c.x * cos(a) - c.y * sin(a)) + up * (c.x * sin(a) + c.y * cos(a))) * aSpot.w; }
  vAt = p; gl_Position = uView * vec4(p, 1.);
}`;
const PUFF = `${HEAD}${COMMON}
in vec2 vUv; in vec3 vAt; flat in vec4 vLife, vTint; flat in int vKind; flat in float vSize; uniform sampler2D uDepth; uniform mat4 uInverse; out vec4 outColor;
void main() {
  float r = length(vUv), t = vLife.x; bool flat_ = vKind == 4 || vKind == 5; if (r > 1. && vKind != 3) discard;
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(uDepth, 0)); vec4 q = uInverse * vec4(vec3(uv, texture(uDepth, uv).r) * 2. - 1., 1.);
  float gap = length(q.xyz / q.w - uEye) - length(vAt - uEye); float soft = flat_ ? step(0., gap) : sat(gap / (vSize * .45));
  if (!flat_ && vKind != 3) soft *= sat((vAt.y - uSea) / (vSize * .4) + .15);
  float a = vLife.z * soft; if (a <= .002) discard;
  float n = texture(uNoise, vec3(vUv * .17 + vLife.y * 7., vLife.y * 3. + t * .22)).r, fine = texture(uNoise, vec3(vUv * .3 + vLife.y * 5., t * .3)).g;
  vec3 white = uSunColor * .3 * cloudShadow(vAt) + uAmbient * 1.05;
  if (vKind == 0) {
    float d = smoothstep(.95, .2, r + (n - .5) * 1.5 + (.5 - fine) * .5) * smoothstep(0., .08, t) * pow(1. - t, 1.3);
    vec3 up = normalize(vec3(vUv.x * .7, vUv.y + .4, .5)); float lit = .55 + .45 * dot(up, normalize(uSunDir + .2)) ;
    outColor = vec4(vTint.rgb * white * (.5 + lit) * (.55 + .8 * n), 1.) * sat(d * 1.5) * a; return;
  }
  if (vKind == 1) {
    float d = smoothstep(.9, .1, r + (n - .5) * 1.5 + (.5 - fine) * .7) * (1. - t); float heat = d * (1.25 - t * .7);
    vec3 c = vec3(5.5, 1.25, .12) * pow(heat, 1.2) + vec3(2., 2.6, 1.1) * pow(heat, 4.); outColor = vec4(c * a, sat(d * 1.8) * a); return;
  }
  if (vKind == 2) {
    float d = smoothstep(.95, .25, r + (n - .5) * 1.2 + (.5 - fine) * .9) * smoothstep(0., .06, t) * pow(1. - t, .8); outColor = vec4(white * vec3(.93, .98, 1.), 1.) * d * a * .8; return;
  }
  if (vKind == 3) { float d = exp(-vUv.x * vUv.x * 5.) * smoothstep(1., .3, abs(vUv.y)); outColor = vec4(vTint.rgb * 7. * d * a * (1. - t * t), d * a * .2); return; }
  if (vKind == 6) { float d = exp(-r * r * 6.) - .0025; outColor = vec4(vTint.rgb * max(d, 0.) * 6. * a * (1. - t), 0.); return; }
  float lace = texture(uNoise, vec3(vAt.xz / uR * 3.1, uTime * .03)).g * .6 + n * .5;
  float shape = vKind == 4 ? smoothstep(.22, 0., abs(r - .78)) : smoothstep(1., .1, r);
  float d = smoothstep(.42, .8, shape * .62 + lace * .55 - t * .32) * shape * (1. - t); outColor = vec4(white, 1.) * d * a;
}`;

// Repli : dôme d'écailles lumineuses autour de la carapace.
const DOME_VERTEX = `${HEAD} uniform mat4 uView; uniform float uR, uSea; out vec3 vAt; out vec2 vCell;
void main() { int quad = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 c = ivec2(quad % 48, quad / 48) + ivec2(k == 1 || k == 2 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0);
  float a = float(c.x) / 48. * 6.2831853, b = float(c.y) / 14. * 1.5707963; vCell = vec2(a / 6.2831853, b / 1.5707963); vAt = vec3(cos(a) * cos(b) * uR * 1.78, uSea + sin(b) * uR * 1.12, sin(a) * cos(b) * uR * 1.78); gl_Position = uView * vec4(vAt, 1.); }`;
const DOME = `${HEAD}${COMMON}
in vec3 vAt; in vec2 vCell; uniform sampler2D uDepth; uniform mat4 uInverse; uniform float uShield; out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(uDepth, 0)); vec4 q = uInverse * vec4(vec3(uv, texture(uDepth, uv).r) * 2. - 1., 1.); vec3 v = uEye - vAt; float away = length(v);
  float gap = length(q.xyz / q.w - uEye) - away; if (gap < 0. || vCell.y > uShield * 1.05) discard;
  vec3 n = normalize(vec3(vAt.x, (vAt.y - uSea) * 2.5, vAt.z)); float rim = pow(1. - abs(dot(n, v / away)), 2.4);
  // Écailles hexagonales, effacées près du sommet où elles se serreraient.
  vec2 g = vec2(vCell.x * 36., vCell.y * 9.), k = vec2(1., 1.7320508); g.y *= 1.7320508 * .5;
  vec2 u = mod(g, k) - k * .5, w = mod(g - k * .5, k) - k * .5; vec2 f = abs(dot(u, u) < dot(w, w) ? u : w);
  float line = smoothstep(.42, .485, max(dot(f, k * .5), f.x)) * smoothstep(.86, .5, vCell.y);
  float wave = .5 + .5 * sin(vCell.y * 14. - uTime * 3.); float edge = smoothstep(.12, 0., uShield * 1.05 - vCell.y) * step(uShield, .98); float shore = exp(-gap / uR * 26.) * .6 + smoothstep(.08, 0., vCell.y) * .5;
  float power = rim * .5 + line * (.1 + .16 * wave) + edge * 1.5 + shore * .55 + .018; vec3 c = mix(vec3(.12, .75, .62), vec3(.65, 1., .85), sat(power)); outColor = vec4(c * power * uShield, power * .2 * uShield);
}`;

const COMPOSE = `${HEAD}${COMMON}
in vec2 vUv; uniform mat4 uInverse, uProject; uniform sampler2D uScene, uDepth, uClouds; uniform vec2 uPixel, uHeading; uniform float uChop, uRain, uWake, uAo, uShell; uniform vec2 uSurge; uniform vec3 uTint; uniform vec4 uFalls; uniform int uWaves; out vec4 outColor;
vec3 waves(vec2 p, int count) {
  float it = 0., f = 1., speed = 1.1, w = 1., s = 0., total = 0.; vec2 grad = vec2(0.);
  for (int i = 0; i < count; i++) {
    vec2 d = vec2(sin(it), cos(it)); float x = dot(d, p) * f + uTime * speed; float v = exp(sin(x) - 1.); float dx = v * cos(x);
    p -= d * dx * w * .3; s += v * w; grad += d * dx * w * f; total += w; w *= .8; f *= 1.2; speed *= 1.075; it += 1232.399;
  }
  return vec3(s, grad) / total;
}
// Ressac : une vraie vague annulaire quitte la carapace.
float swell(vec2 q) { float l = length(q) - uSurge.x; return uSurge.y > 0. ? uSurge.y * exp(-l * l * (l > 0. ? 260. : 60.)) : 0.; }
vec3 worldAt(vec2 uv, float z) { vec4 p = uInverse * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }
float depthAt(vec2 uv) { return texture(uDepth, uv).r; }
float noise(vec3 p) { return texture(uNoise, p).r; }
void main() {
  vec3 dir = normalize(worldAt(vUv, 1.) - uEye); float z = depthAt(vUv); vec3 ground = worldAt(vUv, z); float reach = z < 1. ? length(ground - uEye) : 1e7;
  vec3 color = texture(uScene, vUv).rgb; float distance_ = reach;
  if (z < 1. && uAo > 0.) {
    vec3 right = worldAt(vUv + vec2(uPixel.x, 0.), depthAt(vUv + vec2(uPixel.x, 0.))) - ground, up = worldAt(vUv + vec2(0., uPixel.y), depthAt(vUv + vec2(0., uPixel.y))) - ground;
    vec3 n = normalize(cross(right, up)); float radius = .3; float px = radius / reach * uAo; float occ = 0.; float spin = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
    for (int i = 0; i < 8; i++) { float a = spin + float(i) * 2.4; vec2 uv = vUv + vec2(cos(a), sin(a) * uPixel.y / uPixel.x) * px * sqrt((float(i) + .5) / 8.); vec3 q = worldAt(uv, depthAt(uv)) - ground; float l = length(q) + 1e-4; occ += max(dot(q / l, n) - .12, 0.) * (1. - smoothstep(radius, radius * 2.5, l)); }
    color *= 1. - min(occ / 8. * 1.9, .72);
  }
  float amp = uR * .017 * uChop;
  if (dir.y < -.0015) {
    float t = (uSea + amp * .5 - uEye.y) / dir.y; vec3 p = uEye + dir * t; float far = t / uR;
    if (far < 14.) for (int i = 0; i < 3; i++) { p = uEye + dir * t; t += (p.y - uSea - (waves(p.xz / uR * 13., 7).x - .35) * amp * 2.4 - swell(p.xz / uR) * uR * .1) / -dir.y * .85; }
    if (t < reach) {
      p = uEye + dir * t; far = t / uR; vec2 q = p.xz / uR; vec3 w = waves(q * 13., uWaves); vec3 rip = waves(q * 63. + 7., 7);
      float calm = 1. / (1. + far * .16); vec2 slope = (w.yz * .30 * uChop + rip.yz * .055 * (.35 + uChop * .65)) * calm;
      if (uRain > 0.) for (int k = 0; k < 2; k++) { vec2 c = p.xz * (2.1 + float(k)) / max(1., uR * .1); vec2 id = floor(c), f = fract(c) - .5; float age = fract(uTime * 1.3 + hash21(id + float(k) * 7.)); float r = length(f); slope += f / max(r, .01) * sin((r - age * .5) * 46.) * smoothstep(.09, 0., abs(r - age * .5)) * (1. - age) * .32 * uRain * calm; }
      float crestal = swell(q); if (uSurge.y > 0.) { float e = .012; vec2 o = q / max(length(q), .01); slope += o * (swell(q + o * e) - swell(q - o * e)) * .1 / (2. * e); }
      vec3 n = normalize(vec3(-slope.x, 1., -slope.y)); float thick = reach - t;
      vec2 bend = n.xz * .045 / (1. + far * .3) * sat(thick / uR * 6.); vec2 uv = clamp(vUv + bend, .001, .999); float zr = depthAt(uv); float deep = zr < 1. ? length(worldAt(uv, zr) - uEye) - t : 1e6; if (deep < 0.) { uv = vUv; deep = thick; }
      float k = deep / uR; vec3 absorb = exp(-k * vec3(9., 2.6, 2.1)); vec3 below = texture(uScene, uv).rgb;
      float sun = sat(uSunDir.y + .15); float cs = cloudShadow(p); vec3 light = uSunColor * .32 * sun * cs + uAmbient * .95;
      vec3 body = mix(vec3(.004, .035, .06), vec3(.012, .13, .15), sat(w.x * 1.1)) * light * 1.9 * uTint;
      float shoal = exp(-max(length(q) - uShell, 0.) * 3.2); body += vec3(.015, .13, .115) * light * shoal * .9 * uTint;
      body += vec3(.02, .3, .24) * uSunColor * .22 * cs * smoothstep(.42, .85, w.x) * pow(sat(dot(dir, uSunDir) * .5 + .5), 2.) * uChop;
      vec3 color_ = mix(body, below * vec3(.75, .95, .95), absorb * step(k, 40.));
      vec3 r = reflect(dir, n); r.y = abs(r.y) + .02; r = normalize(r); float fres = .02 + .98 * pow(1. - sat(dot(-dir, n)), 5.); fres = min(fres, .78);
      vec3 sky = skyBase(r); float cl = noise(vec3(q.x * .13 + r.x * .5 + uTime * .002, .3, q.y * .13 + r.z * .5)); sky *= mix(vec3(1.), uTint, .3); sky = mix(sky, uHorizon * .9 + uSunColor * .09, smoothstep(.66 - uCover * .35, .9 - uCover * .3, cl) * .6);
      color_ = mix(color_, sky, fres);
      vec3 h = normalize(uSunDir - dir); float nh = sat(dot(n, h)); float gloss = mix(500., 90., sat(far * .08)); color_ += uSunColor * (pow(nh, gloss) * 2.6 + pow(nh, gloss * .12) * .05) * cs * (1. - uCover * .75);
      // Écume : crêtes, contact avec la carapace et sillage.
      float lace = noise(vec3(q * 1.9, uTime * .02)) * .6 + texture(uNoise, vec3(q * 4.6, uTime * .03)).g * .55;
      float crest = smoothstep(.62, .95, w.x + (uChop - 1.) * .09) * uChop * .55;
      float shore = thick < uR ? exp(-thick / uR * 15.) * (.7 + .3 * sin(uTime * 1.6 - thick / uR * 60. + lace * 7.)) : 0.;
      vec2 b = vec2(dot(q, uHeading), dot(q, vec2(-uHeading.y, uHeading.x))); float back = -b.x - .4; float arm = abs(abs(b.y) - (1.02 + back * .3)); float trail = back > 0. ? (exp(-arm * arm * 26. / (1. + back)) + .5 * exp(-b.y * b.y * 1.6)) * exp(-back * .42) : 0.;
      float bow = exp(-abs(length(b / vec2(1.13, 1.)) - uShell - .05) * 9.) * .55;
      float foam = sat(smoothstep(.45, .95, lace * .8 + crest) * crest * 1.3 * calm + smoothstep(.35, .8, lace + shore * .75) * shore * 1.25 + smoothstep(.45, .85, lace + (trail + bow) * .3) * (trail * .55 + bow) * .8 * uWake);
      // Bouillon et ronds au pied des chutes, crête blanche du ressac.
      for (int k = 0; k < 2; k++) { float r = length(q - (k == 0 ? uFalls.xy : uFalls.zw)); foam = max(foam, uWake * sat(smoothstep(.3, .75, lace + exp(-r * 13.) * .8) * exp(-r * 9.) * 1.5 + smoothstep(.5, 1., sin(r * 95. - uTime * 5.)) * exp(-r * 9.) * lace * .7)); }
      foam = max(foam, smoothstep(.4, .9, crestal * .85 + lace * .4) * sat(crestal * 1.8));
      color_ = mix(color_, vec3(.88, .95, .97) * (uSunColor * .34 * sun * cs + uAmbient * 1.25), foam * .92);
      color = color_; distance_ = t;
    }
  }
  if (distance_ > 1e6) {
    color = skyBase(dir); float s = dot(dir, uSunDir); float disc = smoothstep(.99935, .9996, s); float moon = step(.5, uNight);
    float face = mix(1., .7 + .5 * noise(dir * 5.), moon); color += uSunColor * disc * mix(14., 9., moon) * face * (1. - uCover * .8);
    vec3 g = dir * 210.; vec3 id = floor(g); float star = hash21(id.xy + id.z * 17.); vec3 f = fract(g) - .5; color += vec3(.8, .9, 1.) * smoothstep(.992, 1., star) * smoothstep(.22, 0., length(f)) * uNight * 1.6 * (.7 + .3 * sin(uTime * 3. + star * 900.)) * (1. - uCover) * smoothstep(0., .15, dir.y);
    float band = pow(sat(1. - abs(dot(dir, normalize(vec3(.4, .5, -.75)))) * 2.4), 2.); color += vec3(.05, .06, .11) * band * noise(dir * 1.7) * uNight * (1. - uCover);
  }
  // Air : brume lointaine et nappes basses.
  float far = min(distance_, 1e5) / uR; vec3 end = uEye + dir * min(distance_, uR * 60.); float low = exp(-max(end.y - uSea, 0.) / uR * 3.);
  float away = smoothstep(1.5, 3.4, length(end.xz) / uR); float fog = distance_ > 1e6 ? smoothstep(.12, 0., dir.y) * .5 : 1. - exp(-max(far - 3., 0.) * (.028 + uMist * .12)); 
  float bank = min(uMist * 1.7, 1.) * low * (.3 + .7 * away) * smoothstep(.22, .58, noise(vec3(end.xz / uR * .22 + uTime * .004, uTime * .003))); fog = max(fog, bank * .92);
  vec3 air = mix(uHorizon, skyBase(normalize(vec3(dir.x, .06, dir.z))), .5); color = mix(color, air, sat(fog));
  vec4 cloud = vec4(0.); float ws = 0.; vec2 cp = 1. / vec2(textureSize(uClouds, 0)); for (int i = 0; i < 9; i++) { vec2 o = vec2(i % 3, i / 3) - 1.; float w = exp(-dot(o, o) * 1.6); cloud += texture(uClouds, vUv + o * cp * .6) * w; ws += w; } cloud /= ws;
  color = color * cloud.a + cloud.rgb;
  outColor = vec4(min(max(color, 0.), 30.), 1.);
}`;

const BRIGHT = `${HEAD} in vec2 vUv; uniform sampler2D uImage; uniform vec2 uPixel; out vec4 outColor; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture(uImage, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPixel).rgb, 9.); c *= .25; float l = dot(c, vec3(.3, .59, .11)); outColor = vec4(c * smoothstep(.95, 2.1, l), 1.); }`;
const BLUR = `${HEAD} in vec2 vUv; uniform sampler2D uImage; uniform vec2 uPixel; out vec4 outColor; void main() { vec3 c = texture(uImage, vUv).rgb * .204; c += (texture(uImage, vUv + uPixel * 1.41).rgb + texture(uImage, vUv - uPixel * 1.41).rgb) * .304; c += (texture(uImage, vUv + uPixel * 3.3).rgb + texture(uImage, vUv - uPixel * 3.3).rgb) * .094; outColor = vec4(c, 1.); }`;

const FINAL = `${HEAD} in vec2 vUv; uniform sampler2D uImage, uBloom; uniform vec2 uPixel; uniform float uTime, uRain, uNight, uExposure, uAspect; uniform vec2 uWind; out vec4 outColor;
vec3 tone(vec2 uv) { vec3 c = (texture(uImage, uv).rgb + texture(uBloom, uv).rgb * .55) * uExposure; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 m = tone(vUv); vec2 e = uPixel; float nw = luma(tone(vUv + vec2(-e.x, e.y))), ne = luma(tone(vUv + e)), sw = luma(tone(vUv - e)), se = luma(tone(vUv + vec2(e.x, -e.y))), mm = luma(m);
  float lo = min(mm, min(min(nw, ne), min(sw, se))), hi = max(mm, max(max(nw, ne), max(sw, se)));
  if (hi - lo > .045) { vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); d.y = -d.y; d = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se)); float k = 1. / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008)); d = clamp(d * k, -7., 7.) * e;
    vec3 a = .5 * (tone(vUv + d * -.1667) + tone(vUv + d * .1667)); vec3 b = a * .5 + .25 * (tone(vUv - d * .5) + tone(vUv + d * .5)); float l = luma(b); m = l < lo || l > hi ? a : b; }
  if (uRain > 0.) for (int i = 0; i < 3; i++) { float s = 26. + float(i) * 17.; vec2 p = vec2(vUv.x * uAspect, vUv.y); p.x += p.y * (.10 + uWind.x * .05); p *= vec2(s, s * .16); p.y += uTime * (3.4 + float(i) * .8); float col = floor(p.x); p.y += hash(vec2(col, i)) * 9.; float drop = step(.62, hash(vec2(col, floor(p.y)))); vec2 f = fract(p); m += vec3(.55, .66, .74) * drop * smoothstep(.09, 0., abs(f.x - .5)) * smoothstep(0., .5, f.y) * smoothstep(1., .55, f.y) * .23 * uRain * (.55 + .45 * (1. - uNight)); }
  vec2 c = vUv - .5; m *= 1. - dot(c, c) * .22; m = mix(vec3(luma(m)), m, 1.02); m = mix(m, m * m * (3. - 2. * m), .18); m += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255. * 1.5;
  outColor = vec4(m, 1.);
}`;

export const PROGRAMS = {
  object: [OBJECT_VERTEX, OBJECT_FRAGMENT],
  depth: [OBJECT_VERTEX, DEPTH_FRAGMENT],
  noise: [SCREEN_VERTEX, NOISE],
  clouds: [SCREEN_VERTEX, CLOUDS],
  settle: [SCREEN_VERTEX, SETTLE],
  puff: [PUFF_VERTEX, PUFF],
  dome: [DOME_VERTEX, DOME],
  compose: [SCREEN_VERTEX, COMPOSE],
  bright: [SCREEN_VERTEX, BRIGHT],
  blur: [SCREEN_VERTEX, BLUR],
  final: [SCREEN_VERTEX, FINAL],
};
