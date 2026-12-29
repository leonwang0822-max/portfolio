/* ============================================================
   Liangzhu homepage scene — original three.js implementation.
   One fixed canvas behind the page:
   - animated background gradient (refracted by the glass type)
   - glass greeting models (Hello / 你好, TALK / 聊聊想法)
   - warp starburst tunnel driven by scroll
   - falling sticker confetti (+ click burst)
   - card motion layer (curl on scroll, hover reveal)
   - pixel dot matrix veil between hero and footer
   - pixelated cursor trail
   ============================================================ */

import * as THREE from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/meshopt_decoder.module.js";

/* ------------------------------------------------------------------ */
/* Theme + choreography constants (visual values matched to the site)  */
/* ------------------------------------------------------------------ */

const THEME = {
  dark: {
    bg: "#2c4bd5",
    output: "#00344c",
    outputMix: 0.95,
    vignette: "#00000d",
    edge: -0.82,
    veil: "#0f121b",
    tailColor: "#1600ff",
    glass: {
      shininess: 100,
      diffuseness: 0.05,
      fresnelPower: 3,
      fresnelStrength: 0.72,
      brightness: 0.74,
      contrast: 0.98,
      saturation: 1.2,
      tintA: "#64c3ff",
      tintB: "#8e9dc4",
      tintMaxAlpha: 0.4
    }
  },
  light: {
    bg: "#ffead6",
    output: "#acffb9",
    outputMix: 0.65,
    vignette: "#6196ff",
    edge: -0.16,
    veil: "#fbfaf4",
    tailColor: "#ffa300",
    glass: {
      shininess: 120,
      diffuseness: 0.1,
      fresnelPower: 1,
      fresnelStrength: 0.24,
      brightness: 0.92,
      contrast: 0.9,
      saturation: 1.2,
      tintA: "#009dff",
      tintB: "#ffffff",
      tintMaxAlpha: 0.92
    }
  }
};

const MODEL_SPECS = {
  hello: {
    position: [0, 0, 2],
    beforeRotation: [0, 240, 0],
    rotation: [0, 4, 0],
    afterRotation: [0, 90, 0],
    scaleDesktop: 30,
    scaleMobile: 20,
    scrollSyncFactor: 0.72,
    anchor: "[data-hero]",
    tintLight: ["#009dff", "#ffffff"],
    tintDark: ["#64c3ff", "#8e9dc4"]
  },
  contact: {
    position: [0, 0, 0],
    beforeRotation: [-180, 0, 0],
    rotation: [0, 0, 0],
    scale: 26,
    scrollSyncFactor: 1,
    anchor: "[data-contact]",
    tintLight: ["#ffffff", "#009dff"],
    tintDark: ["#8e9dc4", "#64c3ff"]
  }
};

const MODEL_FILES = () => ({
  hello: "/assets/model/hello-mobile.glb"
});

const furryHidden = document.documentElement.classList.contains("furry-hide");

const STICKER_FILES = [
  { name: "yeah-fox", path: "/assets/stickers/yeah-fox.png", count: 4, furry: true },
  { name: "spark", path: "/assets/stickers/spark.webp", count: 2 },
  { name: "heart", path: "/assets/stickers/heart.webp", count: 2 },
  { name: "lightning", path: "/assets/stickers/lightning.webp", count: 2 },
  { name: "code", path: "/assets/stickers/code.webp", count: 1 },
  { name: "rocket", path: "/assets/stickers/rocket.webp", count: 1 },
  { name: "smiley", path: "/assets/stickers/smiley.webp", count: 1 }
].filter((item) => !(furryHidden && item.furry));

const STICKER_CFG = {
  count: 12,
  mobileCount: 4,
  spawnWidth: 32,
  spawnHeight: 8,
  positionY: 14,
  fallDistance: 36,
  zDepth: 4,
  zOffset: -12,
  windFrequency: 0.3,
  windStrength: 1.5,
  scale: 1.6,
  rotationSpeed: 0.8,
  fallSpeed: 1.6,
  clickCount: 3
};

const WARP_COLORS = ["#398dff", "#a8e9ff", "#377de6", "#7fd4c9", "#c9a8ff"];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const damp = (current, target, lambda, dt) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ */
/* GLSL (written for this rebuild)                                     */
/* ------------------------------------------------------------------ */

const CLIP_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/* Fullscreen animated backdrop: soft drifting streaks over a flat
   field, tinted by a wide vignette; rendered to a texture that the
   glass letters refract, then blitted to screen. */
const BG_FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uTime;
uniform float uScroll;
uniform vec3 uBase;
uniform vec3 uOutput;
uniform float uOutputMix;
uniform vec3 uVignette;
uniform float uEdge;
uniform float uDim;

