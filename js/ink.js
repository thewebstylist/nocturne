/* ============================================================
   NOCTÚRNE — the ink
   One full-screen fragment shader: scent diffusing through dark
   air. Double domain-warped fbm gives the liquid folds; a ridged
   read of the same field decides where the gold light "catches";
   a warm centred glow stands in for the flacon and can be
   intensified from main.js (ink.setGlow) during the pinned
   note sequence. No particles — only fluid.
   ============================================================ */

import * as THREE from '../vendor/three.module.min.js';

const VERT = /* glsl */ `
  void main() { gl_Position = vec4(position, 1.0); }
`;

// OCTAVES is substituted at compile time (mobile gets fewer).
const FRAG = /* glsl */ `
  precision highp float;

  uniform vec2  uRes;
  uniform float uTime;      // seconds, from gsap.ticker (the ONE clock)
  uniform float uDrift;     // how fast the ink wanders
  uniform float uGlow;      // flacon glow intensity (main.js animates this)
  uniform float uGoldGain;  // how much gold collects on the ridges
  uniform float uInkFloor;  // how dark the darkest ink stays

  #define OCTAVES __OCT__

  // -- value noise ------------------------------------------------
  float hash(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i),                 hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)),    hash(i + vec2(1, 1)), u.x), u.y);
  }
  // rotate each octave so the folds never look axis-aligned
  const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < OCTAVES; i++) {
      v += a * noise(p);
      p = ROT * p * 2.02;
      a *= 0.55;
    }
    return v;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
    float t = uTime * uDrift;

    // -- double domain warp: p -> q -> r -> field ------------------
    vec2 p = uv * 2.6;
    vec2 q = vec2(fbm(p + vec2(0.0, 0.0) + t * 0.60),
                  fbm(p + vec2(5.2, 1.3) - t * 0.45));
    vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.30),
                  fbm(p + 3.0 * q + vec2(8.3, 2.8) - t * 0.24));
    float f = fbm(p + 3.0 * r);

    // ridged read of the warped field: gold collects on the folds.
    // The high power keeps gold to thin veins — emptiness is luxury.
    float ridge = 1.0 - abs(2.0 * fbm(p * 1.4 + 2.0 * r - t * 0.18) - 1.0);
    ridge = pow(ridge, 7.0);

    // -- palette ---------------------------------------------------
    vec3 ink   = vec3(0.039, 0.039, 0.043);            // #0A0A0B
    vec3 umber = vec3(0.16, 0.115, 0.065);
    vec3 gold  = vec3(0.784, 0.639, 0.361);            // #C8A35C

    // body of the smoke: ink, barely lifted to umber where dense
    float body = smoothstep(0.45, 1.05, f);
    vec3 col = mix(ink * uInkFloor, umber, body * 0.5);

    // faint gold caught only in the warped ridge veins
    col += gold * ridge * uGoldGain * (0.12 + 0.88 * body) * 0.85;

    // -- the flacon: a warm centred glow, breathing with the ink ---
    vec2 g = uv - vec2(0.0, -0.08);
    g.y *= 1.25;
    float glow = exp(-dot(g, g) * 6.0) * uGlow;
    col += gold * glow * 0.38 * (0.35 + 0.65 * f);
    col += vec3(1.0, 0.87, 0.62) * exp(-dot(g, g) * 26.0) * uGlow * 0.14; // hot core

    // vignette so edges melt into the page's ink
    float vig = smoothstep(1.3, 0.3, length(uv));
    col *= mix(0.3, 0.92, vig);

    // subtle dither kills banding in the darks
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 3.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Boot the ink. Throws if WebGL is unavailable — main.js catches
 * and falls back to the flat-ink CSS treatment.
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts { octaves, pixelRatio, drift, goldGain, inkFloor, glowIdle }
 */
export function initInk(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: false,
  });
  renderer.setPixelRatio(opts.pixelRatio ?? Math.min(window.devicePixelRatio, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uRes:      { value: new THREE.Vector2(1, 1) },
    uTime:     { value: 0 },
    uDrift:    { value: opts.drift ?? 0.05 },
    uGlow:     { value: opts.glowIdle ?? 0.35 },
    uGoldGain: { value: opts.goldGain ?? 0.85 },
    uInkFloor: { value: opts.inkFloor ?? 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG.replace('__OCT__', String(opts.octaves ?? 5)),
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    const dpr = renderer.getPixelRatio();
    uniforms.uRes.value.set(w * dpr, h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  const ink = {
    uniforms,
    active: true, // main.js flips this off when the ink is scrolled out of view
    /** render one frame; `time` comes from gsap.ticker — the shared clock */
    render(time) {
      if (!ink.active) return;
      uniforms.uTime.value = time;
      renderer.render(scene, camera);
    },
    /** flacon glow, tweened by the pinned notes timeline */
    setGlow(v) { uniforms.uGlow.value = v; },
    getGlow() { return uniforms.uGlow.value; },
  };

  // one guaranteed first paint (reduced-motion keeps just this still frame)
  ink.render(0.001);
  return ink;
}
