// ============================================================================
// view3d.js — WebGL view of the brain.
// Cortex: fsaverage5 pial surface (10,242 vertices per hemisphere), coloured per
// vertex from the activity of the Desikan-Killiany region it belongs to.
// Subcortex: FreeSurfer aseg surfaces. Brainstem nuclei and cerebellum have no
// surface in the atlas data and are drawn as simple ellipsoids.
// No library: one shader, a few buffers, ray picking on tap.
// ============================================================================
(function (NS) {
  'use strict';
  const b64 = (s, T) => { const bin = atob(s), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer, 0, Math.floor(n / T.BYTES_PER_ELEMENT)); };

  // ---- small mesh helpers ----------------------------------------------------------------------
  function adjacency(nv, f) {
    const nb = Array.from({ length: nv }, () => []);
    const add = (a, b) => { const l = nb[a]; if (l.indexOf(b) < 0) l.push(b); };
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; add(a, b); add(a, c); add(b, a); add(b, c); add(c, a); add(c, b); }
    return nb;
  }
  function normals(p, f) {
    const n = new Float32Array(p.length);
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  }
  // "inflated" surface: Laplacian smoothing of the pial surface, rescaled to the original size
  function inflate(p0, nb, iters, lam) {
    let p = Float32Array.from(p0), q = new Float32Array(p.length); const nv = nb.length;
    for (let it = 0; it < iters; it++) {
      for (let v = 0; v < nv; v++) { const l = nb[v]; let x = 0, y = 0, z = 0; for (let k = 0; k < l.length; k++) { const j = l[k] * 3; x += p[j]; y += p[j + 1]; z += p[j + 2]; } const m = 1 / (l.length || 1), i = v * 3; q[i] = p[i] + lam * (x * m - p[i]); q[i + 1] = p[i + 1] + lam * (y * m - p[i + 1]); q[i + 2] = p[i + 2] + lam * (z * m - p[i + 2]); }
      const t = p; p = q; q = t;
    }
    const stat = a => { let cx = 0, cy = 0, cz = 0; for (let i = 0; i < a.length; i += 3) { cx += a[i]; cy += a[i + 1]; cz += a[i + 2]; } cx /= nv; cy /= nv; cz /= nv; let r = 0; for (let i = 0; i < a.length; i += 3) r += (a[i] - cx) ** 2 + (a[i + 1] - cy) ** 2 + (a[i + 2] - cz) ** 2; return [cx, cy, cz, Math.sqrt(r / nv)]; };
    const s0 = stat(p0), s1 = stat(p), k = s0[3] / s1[3];
    for (let i = 0; i < p.length; i += 3) { p[i] = s0[0] + (p[i] - s1[0]) * k; p[i + 1] = s0[1] + (p[i + 1] - s1[1]) * k; p[i + 2] = s0[2] + (p[i + 2] - s1[2]) * k; }
    return p;
  }
  function icosphere(sub) {
    const t = (1 + Math.sqrt(5)) / 2; let v = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
    let f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    const norm = () => { for (let i = 0; i < v.length; i += 3) { const l = Math.hypot(v[i], v[i + 1], v[i + 2]); v[i] /= l; v[i + 1] /= l; v[i + 2] /= l; } }; norm();
    for (let s = 0; s < sub; s++) { const mid = new Map(), nf = []; const m = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (mid.has(k)) return mid.get(k); const i = v.length / 3; v.push((v[a * 3] + v[b * 3]) / 2, (v[a * 3 + 1] + v[b * 3 + 1]) / 2, (v[a * 3 + 2] + v[b * 3 + 2]) / 2); mid.set(k, i); return i; };
      for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2], ab = m(a, b), bc = m(b, c), ca = m(c, a); nf.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); } f = nf; norm(); }
    return { p: new Float32Array(v), f: new Uint16Array(f) };
  }

  // ---- matrices (column-major) -----------------------------------------------------------------
  function perspective(fovy, aspect, near, far) { const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]); }
  function lookAt(e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return { m: new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]), right: [xx, xy, xz], up: [yx, yy, yz], fwd: [-zx, -zy, -zz] };
  }
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }

  const VS = `
attribute vec3 aPos; attribute vec3 aPos2; attribute vec3 aNor; attribute vec3 aNor2; attribute vec2 aDyn; attribute float aShade;
uniform mat4 uMVP; uniform mat3 uN; uniform float uInf; uniform vec3 uOff; uniform vec3 uScl;
varying vec3 vN; varying vec2 vDyn; varying float vShade;
void main() {
  vec3 p = mix(aPos, aPos2, uInf) * uScl + uOff;
  vN = uN * (mix(aNor, aNor2, uInf) / uScl);
  vDyn = aDyn; vShade = aShade;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
  // Colour: neutral grey tissue; activity above baseline in warm colours, below baseline in cool colours
  // (a diverging scale around a grey midpoint, as in fMRI activation maps). Lesioned tissue is drawn dark.
  const FS = `