// Stable, high-precision Dave_Hoskins hash (100% GPU-safe, never breaks over time)
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 uv = vUv;
  vec2 p = uv * vec2(uResolution.x / uResolution.y, 1.0);
  float t = mod(uTime * 0.03, 62.831853) + uScroll * 0.18;

  // Stretched, smoothly curling streak field
  vec2 q = p;
  q.x += 0.22 * noise(q * 1.6 + vec2(t * 0.7, 0.0));
  q.y += 0.18 * noise(q * 1.4 - vec2(0.0, t * 0.5));
  float band = noise(vec2(q.x * 0.9 + q.y * 2.6 - t * 2.2, q.y * 0.8));
  float streak = smoothstep(0.42, 0.94, band);
  streak = pow(streak, 1.6) * (1.0 - uDim * 0.82);

  float glow = 0.5 + 0.5 * sin((uv.x + uv.y * 0.45) * 5.2 - t * 2.4);
  glow = smoothstep(0.55, 1.0, glow) * 0.35 * (1.0 - uDim * 0.8);

  vec3 color = uBase;
  color = mix(color, uOutput, clamp(streak * uOutputMix + glow * uOutputMix * 0.6, 0.0, 1.0));
  color *= 1.0 - uDim * 0.42;

  // Wide elliptical vignette, brighter centre-left
  vec2 c = uv - vec2(0.42, 0.52);
  c.x *= uResolution.x / uResolution.y * 0.82;
  float d = length(c);
  float mask = smoothstep(0.22, 1.1, d);
  color = mix(color, uVignette, clamp(-uEdge, 0.0, 1.0) * mask * 0.72);

  gl_FragColor = vec4(color, 1.0);
}`;

/* Glass type: refracts the backdrop, adds gradient tint by local
   height plus fresnel rim and a hard specular streak. */
const GLASS_VERT = `
varying vec3 vWorldNormal;
varying vec3 vEye;
varying float vLocalY;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vEye = normalize(cameraPosition - wp.xyz);
  vLocalY = position.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const GLASS_FRAG = `
precision highp float;
varying vec3 vWorldNormal;
varying vec3 vEye;
varying float vLocalY;
uniform sampler2D uScene;
uniform vec2 uScreenPx;
uniform float uShininess;
uniform float uDiffuseness;
uniform float uFresnelPower;
uniform float uFresnelStrength;
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec2 uLocalYRange;
uniform float uTintMaxAlpha;
uniform float uTime;

vec3 saturateColor(vec3 rgb, float adj) {
  vec3 w = vec3(0.2125, 0.7154, 0.0721);
  return mix(vec3(dot(rgb, w)), rgb, adj);
}

void main() {
  vec3 normal = normalize(vWorldNormal);
  vec3 eye = normalize(vEye);
  vec2 uv = gl_FragCoord.xy / uScreenPx;

  // Clean, realistic optical refraction without noisy jitter
  vec3 refrR = refract(-eye, normal, 1.0 / 1.15);
  vec3 refrG = refract(-eye, normal, 1.0 / 1.18);
  vec3 refrB = refract(-eye, normal, 1.0 / 1.22);
  float slide = 0.5 + 0.5 * sin(uTime * 0.4);

  vec2 uvR = clamp(uv + refrR.xy * (0.024 + slide * 0.006), 0.002, 0.998);
  vec2 uvG = clamp(uv + refrG.xy * 0.032, 0.002, 0.998);
  vec2 uvB = clamp(uv + refrB.xy * (0.040 + slide * 0.006), 0.002, 0.998);

  vec3 color;
  color.r = texture2D(uScene, uvR).r;
  color.g = texture2D(uScene, uvG).g;
  color.b = texture2D(uScene, uvB).b;

  // Vertical gradient tint, stronger where the surface faces camera
  float ty = clamp((vLocalY - uLocalYRange.x) / max(uLocalYRange.y - uLocalYRange.x, 1e-4), 0.0, 1.0);
  vec3 tint = mix(uTintA, uTintB, ty);
  float facing = abs(dot(eye, normal));
  float thickness = mix(1.0, uTintMaxAlpha, 1.0 - facing);
  color = mix(color, tint * (0.55 + 0.45 * facing), 0.78 * thickness);

  // Fresnel rim
  float fresnel = pow(1.0 - facing, uFresnelPower);
  color += fresnel * uFresnelStrength * mix(vec3(1.0), tint, 0.5);
  // specular streak + soft diffuse (kept above the tone stage)
  vec3 lightDir = normalize(vec3(-0.45, 0.85, 0.5));
  vec3 halfV = normalize(eye + lightDir);
  float spec = pow(max(dot(normal, halfV), 0.0), uShininess);
  float diff = max(dot(normal, lightDir), 0.0) * uDiffuseness;
  color = saturateColor(color, uSaturation);
  color = (color - 0.5) * uContrast + 0.5;
  color *= uBrightness;
  color += (spec * 1.5 + diff) * vec3(1.0);
  gl_FragColor = vec4(color, 1.0);
}`;

/* Warp burst: radial light streaks filling the screen, revealed
   outward, with a slowly rotating ray phase. */
const WARP_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const WARP_FRAG = `
precision highp float;
varying vec3 vPos;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uTime;
uniform float uReveal;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uAccent;
float hash(float n) { return fract(sin(n) * 43758.5453); }
vec3 rayColor(float idx) {
  float h = hash(idx * 7.13);
  if (h < 0.4) return uColorA;
  if (h < 0.7) return uColorB;
  if (h < 0.85) return uAccent;
  return vec3(0.85, 0.75, 1.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 d = uv - uCenter;
  d.x *= uResolution.x / uResolution.y;
  float dist = length(d);
  float ang = atan(d.y, d.x);
  float t = uTime;
  float na = ang / 6.28318 + 32.0;
  // two families of radial rays with per-ray color and running pulses
  float f1 = abs(fract(na * 80.0) - 0.5) * 2.0;
  float ray1 = smoothstep(0.18, 0.0, f1);
  float idx1 = floor(na * 80.0);
  float on1 = step(0.3, hash(idx1 * 1.7));
  float run1 = fract(dist * 0.85 - t * (0.2 + 0.45 * hash(idx1)));
  float pulse1 = smoothstep(0.0, 0.18, run1) * smoothstep(1.0, 0.5, run1);
  float f2 = abs(fract(na * 29.0 + 0.37) - 0.5) * 2.0;
  float ray2 = smoothstep(0.4, 0.0, f2);
  float idx2 = floor(na * 29.0);
  float on2 = step(0.45, hash(idx2 * 2.3 + 5.0));
  float run2 = fract(dist * 0.6 - t * 0.18 + hash(idx2) * 3.0);
  float pulse2 = 0.4 + 0.6 * smoothstep(0.05, 0.3, run2) * smoothstep(1.0, 0.6, run2);
  float fade = smoothstep(1.0, 0.08, dist);
  float intensity = ray1 * on1 * (0.35 + pulse1) * 1.35 + ray2 * on2 * pulse2 * 0.75;
  float mask = smoothstep(1.05 * uReveal, 0.15 * uReveal, dist);
  vec3 col = mix(rayColor(idx1), rayColor(idx2), 0.35);
  vec3 base = vec3(0.016, 0.02, 0.045);
  vec3 color = mix(base, col, clamp(intensity, 0.0, 1.5) * mask);
  color += col * 0.06 * fade * mask;
  float core = exp(-dist * 16.0) * (1.0 - uReveal) * 2.2;
  color += uColorB * core;
  gl_FragColor = vec4(color, 1.0);
}`;

