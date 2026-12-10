/* ==========================================================================
   Muthunagar Karuvadu: "From the tide" scroll voyage
   A pinned WebGL stage driven by scroll: dawn surface, the dive, a swirling
   shoal, the hero fish, and the sun-drying rack. Plain WebGL, no libraries.
   ========================================================================== */
(() => {
  'use strict';

  const section = document.getElementById('top');
  const stage = section && section.querySelector('.voyage-stage');
  const canvas = document.getElementById('voyageCanvas');
  if (!section || !stage || !canvas) return;

  const chapters = [...section.querySelectorAll('.chapter')].map((el) => ({
    el, from: parseFloat(el.dataset.from), to: parseFloat(el.dataset.to),
  }));
  const hudLabel = section.querySelector('[data-hud-label]');
  const hudValue = section.querySelector('[data-hud-value]');
  const railFill = section.querySelector('.rail-fill');
  const cue = section.querySelector('.voyage-cue');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------------------
  // Scroll progress and the DOM layer (works even without WebGL)
  // ------------------------------------------------------------------------
  let pTarget = 0, p = 0;
  function readScroll() {
    const r = section.getBoundingClientRect();
    const run = Math.max(1, r.height - stage.offsetHeight);
    pTarget = clamp(-r.top / run, 0, 1);
  }

  function hud(q) {
    let label, value;
    if (q < 0.1) { label = 'Surface'; value = '8°48′N · 78°09′E'; }
    else if (q < 0.55) { label = 'Depth'; value = `${Math.round(ss(0.09, 0.22, q) * 6 + ss(0.22, 0.55, q) * 36)} m`; }
    else if (q < 0.72) { label = 'The catch'; value = 'Firm · bright-eyed'; }
    else if (q < 0.88) { label = 'On the rack'; value = `Day ${1 + Math.min(2, Math.floor(ss(0.72, 0.88, q) * 3))} · 34°C`; }
    else { label = 'Packed'; value = 'Vacuum sealed'; }
    if (hudLabel.textContent !== label) hudLabel.textContent = label;
    if (hudValue.textContent !== value) hudValue.textContent = value;
  }

  function updateDom(q) {
    for (const c of chapters) {
      const fadeIn = c.from <= 0 ? 1 : ss(c.from, c.from + 0.035, q);
      const fadeOut = c.to >= 1 ? 1 : 1 - ss(c.to - 0.035, c.to, q);
      const o = fadeIn * fadeOut;
      const y = (1 - fadeIn) * 40 - (1 - fadeOut) * 40;
      c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      const on = o > 0.5;
      if (c.on !== on) { c.on = on; c.el.classList.toggle('on', on); c.el.inert = !on; }
    }
    section.style.setProperty('--p', q.toFixed(4));
    section.style.setProperty('--dark', (ss(0.08, 0.2, q) * (1 - ss(0.67, 0.76, q))).toFixed(3));
    railFill.style.transform = `scaleY(${q.toFixed(4)})`;
    cue.style.opacity = (1 - ss(0.01, 0.05, q)).toFixed(3);
    hud(q);
  }

  // ------------------------------------------------------------------------
  // WebGL
  // ------------------------------------------------------------------------
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, premultipliedAlpha: true });

  function domOnlyLoop() {
    // no WebGL: CSS gradients follow --p, chapters still choreograph
    const tick = () => { readScroll(); p += (pTarget - p) * 0.15; updateDom(p); requestAnimationFrame(tick); };
    section.classList.add('no-gl');
    requestAnimationFrame(tick);
  }
  if (!gl) { domOnlyLoop(); return; }

  // ---- fish geometry: one unit long, head at +x ----------------------------
  function buildFish() {
    const pos = [], nor = [], info = [], idx = [];
    const NS = 36, NR = 22;
    const height = (u) => {
      const f = Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 1.25));
      return 0.022 * (1 - u) + 0.15 * Math.pow(Math.max(f, 0), 0.62);
    };
    const width = (u) => height(u) * 0.52;
    const X = (u) => -0.5 + u;
    for (let i = 0; i <= NS; i++) {
      const u = i / NS, h = height(u), w = width(u);
      for (let j = 0; j < NR; j++) {
        const a = (j / NR) * TAU, sa = Math.sin(a), ca = Math.cos(a);
        pos.push(X(u), h * sa * (sa < 0 ? 1.12 : 1), w * ca);
        nor.push(0, 0, 0);
        info.push(0, sa);
      }
    }
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < NR; j++) {
        const a = i * NR + j, b = i * NR + ((j + 1) % NR), c = a + NR, d = b + NR;
        idx.push(a, c, b, b, c, d);
      }
    }
    const P = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
      const pa = P(a), pb = P(b), pc = P(c);
      const e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
      const e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const k of [a, b, c]) { nor[k * 3] += n[0]; nor[k * 3 + 1] += n[1]; nor[k * 3 + 2] += n[2]; }
    }
    for (let k = 0; k < nor.length; k += 3) {
      let [x, y, z] = [nor[k], nor[k + 1], nor[k + 2]];
      let l = Math.hypot(x, y, z);
      if (l < 1e-6) { x = 1; y = 0; z = 0; l = 1; }
      const vy = pos[k + 1], vz = pos[k + 2];
      const s = (y * vy + z * vz) < 0 && Math.hypot(vy, vz) > 1e-4 ? -1 : 1;
      nor[k] = (x / l) * s; nor[k + 1] = (y / l) * s; nor[k + 2] = (z / l) * s;
    }
    const tri = (pts, part, nrm) => {
      const base = pos.length / 3;
      let n = nrm;
      if (!n) {
        const [a, b, c] = pts;
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
      }
      for (const q of pts) { pos.push(...q); nor.push(...n); info.push(part, 0); }
      idx.push(base, base + 1, base + 2);
    };
    const tt = [-0.49, 0.032, 0], tb = [-0.49, -0.032, 0];
    const tipT = [-0.77, 0.22, 0], tipB = [-0.77, -0.22, 0], notch = [-0.66, 0, 0];
    tri([tt, tipT, notch], 1, [0, 0, 1]);
    tri([tt, notch, tb], 1, [0, 0, 1]);
    tri([tb, notch, tipB], 1, [0, 0, 1]);
    tri([[0.13, height(0.63) - 0.012, 0], [-0.04, 0.3, 0], [-0.15, height(0.35) - 0.012, 0]], 1, [0, 0, 1]);
    tri([[-0.24, height(0.26) - 0.008, 0], [-0.33, 0.13, 0], [-0.36, height(0.14) - 0.006, 0]], 1, [0, 0, 1]);
    tri([[-0.1, -height(0.4) * 1.12 + 0.012, 0], [-0.3, -height(0.2) * 1.12 + 0.008, 0], [-0.27, -0.19, 0]], 1, [0, 0, 1]);
    for (const side of [1, -1]) {
      const zb = width(0.72) * 0.9 * side;
      tri([[0.22, -0.03, zb], [0.2, -0.07, zb], [0.04, -0.1, zb + 0.07 * side]], 1);
    }
    const ue = 0.87, he = height(ue), we = width(ue), ey = 0.03;
    const ez = we * Math.sqrt(Math.max(0, 1 - (ey / he) ** 2));
    for (const side of [1, -1]) {
      for (const [r, part, lift] of [[0.03, 3, 0.004], [0.017, 2, 0.008]]) {
        const cz = (ez + lift) * side, n = [0.25, 0, side];
        for (let s = 0; s < 14; s++) {
          const a0 = (s / 14) * TAU, a1 = ((s + 1) / 14) * TAU;
          const p0 = [X(ue), ey, cz];
          const p1 = [X(ue) + r * Math.cos(a0), ey + r * Math.sin(a0), cz];
          const p2 = [X(ue) + r * Math.cos(a1), ey + r * Math.sin(a1), cz];
          tri(side > 0 ? [p0, p1, p2] : [p0, p2, p1], part, n);
        }
      }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), info: new Float32Array(info), idx: new Uint16Array(idx) };
  }

  // ---- shaders --------------------------------------------------------------
  const BG_VS = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const BG_FS = `
    precision highp float;
    uniform vec2 uRes; uniform float uT, uP, uWL, uDive, uDeep, uDry;
    uniform vec4 uRack; uniform vec2 uSun;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float caustic(vec2 p, float t) {
      vec2 q = p;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        q += vec2(sin(q.y * 1.7 + t * 0.8 + fi), cos(q.x * 1.3 - t * 0.6 + fi * 1.7)) * 0.45;
      }
      float l = abs(sin(q.x) * sin(q.y * 0.9));
      return pow(1.0 - smoothstep(0.0, 0.22, l), 2.0);
    }
    vec3 snow(vec2 ap, float layer, float drift) {
      vec2 g = ap * (11.0 + layer * 9.0) + vec2(0.0, drift * (1.0 + layer));
      vec2 c = floor(g), f = fract(g) - 0.5;
      float h = hash(c + layer * 7.1);
      vec2 o = (vec2(hash(c + 1.3), hash(c + 2.1)) - 0.5) * 0.7;
      float d = length(f - o);
      return vec3(0.8, 0.95, 1.0) * smoothstep(0.07 * h + 0.01, 0.0, d) * step(0.62, h) * (0.5 + 0.5 * layer);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      float asp = uRes.x / uRes.y;
      vec2 ap = vec2(uv.x * asp, uv.y);

      // dawn sky
      vec3 sky = mix(vec3(0.97, 0.75, 0.53), vec3(0.98, 0.87, 0.74), smoothstep(uWL, 1.0, uv.y));
      float sd = length((uv - uSun) * vec2(asp, 1.0));
      sky += vec3(1.0, 0.7, 0.35) * exp(-sd * 4.0) * 0.35;
      sky = mix(sky, vec3(1.0, 0.93, 0.72), smoothstep(0.105, 0.1, sd));

      // sea from above
      float below = max(uWL - uv.y, 0.0);
      float k = 1.0 / (below + 0.035);
      vec3 sea = mix(vec3(0.33, 0.6, 0.66), vec3(0.06, 0.3, 0.42), smoothstep(0.0, 0.5, below));
      float w = sin(ap.x * (6.0 + k * 0.6) + k * 1.6 - uT * 1.4 + noise(vec2(ap.x * 3.0, k * 0.8)) * 3.0);
      sea += smoothstep(0.82, 1.0, w) * 0.07;
      float col = exp(-pow((uv.x - uSun.x) * asp * 8.0 / (1.0 + below * 3.0), 2.0));
      float glint = pow(noise(vec2(ap.x * 150.0, k * 9.0 - uT * 3.0)), 10.0) * 4.0;
      sea += vec3(1.0, 0.88, 0.6) * col * glint * (1.0 - smoothstep(0.0, 0.35, below));

      // underwater
      vec3 top = mix(vec3(0.16, 0.56, 0.65), vec3(0.04, 0.22, 0.31), uDeep);
      vec3 bot = mix(vec3(0.03, 0.19, 0.29), vec3(0.006, 0.035, 0.065), uDeep);
      vec3 uw = mix(bot, top, pow(uv.y, 1.25));
      float lit = smoothstep(0.2, 1.0, uv.y) * (1.0 - uDeep * 0.75);
      uw += caustic(ap * 4.5, uT * 0.9) * 0.16 * lit * vec3(0.8, 1.0, 0.95);
      vec2 dv = ap - vec2(0.68 * asp, 1.45);
      float ang = atan(dv.x, -dv.y);
      float r = (sin(ang * 15.0 + uT * 0.22) * 0.5 + 0.5) * (sin(ang * 26.0 - uT * 0.31) * 0.5 + 0.5);
      uw += pow(r, 3.0) * 0.2 * smoothstep(-0.2, 1.0, uv.y) * (1.0 - uDeep * 0.6) * vec3(0.7, 0.95, 1.0);
      float drift = uP * 26.0 + uT * 0.06;
      uw += (snow(ap, 0.0, drift) + snow(ap, 1.0, drift)) * 0.3;

      vec3 water = mix(sea, uw, uDive);
      float edge = uWL + 0.006 * sin(ap.x * 18.0 + uT * 2.0) + 0.004 * sin(ap.x * 41.0 - uT * 3.1);
      vec3 c = uv.y > edge ? sky : water;
      c += exp(-pow((uv.y - edge) * 220.0, 2.0)) * 0.35 * vec3(1.0, 0.97, 0.9);

      // the drying shore
      vec3 shore = mix(vec3(0.95, 0.63, 0.27), vec3(0.99, 0.87, 0.63), smoothstep(0.1, 1.0, uv.y));
      vec2 ds = (uv - vec2(0.8, 0.84)) * vec2(asp, 1.0);
      shore += vec3(1.0, 0.85, 0.5) * exp(-length(ds) * 3.0) * 0.4;
      shore = mix(shore, vec3(1.0, 0.95, 0.78), smoothstep(0.085, 0.08, length(ds)));
      float hz = 0.17 + 0.004 * sin(ap.x * 30.0 + uT);
      shore = mix(shore, vec3(0.2, 0.5, 0.58), smoothstep(hz, hz - 0.003, uv.y) * smoothstep(0.11, 0.113, uv.y));
      vec3 sand = mix(vec3(0.86, 0.74, 0.55), vec3(0.93, 0.84, 0.67), noise(ap * 90.0) * 0.6 + uv.y * 3.0);
      shore = mix(shore, sand, smoothstep(0.113, 0.108, uv.y));
      // bamboo rack
      float ropeHalf = max((uRack.y - uRack.x) * 0.5, 0.01), ropeMid = (uRack.x + uRack.y) * 0.5;
      float sag = 0.022 * (1.0 - pow((uv.x - ropeMid) / ropeHalf, 2.0));
      float ropeY = uRack.z - sag;
      float inRope = step(uRack.x, uv.x) * step(uv.x, uRack.y);
      float rope = smoothstep(2.2 / uRes.y, 0.0, abs(uv.y - ropeY)) * inRope;
      float pole = (smoothstep(5.0 / uRes.x, 0.0, abs(uv.x - uRack.x)) + smoothstep(5.0 / uRes.x, 0.0, abs(uv.x - uRack.y)))
                 * step(uv.y, uRack.z + 0.03) * step(0.06, uv.y);
      shore = mix(shore, vec3(0.42, 0.28, 0.16), clamp(rope + pole, 0.0, 1.0) * uRack.w);

      c = mix(c, shore, uDry);
      c *= 1.0 - 0.22 * pow(length(uv - 0.5) * 1.25, 2.2);
      c += (hash(gl_FragCoord.xy + fract(uT) * 91.0) - 0.5) * 0.022;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const FISH_VS = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aInfo;
    uniform mat4 uVP; uniform mat4 uM;
    uniform float uTime; uniform float uPhase; uniform float uAmp; uniform float uFreq;
    varying vec3 vN; varying vec3 vWP; varying vec2 vInfo; varying vec3 vLP;
    void main() {
      vec3 p = aPos;
      float s = max(0.0, 0.3 - p.x);
      float k = 7.0;
      float ph = uTime * uFreq + uPhase - p.x * k;
      p.z += uAmp * s * s * sin(ph);
      float d = uAmp * (-2.0 * s * sin(ph) - k * s * s * cos(ph));
      float a = atan(d), c = cos(a), sn = sin(a);
      vec3 n = vec3(aNor.x * c - aNor.z * sn, aNor.y, aNor.x * sn + aNor.z * c);
      vec4 w = uM * vec4(p, 1.0);
      vWP = w.xyz; vLP = aPos;
      vN = normalize(mat3(uM) * n);
      vInfo = aInfo;
      gl_Position = uVP * w;
    }`;
  const FISH_FS = `
    precision highp float;
    uniform vec3 uLight; uniform vec3 uCam; uniform float uWater; uniform float uFade; uniform vec3 uBack;
    uniform float uDry; uniform float uTint; uniform vec3 uTintCol;
    varying vec3 vN; varying vec3 vWP; varying vec2 vInfo; varying vec3 vLP;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec3 n = normalize(vN);
      if (!gl_FrontFacing) n = -n;
      vec3 V = normalize(uCam - vWP);
      float part = vInfo.x, h = vInfo.y;
      vec3 belly = vec3(0.9, 0.92, 0.9);
      vec3 base = mix(belly, uBack, smoothstep(-0.15, 0.7, h));
      base = mix(base, vec3(0.95, 0.76, 0.36), 0.32 * exp(-pow((h - 0.12) * 8.0, 2.0)));
      // fine scales
      vec2 sc = vec2(vLP.x * 70.0, vLP.y * 70.0 + floor(vLP.x * 70.0) * 0.5);
      float scale = smoothstep(0.35, 0.5, length(fract(sc) - 0.5));
      float shine = 1.0;
      if (part < 0.5) base *= 1.0 - scale * 0.08;
      float rays = 0.82 + 0.18 * sin(vLP.x * 150.0 + vLP.y * 50.0);
      if (part > 0.5 && part < 1.5) { base = mix(uBack * 1.15, vec3(0.7, 0.8, 0.82), 0.5) * rays; shine = 0.35; }
      if (part > 1.5 && part < 2.5) { base = vec3(0.03); shine = 1.4; }
      if (part > 2.5) { base = vec3(0.96, 0.8, 0.42); shine = 0.6; }

      // sun-dried: golden-brown, salt speckle, creases, matte
      float wr = noise(vLP.xy * vec2(26.0, 60.0));
      vec3 dried = mix(vec3(0.83, 0.66, 0.4), vec3(0.55, 0.36, 0.17), smoothstep(-0.2, 0.9, h) * 0.8 + wr * 0.25);
      dried *= 0.88 + 0.12 * sin(vLP.x * 90.0 + wr * 4.0);
      dried = mix(dried, vec3(0.97, 0.95, 0.9), step(0.975, hash(floor(vLP.xy * 220.0))) * 0.45);
      if (part > 0.5 && part < 1.5) dried = vec3(0.66, 0.49, 0.28) * rays;
      if (part > 1.5) dried = vec3(0.22, 0.14, 0.08);
      base = mix(base, dried, uDry);
      shine *= 1.0 - uDry * 0.75;

      float diff = max(dot(n, uLight), 0.0);
      float hemi = 0.5 + 0.5 * n.y;
      vec3 col = base * (0.32 + 0.42 * hemi + 0.55 * diff);
      vec3 H = normalize(uLight + V);
      col += pow(max(dot(n, H), 0.0), 40.0) * vec3(1.0, 0.95, 0.82) * 0.9 * shine;
      col += pow(1.0 - max(dot(n, V), 0.0), 3.0) * mix(vec3(1.0, 0.78, 0.45), vec3(1.0, 0.6, 0.25), uDry) * 0.35;
      float under = step(vWP.y, uWater);
      float dep = clamp((uWater - vWP.y) / 160.0, 0.0, 1.0);
      col = mix(col, uTintCol, under * uTint * (0.25 + 0.4 * dep));
      gl_FragColor = vec4(col * uFade, uFade);
    }`;
  const DROP_VS = `
    attribute vec3 aPos; attribute vec2 aLife;
    uniform mat4 uVP; uniform float uDpr;
    varying float vA;
    void main() { gl_Position = uVP * vec4(aPos, 1.0); gl_PointSize = aLife.y * uDpr; vA = aLife.x; }`;
  const DROP_FS = `
    precision mediump float;
    varying float vA;
    void main() {
      vec2 c = gl_PointCoord - 0.5; float r = length(c);
      float m = smoothstep(0.5, 0.2, r) * vA;
      gl_FragColor = vec4(mix(vec3(0.97, 0.99, 1.0), vec3(0.55, 0.78, 0.86), smoothstep(0.1, 0.45, r)) * m, m);
    }`;

  function program(vs, fs) {
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const loc = {};
    for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { const nm = gl.getActiveUniform(prog, i).name; loc[nm] = gl.getUniformLocation(prog, nm); }
    for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES); i < n; i++) { const nm = gl.getActiveAttrib(prog, i).name; loc[nm] = gl.getAttribLocation(prog, nm); }
    return { p: prog, loc };
  }

  let bgProg, fishProg, dropProg;
  try {
    bgProg = program(BG_VS, BG_FS);
    fishProg = program(FISH_VS, FISH_FS);
    dropProg = program(DROP_VS, DROP_FS);
  } catch (e) {
    console.warn('Voyage 3D disabled:', e);
    canvas.remove();
    domOnlyLoop();
    return;
  }

  const geo = buildFish();
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const bQuad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const bPos = buf(geo.pos), bNor = buf(geo.nor), bInfo = buf(geo.info);
  const bIdx = buf(geo.idx, gl.ELEMENT_ARRAY_BUFFER);
  const MAX_DROPS = 240;
  const dropData = new Float32Array(MAX_DROPS * 5);
  const bDrop = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bDrop);
  gl.bufferData(gl.ARRAY_BUFFER, dropData.byteLength, gl.DYNAMIC_DRAW);

  // ---- camera: world units are CSS pixels, origin at the stage centre ------
  const FOV = (30 * Math.PI) / 180;
  let W = 1, H = 1, D = 1, dpr = 1, mobile = false;
  const VP = new Float32Array(16);
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const LIGHT_SEA = norm([0.45, 0.75, 0.55]);
  const LIGHT_SUN = norm([0.7, 0.6, 0.6]);

  function resize() {
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    mobile = W < 720;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    D = H / 2 / Math.tan(FOV / 2);
    const f = 1 / Math.tan(FOV / 2), near = 20, far = D + 2000, nf = 1 / (near - far);
    VP.set([f / (W / H), 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    VP[14] += VP[10] * -D; VP[15] += VP[11] * -D;
  }

  // ---- scene state ----------------------------------------------------------
  const PALETTE = [[0.1, 0.3, 0.4], [0.13, 0.36, 0.42], [0.2, 0.33, 0.38], [0.09, 0.27, 0.33], [0.28, 0.4, 0.44]];
  const school = [];
  const drops = [];
  const pointer = { x: 0, y: 0, active: false };
  let leaper = null, nextLeap = 1.4;

  function makeFish(i, n) {
    const back = Math.random() < 0.22;
    const f = {
      dir: back ? -1 : 1, band: rand(0.05, 0.95), z: back ? rand(-340, -160) : rand(-150, 160),
      len: rand(46, 80) * (back ? 0.85 : 1), speed: rand(55, 110), ph: rand(0, TAU), bobA: rand(6, 16), bobF: rand(0.5, 1.2),
      amp: rand(0.06, 0.09), freq: rand(7, 10), back: PALETTE[(Math.random() * PALETTE.length) | 0],
      ring: (i / n) * TAU + rand(-0.15, 0.15), ringR: rand(0.7, 1.15), ringY: rand(-1, 1), ringLayer: i % 3,
      x: 0, y: 0, vx: 0, vy: 0, vz: 0, zz: 0, boost: 0,
    };
    f.zz = f.z;
    return f;
  }
  function populate() {
    const want = mobile ? 14 : 24;
    if (school.length === want) return;
    school.length = 0;
    for (let i = 0; i < want; i++) {
      const f = makeFish(i, want);
      f.x = rand(-W / 2 - 100, W / 2 + 100);
      f.y = lerp(-H / 2 + 30, -H * 0.18, f.band);
      school.push(f);
    }
  }

  function splash(x, y, z, strength) {
    const n = Math.round(26 * strength);
    for (let i = 0; i < n && drops.length < MAX_DROPS; i++) {
      const a = rand(-Math.PI * 0.85, -Math.PI * 0.15), sp = rand(140, 380) * strength;
      drops.push({ x: x + rand(-10, 10), y: y + rand(-4, 6), z: z + rand(-14, 14), vx: Math.cos(a) * sp * 0.75, vy: -Math.sin(a) * sp, vz: rand(-60, 60), life: 0, max: rand(0.55, 1.05), size: rand(3, 7.5), water: y });
    }
  }

  // phase values from scroll progress
  function phases(q) {
    const dive = ss(0.08, 0.22, q);
    return {
      dive,
      wl: 0.34 + dive * 0.85,
      deep: ss(0.22, 0.55, q),
      ball: ss(0.3, 0.4, q) * (1 - ss(0.53, 0.62, q)),
      scatter: ss(0.53, 0.64, q),
      heroIn: ss(0.52, 0.64, q),
      turn: ss(0.6, 0.7, q),
      dryBg: ss(0.67, 0.77, q),
      dry: ss(0.7, 0.8, q),
      hang: ss(0.72, 0.82, q),
      friends: ss(0.77, 0.86, q),
      seal: ss(0.88, 0.97, q),
    };
  }

  function layout() {
    // where the hero fish and the drying rack sit on this screen
    const heroX = mobile ? 0 : W * 0.21;
    const heroY = mobile ? H * 0.1 : 0;
    const swimL = mobile ? W * 0.78 : Math.min(W * 0.34, H * 0.66, 540);
    const hangL = mobile ? Math.min(H * 0.3, W * 0.42) : Math.min(H * 0.42, W * 0.26);
    const ropeY = mobile ? H * 0.34 : H * 0.3;
    const gap = mobile ? W * 0.215 : Math.min(W * 0.1, 150);
    const offs = [-2, -1, 1, 2];
    const rackL = heroX + offs[0] * gap - gap * 0.55, rackR = heroX + offs[3] * gap + gap * 0.55;
    return { heroX, heroY, swimL, hangL, ropeY, gap, offs, rackL, rackR };
  }
  const ropeAt = (L, x) => {
    const half = Math.max((L.rackR - L.rackL) / 2, 1), mid = (L.rackL + L.rackR) / 2;
    return L.ropeY - 0.022 * H * (1 - ((x - mid) / half) ** 2);
  };

  // ---- simulation -----------------------------------------------------------
  function stepSchool(t, dt, ph, instant) {
    const water = (ph.wl - 0.5) * H;
    const lo = -H / 2 + 30, hi = Math.min(water - 28, H / 2 - 50);
    const ringR = (mobile ? Math.min(W * 0.36, H * 0.26) : Math.min(W * 0.2, H * 0.32)) * (1 + ph.scatter * 2.2);
    const cx = mobile ? 0 : W * 0.21, cy = mobile ? H * 0.08 : 0;
    const spin = 0.55;
    const tilt = 0.42;
    const w = ph.ball + ph.scatter * (1 - ph.hang);
    const out = [];
    for (const f of school) {
      // free swim target
      const by = lerp(lo, hi, f.band) + f.bobA * Math.sin(t * f.bobF + f.ph);
      const fvx = f.dir * f.speed * (1 + f.boost), fvy = (by - f.y) * 1.2;
      // shoal ring target (tilted ring that spins)
      const th = f.ring + t * spin * (f.ringLayer === 1 ? -1 : 1) * 0.9;
      const r = ringR * f.ringR * (f.ringLayer === 2 ? 0.62 : 1);
      const rx = Math.cos(th) * r, rz = Math.sin(th) * r, ry = f.ringY * 34 + (f.ringLayer - 1) * 40;
      const tx = cx + rx, ty = cy + ry * Math.cos(tilt) - rz * Math.sin(tilt), tz = ry * Math.sin(tilt) + rz * Math.cos(tilt);
      const k = 3.2;
      let vx = lerp(fvx, (tx - f.x) * k, w), vy = lerp(fvy, (ty - f.y) * k, w), vz = lerp((f.z - f.zz) * 1.5, (tz - f.zz) * k, w);
      // dart away from the pointer
      if (pointer.active && ph.dryBg < 0.5) {
        const dx = f.x - pointer.x, dy = f.y - pointer.y, dist = Math.hypot(dx, dy) || 1;
        if (dist < 160) {
          const push = 1 - dist / 160;
          vx += (dx / dist) * push * 420; vy += (dy / dist) * push * 420;
          f.boost = Math.max(f.boost, push * 2);
        }
      }
      f.boost *= Math.exp(-dt * 1.5);
      if (instant) {
        f.x = lerp(f.x, tx, w); f.y = lerp(by, ty, w); f.zz = lerp(f.z, tz, w);
      } else {
        f.x += vx * dt; f.y += vy * dt; f.zz += vz * dt;
      }
      if (w < 0.02) {
        const edge = W / 2 + f.len + 90;
        if (f.dir > 0 && f.x > edge) { f.x = -edge; f.band = rand(0.05, 0.95); f.y = lerp(lo, hi, f.band); }
        if (f.dir < 0 && f.x < -edge) { f.x = edge; f.band = rand(0.05, 0.95); f.y = lerp(lo, hi, f.band); }
      }
      const a = 1 - Math.exp(-dt * 6);
      f.vx = lerp(f.vx, instant ? (w > 0.5 ? -Math.sin(th) * spin * r : fvx) : vx, a);
      f.vy = lerp(f.vy, instant ? 0 : vy, a);
      f.vz = lerp(f.vz, instant ? (w > 0.5 ? Math.cos(th) * spin * r : 0) : vz, a);
      const fade = (1 - ss(0.0, 0.85, ph.scatter)) * (1 - ph.dryBg);
      if (fade <= 0.01) continue;
      out.push({
        x: f.x, y: f.y, z: f.zz, fwd: [f.vx, f.vy * 0.35, f.vz], len: f.len, ph: f.ph, amp: f.amp,
        freq: f.freq * (1 + f.boost * 0.8 + w * 0.3), back: f.back, fade, dry: 0, tintScale: 1, roll: 0,
      });
    }
    return out;
  }

  function stepLeaper(t, dt, ph, out) {
    const water = (ph.wl - 0.5) * H;
    if (!leaper && ph.dive < 0.02 && t > nextLeap && !reduceMotion) {
      const dir = Math.random() < 0.5 ? 1 : -1, g = 1150;
      const apex = mobile ? rand(110, 160) : rand(150, 230);
      const span = mobile ? [-W * 0.3, W * 0.3] : [-W * 0.02, W * 0.42];
      leaper = {
        x: rand(span[0], span[1]) - dir * 120, y: water - 120, z: rand(40, 110),
        vx: dir * rand(170, 250), vy: Math.sqrt(2 * g * (apex + 120)), vz: rand(-30, 30), g,
        len: mobile ? rand(70, 84) : rand(92, 118), back: PALETTE[(Math.random() * 2) | 0],
        t: 0, roll: rand(-0.6, 0.6), above: false, ph: rand(0, TAU),
      };
    }
    if (!leaper) return;
    const L = leaper;
    L.t += dt; L.vy -= L.g * dt;
    L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt;
    let fade = Math.min(1, L.t / 0.25);
    const nowAbove = L.y > water;
    if (nowAbove !== L.above) { splash(L.x, water, L.z, nowAbove ? 0.85 : 1.15); L.above = nowAbove; }
    if (L.y < water - 150 && L.vy < 0) {
      fade = Math.max(0, 1 - (water - 150 - L.y) / 60);
      if (fade <= 0) { leaper = null; nextLeap = t + rand(3, 6); return; }
    }
    out.push({
      x: L.x, y: L.y, z: L.z, fwd: [L.vx, L.vy, L.vz], len: L.len, ph: L.ph, amp: 0.1, freq: L.above ? 22 : 13,
      back: L.back, fade, dry: 0, tintScale: 1, roll: L.roll * Math.sin(clamp(L.t / 1.4, 0, 1) * Math.PI),
    });
  }

  function heroFish(t, ph, out) {
    if (ph.heroIn <= 0.001) return;
    const L = layout();
    const len = lerp(L.swimL, L.hangL, ph.hang);
    const startX = W / 2 + L.swimL * 0.9;
    const x = lerp(startX, L.heroX, ph.heroIn);
    const swimY = L.heroY + Math.sin(ph.heroIn * Math.PI) * 50 + Math.sin(t * 0.9) * 8 * (1 - ph.hang);
    const hangY = ropeAt(L, L.heroX) - 0.77 * len - 4;
    const y = lerp(swimY, hangY, ph.hang);
    let yaw = (ph.turn * 0.55 + Math.sin(t * 0.5) * 0.08) * (1 - ph.hang);
    if (pointer.active && ph.hang < 0.5) yaw += clamp((pointer.x - x) / W, -0.5, 0.5) * 0.4 * (1 - ph.hang);
    const hangA = ph.hang * Math.PI / 2 + Math.sin(t * 1.2) * 0.05 * ph.hang;
    out.push(orientFish({
      x, y, z: lerp(60, 0, ph.hang), len, ph: 0.3, amp: 0.075 * (1 - ph.dry), freq: 6.5,
      back: [0.1, 0.3, 0.4], fade: 1, dry: ph.dry, tintScale: 0.55,
    }, yaw, hangA));
    // the rest of the rack fills up
    if (ph.friends > 0.001) {
      const sizes = [0.74, 0.86, 0.82, 0.7];
      L.offs.forEach((o, i) => {
        const fx = L.heroX + o * L.gap, fl = L.hangL * sizes[i];
        const fy = ropeAt(L, fx) - 0.77 * fl - 4 + (1 - ph.friends) * 50;
        out.push(orientFish({
          x: fx, y: fy, z: -10 - i * 4, len: fl, ph: i, amp: 0, freq: 1, back: [0.1, 0.3, 0.4],
          fade: Math.min(1, ph.friends * 1.6), dry: 1, tintScale: 0,
        }, 0, Math.PI / 2 + Math.sin(t * 1.1 + i * 1.7) * 0.06));
      });
    }
  }

  function orientFish(f, yaw, hangA) {
    // start swimming left (-x), turn the head toward the viewer by yaw, then
    // rotate in the screen plane by hangA (PI/2 = hanging head-down)
    let fwd = [-Math.cos(yaw), 0, Math.sin(yaw)], up = [0, 1, 0];
    const c = Math.cos(hangA), s = Math.sin(hangA);
    const rz = (v) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
    f.fwd = rz(fwd); f.up = rz(up); f.roll = 0;
    return f;
  }

  function stepDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life += dt; d.vy -= 900 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.life > d.max || d.y < d.water - 30) drops.splice(i, 1);
    }
  }

  // ---- drawing --------------------------------------------------------------
  const M = new Float32Array(16);
  function model(f) {
    const fw = norm(f.fwd[0] === 0 && f.fwd[1] === 0 && f.fwd[2] === 0 ? [1, 0, 0] : f.fwd);
    let up;
    if (f.up) up = f.up;
    else {
      const d = fw[1];
      up = norm([-fw[0] * d, 1 - fw[1] * d, -fw[2] * d]);
    }
    let s = [fw[1] * up[2] - fw[2] * up[1], fw[2] * up[0] - fw[0] * up[2], fw[0] * up[1] - fw[1] * up[0]];
    if (f.roll) {
      const c = Math.cos(f.roll), sn = Math.sin(f.roll);
      const u2 = up.map((v, i) => v * c + s[i] * sn);
      s = s.map((v, i) => v * c - up[i] * sn);
      up = u2;
    }
    const L = f.len;
    M.set([fw[0] * L, fw[1] * L, fw[2] * L, 0, up[0] * L, up[1] * L, up[2] * L, 0, s[0] * L, s[1] * L, s[2] * L, 0, f.x, f.y, f.z, 1]);
    return M;
  }

  function render(t, ph) {
    const L = layout();
    // background
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    {
      const { p: prog, loc } = bgProg;
      gl.useProgram(prog);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uT, t);
      gl.uniform1f(loc.uP, p);
      gl.uniform1f(loc.uWL, ph.wl);
      gl.uniform1f(loc.uDive, ph.dive);
      gl.uniform1f(loc.uDeep, ph.deep);
      gl.uniform1f(loc.uDry, ph.dryBg);
      gl.uniform2f(loc.uSun, mobile ? 0.78 : 0.72, ph.wl + (mobile ? 0.14 : 0.2));
      gl.uniform4f(loc.uRack, (L.rackL + W / 2) / W, (L.rackR + W / 2) / W, (L.ropeY + H / 2) / H, ss(0.74, 0.82, p));
      gl.bindBuffer(gl.ARRAY_BUFFER, bQuad);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(loc.aPos);
    }

    // fish
    const fish = [];
    stepFishList(t, ph, fish);
    fish.sort((a, b) => a.z - b.z);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    {
      const { p: prog, loc } = fishProg;
      gl.useProgram(prog);
      gl.uniformMatrix4fv(loc.uVP, false, VP);
      const light = LIGHT_SEA.map((v, i) => lerp(v, LIGHT_SUN[i], ph.dryBg));
      gl.uniform3fv(loc.uLight, light);
      gl.uniform3f(loc.uCam, 0, 0, D);
      gl.uniform1f(loc.uWater, (ph.wl - 0.5) * H);
      gl.uniform1f(loc.uTime, t);
      gl.uniform3f(loc.uTintCol, lerp(0.11, 0.03, ph.deep), lerp(0.43, 0.2, ph.deep), lerp(0.55, 0.3, ph.deep));
      const attr = (b, l, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); };
      attr(bPos, loc.aPos, 3); attr(bNor, loc.aNor, 3); attr(bInfo, loc.aInfo, 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
      for (const f of fish) {
        gl.uniformMatrix4fv(loc.uM, false, model(f));
        gl.uniform1f(loc.uPhase, f.ph);
        gl.uniform1f(loc.uAmp, f.amp);
        gl.uniform1f(loc.uFreq, f.freq);
        gl.uniform1f(loc.uFade, f.fade);
        gl.uniform1f(loc.uDry, f.dry);
        gl.uniform1f(loc.uTint, f.tintScale * (1 - ph.dryBg));
        gl.uniform3fv(loc.uBack, f.back);
        gl.drawElements(gl.TRIANGLES, geo.idx.length, gl.UNSIGNED_SHORT, 0);
      }
      gl.disableVertexAttribArray(loc.aPos); gl.disableVertexAttribArray(loc.aNor); gl.disableVertexAttribArray(loc.aInfo);
    }

    // spray
    if (drops.length) {
      let k = 0;
      for (const d of drops) { dropData[k++] = d.x; dropData[k++] = d.y; dropData[k++] = d.z; dropData[k++] = (1 - d.life / d.max) * 0.95; dropData[k++] = d.size; }
      const { p: prog, loc } = dropProg;
      gl.useProgram(prog);
      gl.uniformMatrix4fv(loc.uVP, false, VP);
      gl.uniform1f(loc.uDpr, dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, bDrop);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dropData.subarray(0, k));
      gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(loc.aLife); gl.vertexAttribPointer(loc.aLife, 2, gl.FLOAT, false, 20, 12);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, drops.length);
      gl.depthMask(true);
      gl.disableVertexAttribArray(loc.aPos); gl.disableVertexAttribArray(loc.aLife);
    }
  }

  let simT = 0, simDt = 0.016, simInstant = false;
  function stepFishList(t, ph, out) {
    out.push(...stepSchool(t, simDt, ph, simInstant));
    stepLeaper(t, simDt, ph, out);
    heroFish(t, ph, out);
    stepDrops(simDt);
  }

  // ---- loop -------------------------------------------------------------------
  let running = false, raf = 0, last = 0, onScreen = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    simT += dt; simDt = dt; simInstant = false;
    readScroll();
    p += (pTarget - p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(pTarget - p) < 1e-4) p = pTarget;
    updateDom(p);
    render(simT, phases(p));
    raf = requestAnimationFrame(frame);
  }
  function setRunning() {
    const should = onScreen && !document.hidden && !reduceMotion;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }
  function still() {
    // reduced motion: follow the scroll, but nothing moves on its own
    readScroll(); p = pTarget; updateDom(p);
    simDt = 0.016; simInstant = true;
    render(2, phases(p));
  }

  resize();
  populate();
  readScroll(); p = pTarget; updateDom(p);
  if (reduceMotion) {
    still();
    addEventListener('scroll', () => requestAnimationFrame(still), { passive: true });
  }

  new ResizeObserver(() => { resize(); populate(); if (reduceMotion) still(); }).observe(stage);
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; setRunning(); }).observe(section);
  document.addEventListener('visibilitychange', setRunning);

  const toWorld = (e) => {
    const r = stage.getBoundingClientRect();
    pointer.x = e.clientX - r.left - W / 2;
    pointer.y = H / 2 - (e.clientY - r.top);
    pointer.active = true;
  };
  stage.addEventListener('pointermove', toWorld, { passive: true });
  stage.addEventListener('pointerdown', toWorld, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer.active = false; });

  canvas.classList.add('on');
  setRunning();
})();

/* ---- 3D tilt on product cards ------------------------------------------- */
(() => {
  const grid = document.getElementById('grid');
  if (!grid || matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return;
  let current = null;
  grid.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.card');
    if (current && current !== card) { current.style.transform = ''; current = null; }
    if (!card) return;
    current = card;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-4px)`;
  });
  grid.addEventListener('pointerleave', () => { if (current) current.style.transform = ''; current = null; });
})();