precision mediump float;
varying vec3 vN; varying vec2 vDyn; varying float vShade;
uniform float uAlpha; uniform float uSub; uniform float uPulse;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float dif = 0.5 + 0.5 * dot(n, normalize(vec3(-0.35, 0.55, 0.76))); dif *= dif;
  float rim = pow(1.0 - max(n.z, 0.0), 2.6);
  float a = vDyn.x;
  vec3 base = mix(vec3(0.27, 0.30, 0.36), vec3(0.76, 0.78, 0.83), smoothstep(0.25, 0.75, vShade));
  base = mix(base, vec3(0.66, 0.60, 0.80), uSub * 0.75);
  vec3 col = base * (0.22 + 0.88 * dif);
  float h = clamp(a, 0.0, 1.0), c = clamp(-a, 0.0, 1.0);
  vec3 hot = mix(vec3(0.93, 0.27, 0.07), vec3(1.0, 0.90, 0.42), smoothstep(0.40, 1.0, h));
  vec3 cool = mix(vec3(0.09, 0.33, 0.86), vec3(0.46, 0.85, 1.0), smoothstep(0.40, 1.0, c));
  col = mix(col, hot * (0.72 + 0.38 * dif), smoothstep(0.10, 0.62, h));
  col = mix(col, cool * (0.68 + 0.38 * dif), smoothstep(0.10, 0.62, c));
  float les = step(a, -5.0);
  col = mix(col, vec3(0.045, 0.05, 0.06) * (0.5 + 0.7 * dif), les);
  col += rim * vec3(0.09, 0.11, 0.15);
  // selection: an outline where the per-vertex flag crosses 0.5 (deep structures, which have no border, get a tint)
  float y = vDyn.y, edge = smoothstep(0.12, 0.45, y) * (1.0 - smoothstep(0.55, 0.92, y));
  col = mix(col, vec3(0.90, 0.82, 1.0), max(edge * (0.82 + 0.18 * uPulse), y * mix(0.07, 0.34 + 0.14 * uPulse, uSub)));
  float alpha = mix(uAlpha, 1.0, max(max(smoothstep(0.08, 0.6, max(h, c)) * 0.75, max(edge, y * 0.3)), les * 0.5));
  gl_FragColor = vec4(col, uAlpha >= 0.999 ? 1.0 : alpha);
}`;

  class BrainView {
    constructor(canvas, data) {
      this.canvas = canvas; this.ok = false;
      const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' }) || canvas.getContext('experimental-webgl');
      if (!gl) return;
      const sc = 1 / data.scale;
      this.az = 2.62; this.el = 0.2; this.zoom = 1; this.center = [0, -18, 6];
      this.lift = 0; this.glass = false; this.inf = 0; this.infTarget = 0; this.hemi = 'B'; this.selected = -1; this.onPick = null; this.onInteract = null;
      this.A = new Float32Array(89);
      // program
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = this.prog = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.loc = {}; for (const a of ['aPos', 'aPos2', 'aNor', 'aNor2', 'aDyn', 'aShade']) this.loc[a] = gl.getAttribLocation(pr, a);
      for (const u of ['uMVP', 'uN', 'uInf', 'uOff', 'uScl', 'uAlpha', 'uSub', 'uPulse']) this.loc[u] = gl.getUniformLocation(pr, u);
      const buf = (arr, target, usage) => { const b = gl.createBuffer(); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, arr, usage || gl.STATIC_DRAW); return b; };
      // cortex
      this.hemis = ['L', 'R'].map(h => {
        const m = data.mesh[h], vi = b64(m.v, Int16Array), f = b64(m.f, Uint16Array), lab = b64(m.lab, Uint8Array), dep = b64(m.depth, Uint8Array), nv = m.nv;
        const p = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) p[i] = vi[i] * sc;
        const nb = adjacency(nv, f), n = normals(p, f), p2 = inflate(p, nb, 70, 0.85);
        // keep the inflated hemispheres from overlapping at the midline
        let edge = h === 'L' ? -1e9 : 1e9; for (let i = 0; i < p2.length; i += 3) edge = h === 'L' ? Math.max(edge, p2[i]) : Math.min(edge, p2[i]);
        const shift = h === 'L' ? Math.min(0, -2 - edge) : Math.max(0, 2 - edge); for (let i = 0; i < p2.length; i += 3) p2[i] += shift;
        const n2 = normals(p2, f), shade = new Float32Array(nv);
        // each vertex blends the activity of up to three regions found in its 2-ring, so borders are soft
        const wl = new Uint8Array(nv * 3), ww = new Float32Array(nv * 3), cnt = new Map();
        for (let v = 0; v < nv; v++) {
          cnt.clear(); const bump = (j, w) => { const l = lab[j]; if (l !== 255) cnt.set(l, (cnt.get(l) || 0) + w); };
          bump(v, 3); for (const j of nb[v]) { bump(j, 1.5); for (const k of nb[j]) bump(k, 0.5); }
          const top = Array.from(cnt.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3); let s = 0; for (const t of top) s += t[1];
          for (let k = 0; k < 3; k++) { wl[v * 3 + k] = top[k] ? top[k][0] : 0; ww[v * 3 + k] = top[k] && lab[v] !== 255 ? top[k][1] / s : 0; }
          shade[v] = lab[v] === 255 ? 0.3 : dep[v] / 255;
        }
        return { h, nv, nf: f.length, p, p2, f, lab, wl, ww, dyn: new Float32Array(nv * 2),
          bp: buf(p), bp2: buf(p2), bn: buf(n), bn2: buf(n2), bs: buf(shade), bd: buf(new Float32Array(nv * 2), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), bf: buf(f, gl.ELEMENT_ARRAY_BUFFER) };
      });
      // subcortical surfaces
      this.subs = data.sub.map(s => { const vi = b64(s.v, Int16Array), f = b64(s.f, Uint16Array), p = new Float32Array(s.nv * 3); for (let i = 0; i < p.length; i++) p[i] = vi[i] * sc; return { r: s.r, p, f, nf: f.length, bp: buf(p), bn: buf(normals(p, f)), bf: buf(f, gl.ELEMENT_ARRAY_BUFFER) }; });
      const ico = icosphere(2); this.ico = { p: ico.p, f: ico.f, nf: ico.f.length, bp: buf(ico.p), bn: buf(ico.p), bf: buf(ico.f, gl.ELEMENT_ARRAY_BUFFER) };
      this.extras = NS.extraShapes; this.stem = { c: [0, -29, -31], s: [10, 10, 24] };
      this._bindInput(); this.ok = true; this.setSelected(-1);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
    }
    // ---- camera -------------------------------------------------------------------------------
    _cam() {
      const w = this.canvas.width, h = this.canvas.height, aspect = w / Math.max(1, h), fov = 0.5;
      const fit = 108 / Math.tan(fov / 2) / Math.min(1, aspect * 0.8), d = fit / this.zoom, ce = Math.cos(this.el), c = this.center;
      const eye = [c[0] + d * ce * Math.cos(this.az), c[1] + d * ce * Math.sin(this.az), c[2] + d * Math.sin(this.el)];
      const V = lookAt(eye, c, [0, 0, 1]), P = perspective(fov, aspect, 20, 2000); P[9] = -this.lift;   // lift the picture clear of the EEG strip
      return { eye, V, P, MVP: mul(P, V.m), fov, aspect };
    }
    _bindInput() {
      const cv = this.canvas, pts = new Map(); let moved = 0, t0 = 0, pinch = 0;
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) { moved = 0; t0 = performance.now(); } if (pts.size === 2) { const a = Array.from(pts.values()); pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99; } });
      cv.addEventListener('pointermove', e => {
        const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
        if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); this.az -= dx * 0.009; this.el = Math.max(-1.45, Math.min(1.45, this.el + dy * 0.009)); }
        else if (pts.size === 2) { const a = Array.from(pts.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 0) this.zoom = Math.max(0.6, Math.min(4, this.zoom * d / pinch)); pinch = d; }
        if (this.onInteract) this.onInteract();
      });
      const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (e.type === 'pointerup' && pts.size === 0 && moved < 14 && performance.now() - t0 < 600) { const r = this.pick(e.clientX, e.clientY); if (this.onPick) this.onPick(r); } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.6, Math.min(4, this.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
      // keyboard: arrows rotate, +/- zoom
      cv.addEventListener('keydown', e => { const k = e.key; if (k === 'ArrowLeft') this.az += 0.12; else if (k === 'ArrowRight') this.az -= 0.12; else if (k === 'ArrowUp') this.el = Math.min(1.45, this.el + 0.1); else if (k === 'ArrowDown') this.el = Math.max(-1.45, this.el - 0.1); else if (k === '+' || k === '=') this.zoom = Math.min(4, this.zoom * 1.15); else if (k === '-') this.zoom = Math.max(0.6, this.zoom / 1.15); else return; e.preventDefault(); });
    }
    // ---- state --------------------------------------------------------------------------------
    setActivity(A) {
      this.A = A; const gl = this.gl; if (!this.ok) return;
      for (const m of this.hemis) {
        const d = m.dyn, wl = m.wl, ww = m.ww, nv = m.nv;
        for (let v = 0, j = 0; v < nv; v++, j += 3) {
          const a0 = A[wl[j]]; let a;
          if (a0 < -5) a = ww[j] > 0 ? -9 : 0;
          else { const a1 = A[wl[j + 1]], a2 = A[wl[j + 2]]; a = ww[j] * a0 + ww[j + 1] * (a1 < -5 ? 0 : a1) + ww[j + 2] * (a2 < -5 ? 0 : a2); }
          d[v * 2] = a;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, m.bd); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
      }
    }
    setSelected(r) { this.selected = r; for (const m of this.hemis) { const d = m.dyn, lab = m.lab; for (let v = 0; v < m.nv; v++) d[v * 2 + 1] = lab[v] === r ? 1 : 0; } }
    showsSide(r) { if (this.hemi === 'B') return true; if (r < 68) return (r < 34) === (this.hemi === 'L'); if (r < 82) return (r < 75) === (this.hemi === 'L'); if (r === 87) return this.hemi === 'L'; if (r === 88) return this.hemi === 'R'; return true; }
    // ---- drawing ------------------------------------------------------------------------------
    resize() {
      const cv = this.canvas, dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(2, Math.round(cv.clientWidth * dpr)), h = Math.max(2, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
    render(t) {
      if (!this.ok) return; const gl = this.gl, L = this.loc; this.resize();
      this.inf += (this.infTarget - this.inf) * 0.14; if (Math.abs(this.infTarget - this.inf) < 0.002) this.inf = this.infTarget;
      const cam = this._cam(), V = cam.V.m;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0.031, 0.075, 0.11, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.prog); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(L.uMVP, false, cam.MVP); gl.uniformMatrix3fv(L.uN, false, new Float32Array([V[0], V[1], V[2], V[4], V[5], V[6], V[8], V[9], V[10]]));
      gl.uniform1f(L.uPulse, 0.5 + 0.5 * Math.sin(t * 4)); gl.uniform1f(L.uInf, 0); gl.uniform3f(L.uOff, 0, 0, 0); gl.uniform3f(L.uScl, 1, 1, 1);
      const attr = (loc, b, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
      const solid = (m, act, sel, shade) => { attr(L.aPos, m.bp, 3); attr(L.aPos2, m.bp, 3); attr(L.aNor, m.bn, 3); attr(L.aNor2, m.bn, 3); gl.disableVertexAttribArray(L.aDyn); gl.vertexAttrib2f(L.aDyn, act, sel); gl.disableVertexAttribArray(L.aShade); gl.vertexAttrib1f(L.aShade, shade); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bf); gl.drawElements(gl.TRIANGLES, m.nf, gl.UNSIGNED_SHORT, 0); };
      // 1. deep structures (opaque)
      gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(L.uAlpha, 1); gl.uniform1f(L.uSub, 1);
      for (const s of this.subs) if (this.showsSide(s.r)) solid(s, this.A[s.r], s.r === this.selected ? 1 : 0, 0.62);
      for (const x of this.extras) { if (!this.showsSide(x.r)) continue; gl.uniform3f(L.uScl, x.s[0], x.s[1], x.s[2]); for (const c of x.c) { gl.uniform3f(L.uOff, c[0], c[1], c[2]); solid(this.ico, this.A[x.r], x.r === this.selected ? 1 : 0, 0.62); } }
      gl.uniform3f(L.uOff, 0, 0, 0); gl.uniform3f(L.uScl, 1, 1, 1); gl.uniform1f(L.uSub, 0); gl.uniform1f(L.uInf, this.inf);
      // 2. cortex: opaque, or "glass" (depth pre-pass, then one blended layer)
      const cortex = () => { for (const m of this.hemis) { if (this.hemi !== 'B' && this.hemi !== m.h) continue; attr(L.aPos, m.bp, 3); attr(L.aPos2, m.bp2, 3); attr(L.aNor, m.bn, 3); attr(L.aNor2, m.bn2, 3); attr(L.aDyn, m.bd, 2); attr(L.aShade, m.bs, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bf); gl.drawElements(gl.TRIANGLES, m.nf, gl.UNSIGNED_SHORT, 0); } };
      if (!this.glass) cortex();
      else { gl.colorMask(false, false, false, false); cortex(); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(L.uAlpha, 0.24); cortex(); }
      // 3. brainstem outline (context only, translucent)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(L.uInf, 0); gl.uniform1f(L.uAlpha, 0.2); gl.uniform1f(L.uSub, 1);
      gl.uniform3f(L.uScl, this.stem.s[0], this.stem.s[1], this.stem.s[2]); gl.uniform3f(L.uOff, this.stem.c[0], this.stem.c[1], this.stem.c[2]); solid(this.ico, 0, 0, 0.5);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // ---- picking: ray against what is drawn -----------------------------------------------------
    pick(cx, cy) {
      if (!this.ok) return -1; this.resize();
      const rect = this.canvas.getBoundingClientRect(), cam = this._cam(), nx = (cx - rect.left) / rect.width * 2 - 1, ny = 1 - (cy - rect.top) / rect.height * 2 - this.lift, th = Math.tan(cam.fov / 2);
      const R = cam.V.right, U = cam.V.up, F = cam.V.fwd, o = cam.eye;
      let dx = F[0] + nx * th * cam.aspect * R[0] + ny * th * U[0], dy = F[1] + nx * th * cam.aspect * R[1] + ny * th * U[1], dz = F[2] + nx * th * cam.aspect * R[2] + ny * th * U[2];
      const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      const tri = (ax, ay, az, bx, by, bz, cx2, cy2, cz2) => {
        const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx2 - ax, e2y = cy2 - ay, e2z = cz2 - az, px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-9 && det < 1e-9) return -1; const inv = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) return -1;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) return -1; return (e2x * qx + e2y * qy + e2z * qz) * inv;
      };
      let bestDeep = 1e9, deep = -1;
      for (const s of this.subs) { if (!this.showsSide(s.r)) continue; const p = s.p, f = s.f; for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, t = tri(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]); if (t > 0 && t < bestDeep) { bestDeep = t; deep = s.r; } } }
      for (const x of this.extras) { if (!this.showsSide(x.r)) continue; for (const c of x.c) { // ray / ellipsoid
        const ox = (o[0] - c[0]) / x.s[0], oy = (o[1] - c[1]) / x.s[1], oz = (o[2] - c[2]) / x.s[2], ex = dx / x.s[0], ey = dy / x.s[1], ez = dz / x.s[2], A = ex * ex + ey * ey + ez * ez, B = 2 * (ox * ex + oy * ey + oz * ez), C = ox * ox + oy * oy + oz * oz - 1, D = B * B - 4 * A * C;
        if (D >= 0) { const t = (-B - Math.sqrt(D)) / (2 * A); if (t > 0 && t < bestDeep) { bestDeep = t; deep = x.r; } } } }
      let bestC = 1e9, ctx = -1; const inf = this.inf;
      for (const m of this.hemis) { if (this.hemi !== 'B' && this.hemi !== m.h) continue; const p = m.p, q = m.p2, f = m.f; const X = i => p[i] + (q[i] - p[i]) * inf;
        for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, t = tri(X(a), X(a + 1), X(a + 2), X(b), X(b + 1), X(b + 2), X(c), X(c + 1), X(c + 2));
          if (t > 0 && t < bestC) { const la = m.lab[f[i]], lb = m.lab[f[i + 1]], lc = m.lab[f[i + 2]]; bestC = t; ctx = la === lb || la === lc ? la : lb === lc ? lb : la; } } }
      if (ctx === 255) ctx = -2;                                   // medial wall: not a cortical region
      if (this.glass) return deep >= 0 ? deep : (ctx >= 0 ? ctx : -1);
      if (deep >= 0 && bestDeep < bestC) return deep;               // cerebellum / anything not hidden by cortex
      return ctx >= 0 ? ctx : -1;
    }
  }
  NS.BrainView = BrainView;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