/* Card motion layer: fullscreen quad carrying a card's artwork,
   curled by scroll velocity, wiped to a hover state, edged with a
   dot-matrix dissolve. */
const CARD_VERT = CLIP_VERT;

const CARD_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform sampler2D uMapHover;
uniform vec4 uRect;
uniform vec2 uViewportPx;
uniform float uCurl;
uniform float uCurlDir;
uniform float uHover;
uniform float uEntry;
uniform vec3 uBg;
uniform vec3 uHoverBg;
uniform float uImageAspect;
uniform float uPadding;
uniform float uDotPx;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 containUv(vec2 local, float boxAspect, float imgAspect) {
  vec2 k = imgAspect > boxAspect
    ? vec2(1.0, boxAspect / imgAspect)
    : vec2(imgAspect / boxAspect, 1.0);
  return (local - 0.5) * k + 0.5;
}
void main() {
  vec2 px = vUv * uViewportPx;
  vec2 inRect = (px - uRect.xy) / uRect.zw;
  if (inRect.x < 0.0 || inRect.x > 1.0 || inRect.y < 0.0 || inRect.y > 1.0) discard;
  float boxAspect = uRect.z / uRect.w;
  // scroll-velocity curl
  float curl = uCurl * sin(inRect.y * 3.14159) * uCurlDir;
  vec2 local = inRect;
  local.x += curl * 0.05;
  float reveal = uEntry;
  local = containUv(local, boxAspect, uImageAspect);
  local = (local - 0.5) / (1.0 - uPadding * 2.0) + 0.5;
  vec4 art = texture2D(uMap, local);
  float inside = step(0.0, local.x) * step(local.x, 1.0) * step(0.0, local.y) * step(local.y, 1.0);
  vec3 color = mix(uBg, art.rgb, inside);
  // hover wipe from bottom
  float wipe = 1.0 - uHover;
  float edge = smoothstep(wipe - 0.12, wipe + 0.02, inRect.y);
  vec2 hLocal = containUv(inRect, boxAspect, uImageAspect);
  hLocal = (hLocal - 0.5) / (1.0 - uPadding * 2.0) + 0.5;
  vec4 artHover = texture2D(uMapHover, hLocal);
  float insideH = step(0.0, hLocal.x) * step(hLocal.x, 1.0) * step(0.0, hLocal.y) * step(hLocal.y, 1.0);
  vec3 hoverCol = mix(uHoverBg, artHover.rgb, insideH);
  // dithered wipe edge
  vec2 cell = floor(px / uDotPx);
  float dither = step(hash(cell), mix(1.0, 0.35, uHover));
  float wipeMask = clamp((edge - 1.0) + dither * 2.0, 0.0, 1.0);
  color = mix(color, hoverCol, wipeMask);
  float alpha = reveal;
  gl_FragColor = vec4(color, alpha);
}`;

/* Veil: the page background colour dotted over the scene between
   hero and footer, binding canvas and DOM together. */
const VEIL_FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec2 px = vUv * uResolution;
  vec2 cell = floor(px / 4.0);
  vec2 f = fract(px / 4.0);
  float dot_ = smoothstep(1.55, 0.75, length(f - 0.5) * 2.0);
  float grain = 0.85 + 0.15 * hash(cell + floor(uTime * 2.0));
  float a = clamp(dot_ * 0.78 + 0.34, 0.0, 1.0) * uOpacity * grain;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
}`;

/* Pixelated pointer trail */
const TRAIL_FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uCell;
uniform vec3 uColor;
uniform vec2 uPoints[14];
uniform float uStrength[14];
void main() {
  vec2 px = vUv * uResolution;
  vec2 cell = floor(px / uCell);
  float a = 0.0;
  for (int i = 0; i < 14; i++) {
    if (uStrength[i] <= 0.01) continue;
    vec2 pc = floor(vec2(uPoints[i].x, 1.0 - uPoints[i].y) * uResolution / uCell);
    float on = step(length(abs(cell - pc) - 0.25), 0.4);
    a = max(a, on * uStrength[i] * 0.85);
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function makeQuad(material) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return mesh;
}

function fullscreenScene(mesh) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(mesh);
  return { scene, camera };
}

function starGeometry() {
  // four-point prism star (the sparkle shape)
  const r = 1, waist = 0.16;
  const shape = new THREE.Shape();
  shape.moveTo(0, r);
  shape.quadraticCurveTo(waist * 0.4, waist * 0.4, r, 0);
  shape.quadraticCurveTo(waist * 0.4, -waist * 0.4, 0, -r);
  shape.quadraticCurveTo(-waist * 0.4, -waist * 0.4, -r, 0);
  shape.quadraticCurveTo(-waist * 0.4, waist * 0.4, 0, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 3,
    curveSegments: 10
  });
  geo.center();
  return geo;
}

