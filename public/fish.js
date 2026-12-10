/* ==========================================================================
   Muthunagar Karuvadu: 3D fish in the hero sea
   A school of fish flows through the waves, one leaps out now and then, and
   they dart away from the cursor. Plain WebGL, no libraries.
   ========================================================================== */
(() => {
  'use strict';

  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('fishCanvas');
  if (!hero || !canvas) return;

  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { canvas.remove(); return; }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------------------
  // Geometry: a fish one unit long, head at +x, built from rings plus fins.
  // info.x = part (0 body, 1 fin, 2 pupil, 3 iris), info.y = height on body.
  // ------------------------------------------------------------------------
  function buildFish() {
    const pos = [], nor = [], info = [], idx = [];
    const NS = 30, NR = 20;
    const height = (u) => {
      const f = Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 1.25));
      return 0.022 * (1 - u) + 0.15 * Math.pow(Math.max(f, 0), 0.62);
    };
    const width = (u) => height(u) * 0.52;
    const X = (u) => -0.5 + u;

    // body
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
    // smooth normals for the body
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
      // body normals point outward; flip any that point inward
      const vx = pos[k] - 0, vy = pos[k + 1], vz = pos[k + 2];
      const s = (x * 0 + y * vy + z * vz) < 0 && Math.hypot(vy, vz) > 1e-4 ? -1 : 1;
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
      for (const p of pts) { pos.push(...p); nor.push(...n); info.push(part, 0); }
      idx.push(base, base + 1, base + 2);
    };

    // forked tail
    const tt = [-0.49, 0.032, 0], tb = [-0.49, -0.032, 0];
    const tipT = [-0.77, 0.22, 0], tipB = [-0.77, -0.22, 0], notch = [-0.66, 0, 0];
    tri([tt, tipT, notch], 1, [0, 0, 1]);
    tri([tt, notch, tb], 1, [0, 0, 1]);
    tri([tb, notch, tipB], 1, [0, 0, 1]);
    // dorsal fin
    tri([[0.13, height(0.63) - 0.012, 0], [-0.04, 0.3, 0], [-0.15, height(0.35) - 0.012, 0]], 1, [0, 0, 1]);
    // second small dorsal and anal fin near the tail
    tri([[-0.24, height(0.26) - 0.008, 0], [-0.33, 0.13, 0], [-0.36, height(0.14) - 0.006, 0]], 1, [0, 0, 1]);
    tri([[-0.1, -height(0.4) * 1.12 + 0.012, 0], [-0.3, -height(0.2) * 1.12 + 0.008, 0], [-0.27, -0.19, 0]], 1, [0, 0, 1]);
    // pectoral fins, angled out from each side
    for (const side of [1, -1]) {
      const zb = width(0.72) * 0.9 * side;
      tri([[0.22, -0.03, zb], [0.2, -0.07, zb], [0.04, -0.1, zb + 0.07 * side]], 1);
    }
    // eyes: gold iris and black pupil on each side
    const ue = 0.87, he = height(ue), we = width(ue), ey = 0.03;
    const ez = we * Math.sqrt(Math.max(0, 1 - (ey / he) ** 2));
    for (const side of [1, -1]) {
      for (const [r, part, lift] of [[0.03, 3, 0.004], [0.017, 2, 0.008]]) {
        const cz = (ez + lift) * side, n = [0.25, 0, side];
        const seg = 12;
        for (let s = 0; s < seg; s++) {
          const a0 = (s / seg) * TAU, a1 = ((s + 1) / seg) * TAU;
          const p0 = [X(ue), ey, cz];
          const p1 = [X(ue) + r * Math.cos(a0), ey + r * Math.sin(a0), cz];
          const p2 = [X(ue) + r * Math.cos(a1), ey + r * Math.sin(a1), cz];
          tri(side > 0 ? [p0, p1, p2] : [p0, p2, p1], part, n);
        }
      }
    }
    return {
      pos: new Float32Array(pos), nor: new Float32Array(nor), info: new Float32Array(info), idx: new Uint16Array(idx),
    };
  }

  // ------------------------------------------------------------------------
  // Shaders
  // ------------------------------------------------------------------------
  const FISH_VS = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aInfo;
    uniform mat4 uVP; uniform mat4 uM;
    uniform float uTime; uniform float uPhase; uniform float uAmp; uniform float uFreq;
    varying vec3 vN; varying vec3 vWP; varying vec2 vInfo;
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
      vWP = w.xyz;
      vN = normalize(mat3(uM) * n);
      vInfo = aInfo;
      gl_Position = uVP * w;
    }`;
  const FISH_FS = `
    precision mediump float;
    uniform vec3 uLight; uniform vec3 uCam; uniform float uWater; uniform float uFade; uniform vec3 uBack;
    varying vec3 vN; varying vec3 vWP; varying vec2 vInfo;
    void main() {
      vec3 n = normalize(vN);
      if (!gl_FrontFacing) n = -n;
      vec3 V = normalize(uCam - vWP);
      float part = vInfo.x, h = vInfo.y;
      vec3 belly = vec3(0.90, 0.92, 0.90);
      vec3 base = mix(belly, uBack, smoothstep(-0.15, 0.7, h));
      base = mix(base, vec3(0.95, 0.76, 0.36), 0.32 * exp(-pow((h - 0.12) * 8.0, 2.0)));
      float shine = 1.0;
      if (part > 0.5 && part < 1.5) { base = mix(uBack, vec3(0.62, 0.74, 0.76), 0.45); shine = 0.35; }
      if (part > 1.5 && part < 2.5) { base = vec3(0.03); shine = 1.4; }
      if (part > 2.5) { base = vec3(0.96, 0.80, 0.42); shine = 0.6; }
      float diff = max(dot(n, uLight), 0.0);
      float hemi = 0.5 + 0.5 * n.y;
      vec3 col = base * (0.32 + 0.42 * hemi + 0.55 * diff);
      vec3 H = normalize(uLight + V);
      col += pow(max(dot(n, H), 0.0), 40.0) * vec3(1.0, 0.95, 0.82) * 0.9 * shine;
      col += pow(1.0 - max(dot(n, V), 0.0), 3.0) * vec3(1.0, 0.78, 0.45) * 0.35;
      float under = step(vWP.y, uWater);
      float dep = clamp((uWater - vWP.y) / 150.0, 0.0, 1.0);
      col = mix(col, vec3(0.11, 0.43, 0.55), under * (0.22 + 0.42 * dep));
      float a = uFade;
      gl_FragColor = vec4(col * a, a);
    }`;
  const DROP_VS = `
    attribute vec3 aPos; attribute vec2 aLife;
    uniform mat4 uVP; uniform float uDpr;
    varying float vA;
    void main() {
      gl_Position = uVP * vec4(aPos, 1.0);
      gl_PointSize = aLife.y * uDpr;
      vA = aLife.x;
    }`;
  const DROP_FS = `
    precision mediump float;
    varying float vA;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r = length(c);
      float m = smoothstep(0.5, 0.2, r) * vA;
      vec3 col = mix(vec3(0.97, 0.99, 1.0), vec3(0.55, 0.78, 0.86), smoothstep(0.1, 0.45, r));
      gl_FragColor = vec4(col * m, m);
    }`;

  function program(vs, fs) {
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = {};
    const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; loc[n] = gl.getUniformLocation(p, n); }
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; loc[n] = gl.getAttribLocation(p, n); }
    return { p, loc };
  }

  let fishProg, dropProg;
  try {
    fishProg = program(FISH_VS, FISH_FS);
    dropProg = program(DROP_VS, DROP_FS);
  } catch (e) {
    console.warn('Fish animation disabled:', e);
    canvas.remove();
    return;
  }

  const geo = buildFish();
  const buf = (data, target = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b;
  };
  const bPos = buf(geo.pos), bNor = buf(geo.nor), bInfo = buf(geo.info);
  const bIdx = buf(geo.idx, gl.ELEMENT_ARRAY_BUFFER);
  const MAX_DROPS = 240;
  const dropData = new Float32Array(MAX_DROPS * 5);
  const bDrop = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bDrop);
  gl.bufferData(gl.ARRAY_BUFFER, dropData.byteLength, gl.DYNAMIC_DRAW);

  // ------------------------------------------------------------------------
  // Camera: world units are CSS pixels, origin at the hero's centre.
  // ------------------------------------------------------------------------
  const FOV = (30 * Math.PI) / 180;
  let W = 1, H = 1, D = 1, dpr = 1, water = 0, floor = 0;
  const VP = new Float32Array(16);
  const LIGHT = (() => { const v = [0.45, 0.75, 0.55], l = Math.hypot(...v); return v.map((x) => x / l); })();

  function resize() {
    const r = hero.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    D = H / 2 / Math.tan(FOV / 2);
    const f = 1 / Math.tan(FOV / 2), near = 20, far = D + 1500, nf = 1 / (near - far), asp = W / H;
    // projection * translate(0, 0, -D)
    VP.set([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    VP[14] += VP[10] * -D; VP[15] += VP[11] * -D;
    // waterline sits just under the wave crests of the CSS sea (200px tall)
    water = -H / 2 + 168;
    floor = -H / 2 + 18;
  }

  // ------------------------------------------------------------------------
  // Fish
  // ------------------------------------------------------------------------
  const PALETTE = [[0.1, 0.3, 0.4], [0.13, 0.36, 0.42], [0.2, 0.33, 0.38], [0.09, 0.27, 0.33], [0.28, 0.4, 0.44]];
  const school = [];
  let leaper = null, nextLeap = reduceMotion ? Infinity : 1.6;
  const drops = [];
  const pointer = { x: 0, y: 0, active: false };

  function spawn(f, initial) {
    const back = Math.random() < 0.25;
    f.dir = back ? -1 : 1;
    f.z = back ? rand(-320, -150) : rand(-140, 140);
    f.len = rand(48, 82) * (W < 640 ? 0.85 : 1) * (back ? 0.85 : 1);
    f.speed = rand(48, 105) * (f.len / 64);
    f.baseY = rand(floor + 22, water - 34);
    f.bobA = rand(6, 16); f.bobF = rand(0.5, 1.2); f.ph = rand(0, TAU);
    f.amp = rand(0.06, 0.09); f.freq = rand(7, 10);
    f.back = PALETTE[(Math.random() * PALETTE.length) | 0];
    f.offY = 0; f.offZ = 0; f.boost = 0;
    const edge = W / 2 + f.len + 80;
    f.x = initial ? rand(-edge, edge) : -edge * f.dir - rand(0, 160) * f.dir;
  }

  function populate() {
    const want = W < 640 ? 7 : W < 1100 ? 10 : 13;
    while (school.length < want) { const f = {}; spawn(f, true); school.push(f); }
    school.length = want;
    for (const f of school) f.baseY = clamp(f.baseY, floor + 22, water - 34);
  }

  function startLeap() {
    const small = W < 640;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const span = small ? [-W * 0.3, W * 0.3] : [-W * 0.05, W * 0.42];
    const g = 1150;
    const apex = small ? rand(110, 160) : rand(150, 230);
    const y0 = water - 120;
    leaper = {
      x: rand(span[0], span[1]) - dir * 120, y: y0, z: rand(40, 110),
      vx: dir * rand(170, 250), vy: Math.sqrt(2 * g * (apex + 120)), vz: rand(-30, 30), g,
      len: small ? rand(70, 84) : rand(92, 118), back: PALETTE[(Math.random() * 2) | 0],
      t: 0, roll: rand(-0.6, 0.6), above: false, fade: 0, amp: 0.1, freq: 13, ph: rand(0, TAU),
    };
  }

  function splash(x, z, strength) {
    const n = Math.round(26 * strength);
    for (let i = 0; i < n && drops.length < MAX_DROPS; i++) {
      const a = rand(-Math.PI * 0.85, -Math.PI * 0.15);
      const sp = rand(140, 380) * strength;
      drops.push({
        x: x + rand(-10, 10), y: water + rand(-4, 6), z: z + rand(-14, 14),
        vx: Math.cos(a) * sp * 0.75, vy: -Math.sin(a) * sp, vz: rand(-60, 60),
        life: 0, max: rand(0.55, 1.05), size: rand(3, 7.5),
      });
    }
  }

  // ------------------------------------------------------------------------
  // Drawing
  // ------------------------------------------------------------------------
  const M = new Float32Array(16);
  const Y = [0, 1, 0];
  function model(x, y, z, vx, vy, vz, len, roll) {
    let l = Math.hypot(vx, vy, vz) || 1;
    const f = [vx / l, vy / l, vz / l];
    const d = f[1];
    let u = [Y[0] - f[0] * d, Y[1] - f[1] * d, Y[2] - f[2] * d];
    l = Math.hypot(...u) || 1; u = u.map((v) => v / l);
    let s = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    if (roll) {
      const c = Math.cos(roll), sn = Math.sin(roll);
      const u2 = u.map((v, i) => v * c + s[i] * sn);
      s = s.map((v, i) => v * c - u[i] * sn);
      u = u2;
    }
    M.set([f[0] * len, f[1] * len, f[2] * len, 0, u[0] * len, u[1] * len, u[2] * len, 0, s[0] * len, s[1] * len, s[2] * len, 0, x, y, z, 1]);
    return M;
  }

  function drawFish(t, fish) {
    const { p, loc } = fishProg;
    gl.useProgram(p);
    gl.uniformMatrix4fv(loc.uVP, false, VP);
    gl.uniform3fv(loc.uLight, LIGHT);
    gl.uniform3f(loc.uCam, 0, 0, D);
    gl.uniform1f(loc.uWater, water);
    gl.uniform1f(loc.uTime, t);
    const attr = (b, l, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); };
    attr(bPos, loc.aPos, 3); attr(bNor, loc.aNor, 3); attr(bInfo, loc.aInfo, 2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
    for (const f of fish) {
      gl.uniformMatrix4fv(loc.uM, false, model(f.x, f.y, f.z, f.vx, f.vy, f.vz, f.len, f.rollNow || 0));
      gl.uniform1f(loc.uPhase, f.ph);
      gl.uniform1f(loc.uAmp, f.amp);
      gl.uniform1f(loc.uFreq, f.freqNow || f.freq);
      gl.uniform1f(loc.uFade, f.fade == null ? 1 : f.fade);
      gl.uniform3fv(loc.uBack, f.back);
      gl.drawElements(gl.TRIANGLES, geo.idx.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  function drawDrops() {
    if (!drops.length) return;
    let k = 0;
    for (const d of drops) {
      const a = 1 - d.life / d.max;
      dropData[k++] = d.x; dropData[k++] = d.y; dropData[k++] = d.z; dropData[k++] = a * 0.95; dropData[k++] = d.size;
    }
    const { p, loc } = dropProg;
    gl.useProgram(p);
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

  // ------------------------------------------------------------------------
  // Simulation
  // ------------------------------------------------------------------------
  function step(t, dt) {
    const visible = [];
    for (const f of school) {
      let push = 0;
      const y0 = f.baseY + f.bobA * Math.sin(t * f.bobF + f.ph) + f.offY;
      if (pointer.active) {
        const dx = f.x - pointer.x, dy = y0 - pointer.y, dist = Math.hypot(dx, dy) || 1;
        const R = 150;
        if (dist < R) {
          push = 1 - dist / R;
          f.offY += (dy / dist) * push * 520 * dt;
          f.offZ += push * 260 * dt * (f.z > 0 ? 1 : -1);
          f.boost = Math.max(f.boost, push * 2.4);
        }
      }
      f.offY *= Math.exp(-dt * 0.9); f.offZ *= Math.exp(-dt * 0.7); f.boost *= Math.exp(-dt * 1.4);
      const sp = f.speed * (1 + f.boost);
      f.x += f.dir * sp * dt;
      const edge = W / 2 + f.len + 90;
      if ((f.dir > 0 && f.x > edge) || (f.dir < 0 && f.x < -edge)) spawn(f, false);
      const y = clamp(f.baseY + f.bobA * Math.sin(t * f.bobF + f.ph) + f.offY, floor + 10, water - 22);
      const vy = f.bobA * f.bobF * Math.cos(t * f.bobF + f.ph) + (y - (f.y ?? y)) / Math.max(dt, 1e-3) * 0.3;
      f.y = y;
      const z = f.z + f.offZ;
      f.vx = f.dir * sp; f.vy = vy; f.vz = (z - (f.zNow ?? z)) / Math.max(dt, 1e-3) * 0.5;
      f.zNow = z;
      f.freqNow = f.freq * (1 + f.boost * 0.8);
      f.rollNow = clamp(-vy / sp, -0.5, 0.5) * 0.4 * f.dir;
      visible.push({ x: f.x, y: f.y, z, vx: f.vx, vy: f.vy, vz: f.vz, len: f.len, ph: f.ph, amp: f.amp, freqNow: f.freqNow, freq: f.freq, back: f.back, rollNow: f.rollNow });
    }

    if (leaper) {
      const L = leaper;
      L.t += dt;
      L.vy -= L.g * dt;
      L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt;
      L.fade = Math.min(1, L.t / 0.25);
      const nowAbove = L.y > water;
      if (nowAbove !== L.above) { splash(L.x, L.z, nowAbove ? 0.85 : 1.15); L.above = nowAbove; }
      L.rollNow = L.roll * Math.sin(clamp(L.t / 1.4, 0, 1) * Math.PI);
      L.freqNow = L.above ? 22 : 13;
      if (L.y < water - 150 && L.vy < 0) {
        L.fade = Math.max(0, 1 - (water - 150 - L.y) / 60);
        if (L.fade <= 0) { leaper = null; nextLeap = t + rand(3.2, 6.5); }
      }
      if (leaper) visible.push(L);
    } else if (t > nextLeap) {
      startLeap();
    }

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life += dt;
      d.vy -= 900 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.life > d.max || d.y < water - 30) drops.splice(i, 1);
    }
    return visible;
  }

  function render(t, dt) {
    const fish = step(t, dt);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // far fish first so faded ones blend over what is behind them
    fish.sort((a, b) => a.z - b.z);
    drawFish(t, fish);
    drawDrops();
  }

  // ------------------------------------------------------------------------
  // Loop, visibility and input
  // ------------------------------------------------------------------------
  let running = false, raf = 0, last = 0, clock = 0, onScreen = true;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    render(clock, dt);
    raf = requestAnimationFrame(frame);
  }
  function setRunning() {
    const should = onScreen && !document.hidden && !reduceMotion;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }
  function still() {
    // reduced motion: one calm frame of the school, no leaping
    for (let i = 0; i < 3; i++) step(2 + i * 0.016, 0.016);
    render(2.05, 0.016);
  }

  resize();
  populate();
  if (reduceMotion) still();

  new ResizeObserver(() => { resize(); populate(); if (reduceMotion) still(); }).observe(hero);
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; setRunning(); }).observe(hero);
  document.addEventListener('visibilitychange', setRunning);

  const toWorld = (e) => {
    const r = hero.getBoundingClientRect();
    pointer.x = e.clientX - r.left - W / 2;
    pointer.y = H / 2 - (e.clientY - r.top);
    pointer.active = true;
  };
  hero.addEventListener('pointermove', toWorld, { passive: true });
  hero.addEventListener('pointerdown', toWorld, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.active = false; });

  canvas.classList.add('on');
  setRunning();
})();