function drawYearBadge(canvas, year) {
  const ctx = canvas.getContext("2d");
  canvas.width = 256;
  canvas.height = 128;
  ctx.clearRect(0, 0, 256, 128);
  // rounded plaque
  const r = 30;
  ctx.beginPath();
  ctx.moveTo(r, 4); ctx.lineTo(252 - r, 4); ctx.arcTo(252, 4, 252, 4 + r, r);
  ctx.lineTo(252, 124 - r); ctx.arcTo(252, 124, 252 - r, 124, r);
  ctx.lineTo(r, 124); ctx.arcTo(4, 124, 4, 124 - r, r);
  ctx.lineTo(4, 4 + r); ctx.arcTo(4, 4, 4 + r, 4, r);
  ctx.closePath();
  ctx.fillStyle = "#1d3fd6";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#f5f2e8";
  ctx.stroke();
  ctx.save();
  ctx.translate(128, 66);
  ctx.transform(1, 0, -0.22, 1, 0, 0);
  ctx.font = "italic 800 58px 'tiktok', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f7f3d8";
  ctx.fillText(year, 0, 0);
  ctx.restore();
  ctx.font = "700 20px sans-serif";
  ctx.fillStyle = "#bfe37f";
  ctx.fillText("✦", 226, 30);
}

/* ------------------------------------------------------------------ */
/* Scene factory                                                       */
/* ------------------------------------------------------------------ */

export function createScene({ mount, scroller, getLocale, getDark, reducedMotionRef, onProgress, onReady }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 220);
  camera.position.set(0, 0, 24);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const texLoader = new THREE.TextureLoader();

  /* render target holding the backdrop, sampled by the glass */
  const bgRT = new THREE.WebGLRenderTarget(512, 512, {
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const bgUniforms = {
    uResolution: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uBase: { value: new THREE.Color(THEME.dark.bg) },
    uOutput: { value: new THREE.Color(THEME.dark.output) },
    uOutputMix: { value: THEME.dark.outputMix },
    uVignette: { value: new THREE.Color(THEME.dark.vignette) },
    uEdge: { value: THEME.dark.edge },
    uDim: { value: 0 }
  };
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: CLIP_VERT,
    fragmentShader: BG_FRAG,
    uniforms: bgUniforms,
    depthWrite: false,
    depthTest: false
  });
  const bgMesh = makeQuad(bgMat);
  bgMesh.renderOrder = -10;
  scene.add(bgMesh);

  /* dot veil + cursor trail live on clip-space quads above everything */
  const veilMat = new THREE.ShaderMaterial({
    vertexShader: CLIP_VERT,
    fragmentShader: VEIL_FRAG,
    uniforms: {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uColor: { value: new THREE.Color(THEME.dark.veil) },
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    depthTest: false
  });
  const veilMesh = makeQuad(veilMat);
  veilMesh.renderOrder = 30;
  scene.add(veilMesh);

  const TRAIL_N = 14;
  const trailPoints = Array.from({ length: TRAIL_N }, () => new THREE.Vector2(0.5, 0.5));
  const trailStrength = new Array(TRAIL_N).fill(0);
  const trailMat = new THREE.ShaderMaterial({
    vertexShader: CLIP_VERT,
    fragmentShader: TRAIL_FRAG,
    uniforms: {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uCell: { value: 16 },
      uColor: { value: new THREE.Color("#498dff") },
      uPoints: { value: trailPoints },
      uStrength: { value: trailStrength }
    },
    transparent: true,
    depthWrite: false,
    depthTest: false
  });
  // Cursor trail disabled per user request
  // const trailMesh = makeQuad(trailMat);
  // scene.add(trailMesh);

  /* ------------------------------- glass models ------------------------------- */
  const glassModel = (key) => {
    const spec = MODEL_SPECS[key];
    const root = new THREE.Group();
    const spin = new THREE.Group();
    const tilt = new THREE.Group();
    scene.add(root);
    root.add(spin);
    spin.add(tilt);
    return {
      key, spec, root, spin, tilt, mesh: null,
      greetings: {}, ready: false, bbox: new THREE.Box3()
    };
  };

  const models = { hello: glassModel("hello") };

  const glassUniforms = () => ({
    uScene: { value: bgRT.texture },
    uScreenPx: { value: new THREE.Vector2(1, 1) },
    uShininess: { value: 100 },
    uDiffuseness: { value: 0.05 },
    uFresnelPower: { value: 3 },
    uFresnelStrength: { value: 0.72 },
    uBrightness: { value: 0.6 },
    uContrast: { value: 0.98 },
    uSaturation: { value: 1.2 },
    uTintA: { value: new THREE.Color("#64c3ff") },
    uTintB: { value: new THREE.Color("#8e9dc4") },
    uLocalYRange: { value: new THREE.Vector2(-1, 1) },
    uTintMaxAlpha: { value: 0.4 },
    uTime: { value: 0 }
  });

  const applyGlassMaterial = (entry, gltf) => {
    const uniforms = glassUniforms();
    const material = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
      uniforms,
      transparent: true
    });
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.material = material;
        o.frustumCulled = false;
      }
    });
    entry.bbox = new THREE.Box3().setFromObject(gltf.scene);
    uniforms.uLocalYRange.value.set(entry.bbox.min.y, entry.bbox.max.y);
    entry.mesh = gltf.scene;
    entry.tilt.add(gltf.scene);
    entry.ready = true;
    entry.uniforms = uniforms;
    themeModels();
  };

  const themeModels = () => {
    const dark = getDark();
    const g = THEME[dark ? "dark" : "light"].glass;
    for (const entry of Object.values(models)) {
      if (!entry.ready) continue;
      const u = entry.uniforms;
      u.uShininess.value = g.shininess;
      u.uDiffuseness.value = g.diffuseness;
      u.uFresnelPower.value = g.fresnelPower;
      u.uFresnelStrength.value = g.fresnelStrength;
      u.uBrightness.value = g.brightness;
      u.uContrast.value = g.contrast;
      u.uSaturation.value = g.saturation;
      u.uTintMaxAlpha.value = g.tintMaxAlpha;
      const tints = entry.spec[dark ? "tintDark" : "tintLight"];
      u.uTintA.value.set(tints[0]);
      u.uTintB.value.set(tints[1]);
    }
  };

  const loadGreeting = () => {
    const file = MODEL_FILES().hello;
    onProgress?.("LOADING 3D SCENE...");
    loader.load(file, (gltf) => {
      const entry = models.hello;
      if (entry.mesh) {
        entry.tilt.remove(entry.mesh);
        entry.mesh.traverse((o) => { if (o.isMesh) o.material.dispose(); });
      }
      onProgress?.("COMPILING SHADERS...");
      applyGlassMaterial(entry, gltf);
      onProgress?.("READY");
      onReady?.();
    }, (xhr) => {
      if (xhr && xhr.total > 0 && xhr.loaded) {
        const pct = Math.round((xhr.loaded / xhr.total) * 100);
        onProgress?.(`LOADING 3D ASSETS (${pct}%)...`);
      }
    }, (e) => {
      console.warn("greeting model failed", e);
      onReady?.();
    });
  };

  const loadContact = () => {};

  /* ------------------------------- warp star ------------------------------- */
  const warpGeo = starGeometry();
  warpGeo.computeBoundingSphere();
  const warpRadius = warpGeo.boundingSphere.radius;
  const warpUniforms = {
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uTime: { value: 0 },
    uReveal: { value: 0 },
    uColorA: { value: new THREE.Color("#398dff") },
    uColorB: { value: new THREE.Color("#a8e9ff") },
    uAccent: { value: new THREE.Color("#377de6") }
  };
  const warpMat = new THREE.ShaderMaterial({
    vertexShader: WARP_VERT,
    fragmentShader: WARP_FRAG,
    uniforms: warpUniforms,
    transparent: true,
    depthWrite: false
  });
  const warpMesh = new THREE.Mesh(warpGeo, warpMat);
  warpMesh.renderOrder = 36;
  const warpOuter = new THREE.Group();
  const warpSpin = new THREE.Group();
  warpOuter.rotation.z = 45 * DEG;
  warpOuter.add(warpSpin);
  warpSpin.add(warpMesh);
  warpMesh.scale.setScalar(0.1);
  warpOuter.visible = false;
  scene.add(warpOuter);

  /* ------------------------------- stickers ------------------------------- */
  const stickerGroup = new THREE.Group();
  scene.add(stickerGroup);
  const stickers = [];
  const stickerQuad = new THREE.PlaneGeometry(2, 2);

  const yearCanvas = document.createElement("canvas");
  const yearTexture = new THREE.CanvasTexture(yearCanvas);
  yearTexture.colorSpace = THREE.SRGBColorSpace;
  const yearValue = new Date().getFullYear();

  const spawnSticker = (texture, aspect, opts = {}) => {
    const mat = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, toneMapped: false
    });
    const mesh = new THREE.Mesh(stickerQuad, mat);
    mesh.renderOrder = 35;
    const scale = opts.scale || STICKER_CFG.scale * (0.82 + Math.random() * 0.36);
    mesh.position.set(
      opts.x ?? (Math.random() - 0.5) * STICKER_CFG.spawnWidth,
      opts.y ?? STICKER_CFG.positionY + Math.random() * STICKER_CFG.spawnHeight,
      STICKER_CFG.zOffset + (Math.random() - 0.5) * STICKER_CFG.zDepth
    );
    mesh.rotation.z = opts.fixed ? -0.12 : Math.random() * Math.PI * 2;
    mesh.scale.set(scale * aspect, scale, 1);
    mesh.visible = false;
    stickerGroup.add(mesh);
    stickers.push({
      mesh, aspect, scale,
      startY: mesh.position.y,
      speed: opts.fixed ? 0.4 : STICKER_CFG.fallSpeed * (0.6 + 0.8 * Math.random()),
      spin: opts.fixed ? 0 : (Math.random() - 0.5) * STICKER_CFG.rotationSpeed * 2,
      phase: Math.random() * Math.PI * 2,
      wind: opts.fixed ? 0.08 : 0.3 + Math.random() * STICKER_CFG.windStrength,
      fixed: !!opts.fixed
    });
  };

  const seedStickers = () => {
    const n = window.innerWidth < 1024 ? STICKER_CFG.mobileCount : STICKER_CFG.count;
    const fallTop = STICKER_CFG.positionY + STICKER_CFG.spawnHeight / 2;
    // evenly distribute along the fall so the field starts populated
    for (let i = 0; i < stickers.length; i++) {
      const s = stickers[i];
      if (i >= n && !s.fixed) { s.mesh.visible = false; continue; }
      s.mesh.visible = true;
      if (!s.fixed) {
        const f = (i + 0.5) / n;
        s.mesh.position.y = fallTop - f * STICKER_CFG.fallDistance;
        s.startY = fallTop;
      } else {
        s.startY = s.mesh.position.y;
      }
    }
  };

  let loadedStickers = 0;
  STICKER_FILES.forEach((item) => {
    texLoader.load(item.path, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = tex.image;
      const count = item.count || 1;
      for (let k = 0; k < count; k++) {
        spawnSticker(tex, img.width / img.height);
      }
      loadedStickers++;
      if (loadedStickers === STICKER_FILES.length) {
        seedStickers();
      }
    }, undefined, () => console.warn("sticker failed", item.name));
  });

  /* ------------------------------- motion cards ------------------------------- */
  const cardEntries = [];
  const cardTexLoader = new THREE.TextureLoader();
  const isFine = window.matchMedia("(hover: hover) and (pointer: fine)");

  const parseColor = (el, prop) => {
    const v = getComputedStyle(el).getPropertyValue(prop).trim();
    return v ? new THREE.Color(v) : new THREE.Color("#e8f0f3");
  };

  const setupMotionCards = () => {
    document.querySelectorAll("[data-motion-image]").forEach((el) => {
      if (cardEntries.some((c) => c.el === el)) return;
      const entry = {
        el, hovered: false, hover: 0, entry: 0, mesh: null,
        bg: new THREE.Color("#e8f0f3"), hoverBg: new THREE.Color("#bde1fd")
      };
      cardEntries.push(entry);
      const link = el.closest("a") || el;
      link.addEventListener("pointerenter", () => { entry.hovered = true; });
      link.addEventListener("pointerleave", () => { entry.hovered = false; });
      const load = () => {
        if (entry.mesh || entry.loading) return;
        entry.loading = true;
        const src = el.dataset.imageSrc;
        const hoverSrc = el.dataset.imageHover || src;
        Promise.all([
          cardTexLoader.loadAsync(src), cardTexLoader.loadAsync(hoverSrc)
        ]).then(([tex, hoverTex]) => {
          for (const t of [tex, hoverTex]) t.colorSpace = THREE.SRGBColorSpace;
          const uniforms = {
            uMap: { value: tex },
            uMapHover: { value: hoverTex },
            uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
            uViewportPx: { value: new THREE.Vector2(1, 1) },
            uCurl: { value: 0 },
            uCurlDir: { value: 1 },
            uHover: { value: 0 },
            uEntry: { value: 1 },
            uBg: { value: entry.bg },
            uHoverBg: { value: entry.hoverBg },
            uImageAspect: { value: tex.image.width / tex.image.height },
            uPadding: { value: Number(el.dataset.imagePadding || 0) },
            uDotPx: { value: 18 }
          };
          const mat = new THREE.ShaderMaterial({
            vertexShader: CARD_VERT,
            fragmentShader: CARD_FRAG,
            uniforms,
            transparent: true,
            depthTest: false,
            depthWrite: false
          });
          entry.mesh = makeQuad(mat);
          entry.mesh.renderOrder = 20;
          entry.uniforms = uniforms;
          scene.add(entry.mesh);
          el.classList.add("motion-ready");
        }).catch((e) => console.warn("card art failed", e));
      };
      new IntersectionObserver((es, obs) => {
        es.forEach((e) => { if (e.isIntersecting) { obs.disconnect(); load(); } });
      }, { root: scroller, rootMargin: "60% 0px" }).observe(el);
      // if the card is already on screen, skip the observer round-trip
      const r0 = el.getBoundingClientRect();
      if (r0.bottom > -r0.height && r0.top < window.innerHeight + r0.height) load();
    });
  };

  /* ------------------------------- interaction ------------------------------- */
  const pointer = new THREE.Vector2(0.5, 0.5);
  const pointerSmooth = new THREE.Vector2(0.5, 0.5);
  let pointerActive = false;

  window.addEventListener("pointermove", (e) => {
    pointer.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
    pointerActive = true;
  }, { passive: true });

  /* (Click sticker burst removed — stickers drop naturally on their own) */

  /* ------------------------------- sizing ------------------------------- */
  let w = 1, h = 1, isMobile = false, dpr = 1;
  const resize = () => {
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    isMobile = w < 1024;
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan((isMobile ? 38 : 60) * DEG / 2) / camera.aspect));
    camera.updateProjectionMatrix();
    bgRT.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    const full = new THREE.Vector2(w * dpr, h * dpr);
    bgUniforms.uResolution.value.copy(full);
    veilMat.uniforms.uResolution.value.copy(full);
    trailMat.uniforms.uResolution.value.copy(full);
    warpUniforms.uResolution.value.copy(full);
    for (const m of Object.values(models)) {
      if (m.ready) m.uniforms.uScreenPx.value.copy(full);
    }
    for (const c of cardEntries) {
      if (c.uniforms) c.uniforms.uViewportPx.value.set(w, h);
    }
  };
  new ResizeObserver(resize).observe(mount);
  resize();

  /* ------------------------------- theme ------------------------------- */
  const applyTheme = () => {
    const t = THEME[getDark() ? "dark" : "light"];
    bgUniforms.uBase.value.set(t.bg);
    bgUniforms.uOutput.value.set(t.output);
    bgUniforms.uOutputMix.value = t.outputMix;
    bgUniforms.uVignette.value.set(t.vignette);
    bgUniforms.uEdge.value = t.edge;
    veilMat.uniforms.uColor.value.set(t.veil);
    themeModels();
  };

  /* ------------------------------- frame loop ------------------------------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  let frame = 0;
  let lastScroll = null;
  let scrollVel = 0;
  let curlStrength = 0;
  let curlDir = 1;
  let introStart = null;
  const camTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const bgScene = fullscreenScene(makeQuad(new THREE.ShaderMaterial({
    vertexShader: CLIP_VERT, fragmentShader: BG_FRAG, uniforms: bgUniforms, depthWrite: false, depthTest: false
  })));

  const anchorInfo = (selector) => {
    const el = scroller.querySelector(selector) || document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const st = scroller.scrollTop || 0;
    return {
      top: r.top, bottom: r.bottom, height: r.height,
      docTop: r.top + st,
      centerDoc: r.top + st + r.height / 2
    };
  };

  const viewportAt = (z) => {
    const dist = Math.abs(camera.position.z - z);
    const hgt = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
    return { height: hgt, width: hgt * camera.aspect };
  };

  const updateModel = (entry, time, dt, ctx) => {
    const { H, scroll, locale, mobile } = ctx;
    if (!entry || !entry.ready) return;
    const spec = entry.spec;
    const anchor = anchorInfo(spec.anchor);
    const isHello = entry.key === "hello";
    const transition = ctx.transition;
    const spinPhase = isHello && transition && transition.bottom > 0;
    // On mobile / small screens, keep the first screen clean and crisp; reveal hello smoothly as user scrolls
    const mobileFirstScreen = mobile && isHello && scroll < 60;
    entry.root.visible = !mobileFirstScreen && !!anchor && (spinPhase || anchor.bottom > 0) && anchor.top < H;
    if (!entry.root.visible) return;

    const vh = viewportAt(spec.position[2]);
    const bob = reducedMotionRef.current ? 0 : 0.18 * Math.sin(1.2 * time) + 0.06 * Math.sin(0.6 * time);
    let y = vh.height * (0.5 - anchor.centerDoc / H + (scroll / H) * spec.scrollSyncFactor)
      + spec.position[1] + bob;
    entry.root.position.set(spec.position[0], y, spec.position[2]);

    let scale = spec.scaleDesktop !== undefined
      ? (mobile ? spec.scaleMobile : spec.scaleDesktop)
      : spec.scale;
    if (locale === "zh" && isHello) scale = mobile ? 25 : 29;

    if (entry.key === "contact") {
      scale *= mobile ? 1 : 1.28;
      const size = entry.bbox.getSize(new THREE.Vector3());
      scale = Math.min(scale, vh.width * 0.86 / Math.max(size.x, 1e-6));
      const targetPx = anchor.height * (mobile ? 0.24 : 0.36);
      scale = Math.min(scale, (targetPx / H) * vh.height / Math.max(size.y, 1e-6));
      entry.root.position.x = 0;
      const bottomEl = scroller.querySelector(".contact-bottom");
      const pxH = (size.y * scale / vh.height) * H;
      const centerY = bottomEl
        ? bottomEl.getBoundingClientRect().top - (mobile ? 64 : 80) - pxH / 2 + scroll
        : anchor.docTop + anchor.height * 0.56;
      entry.root.position.y = vh.height * (0.5 - centerY / H + (scroll / H) * spec.scrollSyncFactor);
    }

    // rotation choreography
    const enterP = clamp01((H - anchor.top) / H);
    const exitP = clamp01(((H - anchor.top) / H) - 1);
    let rx = THREE.MathUtils.lerp(spec.beforeRotation[0] * DEG, spec.rotation[0] * DEG, smooth(enterP));
    let ry = THREE.MathUtils.lerp(spec.beforeRotation[1] * DEG, spec.rotation[1] * DEG, smooth(enterP));
    let rz = THREE.MathUtils.lerp(spec.beforeRotation[2] * DEG, spec.rotation[2] * DEG, smooth(enterP));
    if (exitP > 0) {
      ry = THREE.MathUtils.lerp(ry, spec.afterRotation[1] * DEG, smooth(exitP));
    }

    if (isHello && spinPhase && !reducedMotionRef.current) {
      const p1 = smooth(clamp01(scroll / H));
      const p2 = clamp01((scroll - H) / (0.6 * H));
      entry.root.position.y = spec.position[1] + 0.35 * Math.sin(p1 * Math.PI);
      scale *= 1 + 0.12 * p1;
      ry = spec.rotation[1] * DEG + Math.PI * 2 * p1 + 12 * DEG * p2;
      rx = -8 * DEG * Math.sin(p1 * Math.PI);
      rz = -4 * DEG * Math.sin(p1 * Math.PI);
    }

    if (reducedMotionRef.current) {
      entry.spin.rotation.set(rx, ry, rz);
    } else {
      const l = 6;
      entry.spin.rotation.x = damp(entry.spin.rotation.x, rx, l, dt);
      entry.spin.rotation.y = damp(entry.spin.rotation.y, ry, l, dt);
      entry.spin.rotation.z = damp(entry.spin.rotation.z, rz, l, dt);
    }
    entry.mesh.scale.setScalar(scale);
  };

  const updateWarp = (ctx) => {
    const { H, warpSection, scroll } = ctx;
    const exitValue = ctx.warpExit;
    if (!warpSection) { warpOuter.visible = false; return 0; }
    const top = warpSection.getBoundingClientRect().top;
    const bottom = warpSection.getBoundingClientRect().bottom;
    const visible = top < H + 480 && bottom > -720;
    warpOuter.visible = visible;
    if (!visible) return 0;
    const vh0 = viewportAt(0);
    const diag = Math.hypot(vh0.width, vh0.height) * 1.64;
    const fullScale = diag / warpRadius;
    const approach = clamp01((H + 480 - top) / (H * 0.9));
    const reveal = smooth(clamp01(approach));
    const targetScale = THREE.MathUtils.lerp(0.1, fullScale, reveal);
    warpMesh.scale.setScalar(damp(warpMesh.scale.x, targetScale, 32, ctx.dt));
    // pin to the section: centred while it fills the screen, then it
    // follows the section out in both directions
    const margin = 120;
    let anchorY = H / 2;
    if (top + margin > H / 2) anchorY = top + margin;
    if (bottom - margin < H / 2) anchorY = bottom - margin;
    const groupY = (0.5 - anchorY / H) * vh0.height;
    warpOuter.position.set(0, groupY, 0);
    warpUniforms.uReveal.value = reveal;
    warpUniforms.uTime.value = reducedMotionRef.current ? 1 : 2 * clamp01((H - top) / (H + warpSection.offsetHeight));
    const spinT = clamp01((reveal - 0.6) / 0.4);
    warpSpin.rotation.y = reveal >= 1 ? Math.PI : Math.PI * spinT + reveal / 0.4 * Math.PI * (reveal < 0.4 ? 1 : 0);
    return reveal;
  };

  const raf = () => {
    frame = requestAnimationFrame(raf);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    if (introStart === null) introStart = elapsed;
    const H = window.innerHeight;
    const scroll = scroller.scrollTop || 0;
    const locale = getLocale();
    const dark = getDark();
    const reduced = reducedMotionRef.current;

    // scroll velocity → curl
    if (lastScroll !== null) {
      const v = (scroll - lastScroll) / Math.max(dt, 1 / 240);
      if (Math.abs(v) > 5) curlDir = Math.sign(v);
      scrollVel = v;
    }
    lastScroll = scroll;
    const curlTarget = reduced ? 0 : 0.06 * clamp01(Math.abs(scrollVel) / 800);
    curlStrength = damp(curlStrength, curlTarget, curlTarget > curlStrength ? 40 : 6, dt);

    // reading veil progress: fades in past the hero, out at the footer
    const transition = anchorInfo("[data-scene-transition]");
    const contact = anchorInfo("[data-contact]");
    const vn = clamp01((H - (transition ? transition.bottom : H)) / (0.75 * H)) *
      clamp01((contact ? contact.top : H) / H);

    // camera: intro glide + reading depth + pointer parallax
    const introP = easeOutCubic(clamp01((elapsed - introStart) / 1.2));
    const baseZ = THREE.MathUtils.lerp(24, 32, vn);
    camera.position.z = THREE.MathUtils.lerp(baseZ + 8, baseZ, introP);
    const heroFade = 1 - THREE.MathUtils.smoothstep(scroll / H, 0.65, 1);
    if (!reduced) {
      const tx = (0.5 - pointerSmooth.x) * 2 * 1.4 * heroFade;
      const ty = (0.5 - pointerSmooth.y) * 2 * 0.84 * heroFade;
      const ease = pointerActive ? 0.18 : 0.05;
      camPos.lerp(new THREE.Vector3(tx, ty, 0), ease);
      camTarget.lerp(new THREE.Vector3(-tx * 0.12, -ty * 0.12, 0), ease);
      camera.position.x = camPos.x;
      camera.position.y = camPos.y;
      camera.lookAt(camTarget);
    } else {
      camera.position.x = camera.position.y = 0;
      camera.lookAt(0, 0, 0);
    }
    camera.updateMatrixWorld();

    const ctx = { H, scroll, dt, locale, transition, warpExit: 0 };
    if (models.hello) updateModel(models.hello, elapsed, dt, ctx);

    const warpSection = scroller.querySelector("[data-warp]");
    const reveal = updateWarp({ ...ctx, warpSection });
    const warpActive = reveal >= 0.5;
    document.dispatchEvent(new CustomEvent("lz:warp", { detail: { active: warpActive, reveal } }));
    scroller.style.setProperty("--warp-exit", String(THREE.MathUtils.smoothstep(reveal, 0, 0.45) > 0.9 ? 1 : 0));

    // stickers: smooth scroll fade out instead of abrupt cut, matching the hero transition
    const stickerScrollFade = clamp01(1 - (scroll / Math.max(H * 0.9, 1)));
    stickerGroup.visible = stickerScrollFade > 0.01;

    for (const s of stickers) {
      if (!s.mesh.visible) continue;
      s.mesh.position.y -= s.speed * dt;
      if (!s.fixed) s.mesh.position.x += Math.sin(elapsed * STICKER_CFG.windFrequency + s.phase) * s.wind * dt;
      s.mesh.rotation.z += s.spin * dt;

      const progress = (s.startY - s.mesh.position.y) / STICKER_CFG.fallDistance;
      const heightFade = clamp01(progress < 0.05 ? progress / 0.05 : progress > 0.9 ? (1 - progress) / 0.1 : 1);
      const totalFade = heightFade * stickerScrollFade;

      s.mesh.scale.set(s.scale * s.aspect * totalFade, s.scale * totalFade, 1);
      if (s.mesh.material) {
        s.mesh.material.opacity = totalFade;
      }

      if (progress >= 1) {
        const topY = STICKER_CFG.positionY + STICKER_CFG.spawnHeight / 2;
        if (s.fixed) {
          s.mesh.position.set(window.innerWidth < 1024 ? 3 : 8, window.innerWidth < 1024 ? 11 : 8, STICKER_CFG.zOffset);
          s.startY = s.mesh.position.y;
        } else {
          s.mesh.position.set((Math.random() - 0.5) * STICKER_CFG.spawnWidth,
            topY + Math.random() * STICKER_CFG.spawnHeight,
            STICKER_CFG.zOffset + (Math.random() - 0.5) * STICKER_CFG.zDepth);
          s.startY = topY + STICKER_CFG.spawnHeight / 2;
        }
      }
    }

    // motion cards
    setupMotionCards();
    for (const c of cardEntries) {
      if (!c.mesh) continue;
      const r = c.el.getBoundingClientRect();
      const onScreen = r.bottom > 0 && r.top < H;
      c.mesh.visible = onScreen;
      if (!onScreen) { c.entry = 0; continue; }
      c.entry = reduced ? 1 : Math.min(1, c.entry + dt / 0.8);
      const hovered = isFine.matches && c.hovered && !!c.el.dataset.imageHover;
      c.el.dataset.motionHover = String(hovered);
      c.hover = reduced ? (hovered ? 1 : 0) : THREE.MathUtils.clamp(c.hover + (hovered ? 1 : -1) * dt / 0.42, 0, 1);
      const u = c.uniforms;
      u.uRect.value.set(r.left, H - r.bottom, r.width, r.height);
      u.uCurl.value = curlStrength;
      u.uCurlDir.value = curlDir;
      u.uEntry.value = smooth(c.entry);
      u.uHover.value = 0.5 - 0.5 * Math.cos(Math.PI * c.hover);
      u.uBg.value.copy(parseColor(c.el, "--motion-bg"));
      u.uHoverBg.value.set("#bde1fd");
    }

    // trail disabled per user request

    // uniforms + render
    bgUniforms.uTime.value = elapsed;
    bgUniforms.uScroll.value = scroll / H;
    bgUniforms.uDim.value = vn;
    veilMat.uniforms.uOpacity.value = vn;
    veilMat.uniforms.uTime.value = elapsed;
    for (const m of Object.values(models)) if (m.ready) m.uniforms.uTime.value = elapsed;

    // backdrop → RT (for glass refraction), then full render
    renderer.setRenderTarget(bgRT);
    renderer.render(bgScene.scene, bgScene.camera);
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  };

  raf();
  applyTheme();
  loadGreeting(getLocale());

  document.addEventListener("visibilitychange", () => { if (!document.hidden) clock.getDelta(); });

  return {
    setTheme: applyTheme,
    reloadGreeting: () => { contactLoaded = false; loadGreeting(getLocale()); },
    dispose() {
      cancelAnimationFrame(frame);
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
