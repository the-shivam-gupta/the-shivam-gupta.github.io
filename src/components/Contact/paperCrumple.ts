import { gsap } from "@/animations/register";
import { snapshot } from "./domSnapshot";
import styles from "./BookingModal.module.scss";

// The CTA and the booking pop-up as two printings of one sheet of paper:
// the CTA crumples into a ball, travels to the centre and opens out as the
// pop-up. Reversing the timeline does exactly the opposite.
//
// The sheet is a finely divided WebGL mesh. Every vertex has a flat, a
// creased and a balled-up position, all built from jittered random lattices
// so the creases are irregular. Flat shading turns them into facets.

interface CrumpleParts {
  root: HTMLElement;
  backdrop: HTMLElement;
  dialog: HTMLElement;
  trigger: HTMLElement;
}

export interface Crumple {
  timeline: gsap.core.Timeline;
  ready: Promise<void>; // textures painted, safe to play
  destroy: () => void;
}

const COLS = 120;
const ROWS = 84;

const VERTEX = `#version 300 es
in vec2 uv;
in vec3 crease;   // wrinkle offset while half crumpled
in vec3 ball;     // position on the unit ball
in float delay;   // edges move first
uniform vec2 view, center, size;
uniform float crumple, radius, spin;
out vec2 vUv;
out vec3 vPos;
out float vDepth;

mat3 rotY(float a) { return mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a)); }
mat3 rotX(float a) { return mat3(1.,0.,0., 0.,cos(a),sin(a), 0.,-sin(a),cos(a)); }

void main() {
  float t = clamp((crumple - delay * 0.22) / 0.78, 0., 1.);
  float wrinkle = smoothstep(0., 0.5, t);
  float gather = smoothstep(0.18, 1., t);

  vec3 flatPos = vec3((uv - 0.5) * size, 0.);
  vec3 creased = vec3(flatPos.xy * (1. - 0.28 * wrinkle), 0.)
               + crease * wrinkle * min(size.x, size.y) * 0.17;
  vec3 p = mix(creased, ball * radius, gather);
  p = rotY(spin * crumple) * rotX(spin * 0.45 * crumple) * p;

  float camera = 1800.;
  float w = (camera - p.z) / camera;
  vec2 screen = center + p.xy / w;
  vec2 ndc = vec2(screen.x / view.x * 2. - 1., 1. - screen.y / view.y * 2.);
  gl_Position = vec4(ndc * w, -p.z / 2000. * w, w);

  vUv = uv;
  vPos = vec3(p.x, -p.y, p.z);
  vDepth = mix(1., clamp(length(ball), 0.45, 1.), gather);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vPos;
in float vDepth;
uniform sampler2D front0, front1;
uniform vec3 back0, back1;
uniform float blend, crumple;
out vec4 color;

void main() {
  vec4 a = texture(front0, vUv);
  vec4 b = texture(front1, vUv);
  vec4 tex = mix(a, b, blend);
  if (tex.a < 0.5) discard;

  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (n.z < 0.) n = -n;
  vec3 base = gl_FrontFacing ? mix(back0, back1, blend) : tex.rgb;
  // Printed face shows while nearly flat; the ball is mostly plain paper.
  if (!gl_FrontFacing) base = mix(tex.rgb, mix(back0, back1, blend), 0.35 * smoothstep(0.5, 1., crumple));

  vec3 light = normalize(vec3(-0.55, 0.65, 0.6));
  float lambert = max(dot(n, light), 0.);
  float lit = (0.5 + 0.62 * lambert) * mix(0.62, 1.04, smoothstep(0.45, 1., vDepth));
  // Exactly the DOM colours when flat, so the hand-over is invisible.
  color = vec4(base * mix(1., lit, smoothstep(0., 0.22, crumple)), 1.);
}`;

function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// Random values on a coarse grid, interpolated across triangles (not
// smoothly), so every grid edge and diagonal reads as a sharp crease.
function lattice(nx: number, ny: number, make: (u: number, v: number) => number[]) {
  const nodes: number[][] = [];
  for (let y = 0; y <= ny; y++) {
    for (let x = 0; x <= nx; x++) nodes.push(make(x / nx, y / ny));
  }
  return (u: number, v: number) => {
    const gx = Math.min(Math.max(u, 0), 0.9999) * nx;
    const gy = Math.min(Math.max(v, 0), 0.9999) * ny;
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    let fx = gx - x;
    const fy = gy - y;
    const i = y * (nx + 1) + x;
    let [a, b, c, d] = [nodes[i], nodes[i + 1], nodes[i + nx + 1], nodes[i + nx + 2]];
    // Alternate the diagonal so creases don't all run one way.
    const flip = (x * 7 + y * 3) % 5 < 2;
    if (flip) {
      [a, b, c, d] = [b, a, d, c];
      fx = 1 - fx;
    }
    return a.map((_, k) =>
      fx + fy < 1
        ? a[k] + (b[k] - a[k]) * fx + (c[k] - a[k]) * fy
        : d[k] + (c[k] - d[k]) * (1 - fx) + (b[k] - d[k]) * (1 - fy),
    );
  };
}

function buildSheet() {
  const rand = random(48271);
  const signed = () => rand() * 2 - 1;

  const warp = lattice(5, 4, () => [signed() * 0.07, signed() * 0.08]);
  const big = lattice(6, 5, () => [signed() * 0.45, signed() * 0.45, signed()]);
  const small = lattice(15, 11, () => [signed() * 0.12, signed() * 0.12, signed() * 0.32]);
  // Where each part of the sheet ends up: wrapped round a lumpy sphere.
  const wrap = lattice(8, 6, (u, v) => {
    const theta = (u - 0.5) * Math.PI * 1.75 + signed() * 0.4;
    const phi = (v - 0.5) * Math.PI * 0.95 + signed() * 0.3;
    const r = 0.62 + rand() * 0.52;
    return [
      Math.sin(theta) * Math.cos(phi) * r,
      Math.sin(phi) * r,
      Math.cos(theta) * Math.cos(phi) * r,
    ];
  });
  const crumbs = lattice(19, 15, () => [signed() * 0.11, signed() * 0.11, signed() * 0.11]);

  const data: number[] = [];
  for (let y = 0; y <= ROWS; y++) {
    for (let x = 0; x <= COLS; x++) {
      const u = x / COLS;
      const v = y / ROWS;
      const [du, dv] = warp(u, v);
      // Warping the lookup bends the creases; the borders stay put.
      const wu = u + du * Math.sin(u * Math.PI);
      const wv = v + dv * Math.sin(v * Math.PI);
      const b = big(wu, wv);
      const s = small(wu, wv);
      const w = wrap(wu, wv);
      const c = crumbs(wu, wv);
      const fromCentre = Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 1.6);
      data.push(
        u, v,
        b[0] + s[0], b[1] + s[1], b[2] + s[2],
        w[0] + c[0], w[1] + c[1], w[2] + c[2],
        1 - fromCentre,
      );
    }
  }

  const indices: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * (COLS + 1) + x;
      const j = i + COLS + 1;
      indices.push(i, i + 1, j, i + 1, j + 1, j);
    }
  }
  return { vertices: new Float32Array(data), indices: new Uint16Array(indices) };
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Paper shader failed:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const { vertices, indices } = buildSheet();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  let offset = 0;
  for (const [name, count] of [["uv", 2], ["crease", 3], ["ball", 3], ["delay", 1]] as const) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, count, gl.FLOAT, false, 36, offset);
    offset += count * 4;
  }

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const textures = [0, 1].map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(uniform(`front${unit}`), unit);
    return texture;
  });
  gl.enable(gl.DEPTH_TEST);

  return {
    setTexture(unit: number, source: HTMLCanvasElement) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    draw(values: Record<string, number | number[]>) {
      for (const [name, value] of Object.entries(values)) {
        if (typeof value === "number") gl.uniform1f(uniform(name), value);
        else if (value.length === 2) gl.uniform2fv(uniform(name), value);
        else gl.uniform3fv(uniform(name), value);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// Returns null without WebGL2; the pop-up then just appears.
export function createCrumple({ root, backdrop, dialog, trigger }: CrumpleParts): Crumple | null {
  const canvas = document.createElement("canvas");
  canvas.className = styles.paper;
  canvas.setAttribute("aria-hidden", "true");
  const renderer = createRenderer(canvas);
  if (!renderer) return null;

  const view = [root.clientWidth, root.clientHeight];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = view[0] * dpr;
  canvas.height = view[1] * dpr;

  // The soft shadow the ball casts on the page.
  const shadow = document.createElement("div");
  shadow.className = styles.paperShadow;
  root.append(shadow, canvas);

  // Start: the CTA as a red paper banner. End: the pop-up's own box.
  const text = trigger.getBoundingClientRect();
  const banner = {
    left: text.left - 14,
    top: text.top - 4,
    width: text.width + 28,
    height: text.height + 8,
  };
  const card = dialog.getBoundingClientRect();
  const accent = getComputedStyle(root).getPropertyValue("--accent").trim() || "#ff4d2e";
  const radius = Math.max(85, Math.min(view[0], view[1]) * 0.19);

  const state = {
    fade: 0, // hand-over between the real CTA text and the paper
    crumple: 0,
    travel: 0,
    blend: 0,
  };

  const render = () => {
    const { travel, crumple, blend } = state;
    const lerp = (a: number, b: number) => a + (b - a) * travel;
    const center = [
      lerp(banner.left + banner.width / 2, card.left + card.width / 2),
      lerp(banner.top + banner.height / 2, card.top + card.height / 2) -
        Math.sin(travel * Math.PI) * view[1] * 0.07, // a gentle toss
    ];
    renderer.draw({
      view,
      center,
      size: [lerp(banner.width, card.width), lerp(banner.height, card.height)],
      crumple,
      radius,
      spin: 0.5 + travel * 2.4,
      blend,
      back0: rgb("#e8543c"),
      back1: rgb("#ece9e2"),
    });
    canvas.style.opacity = String(state.fade);
    trigger.style.opacity = String(1 - state.fade);
    const balled = Math.max(0, (crumple - 0.6) / 0.4) * state.fade;
    shadow.style.opacity = String(balled);
    shadow.style.transform = `translate(${center[0] + radius * 0.35}px, ${center[1] + radius * 0.95}px)`;
    shadow.style.width = `${radius * 2.6}px`;
    shadow.style.height = `${radius * 1.1}px`;
  };

  const timeline = gsap.timeline({ paused: true, onUpdate: render });
  timeline
    // The text turns into a sheet, then crumples.
    .fromTo(state, { fade: 0 }, { fade: 1, duration: 0.18, ease: "none" }, 0)
    .fromTo(state, { crumple: 0 }, { crumple: 1, duration: 0.85, ease: "power2.inOut" }, 0.16)
    // The ball is thrown to the centre, turning into the booking paper.
    .fromTo(state, { travel: 0 }, { travel: 1, duration: 0.7, ease: "power2.inOut" }, 0.78)
    .fromTo(state, { blend: 0 }, { blend: 1, duration: 0.4, ease: "sine.inOut" }, 0.95)
    .fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 1.1, ease: "sine.inOut" }, 0.3)
    // It opens out and flattens.
    .to(state, { crumple: 0, duration: 1.05, ease: "power3.inOut", immediateRender: false }, 1.38);

  // Opening: hide the real pop-up at once. Closing: keep it until the paper
  // copy is painted. (Opacity, not visibility: it must stay focusable.)
  if (root.classList.contains(styles.open)) dialog.style.opacity = "0";
  root.style.visibility = "visible";

  let dead = false;
  const paintCard = async () => {
    const picture = await snapshot(dialog, card);
    if (dead) return;
    renderer.setTexture(1, picture);
    render();
  };

  // Keep the printing current if the calendar finishes loading on the way.
  let timer = 0;
  const observer = new MutationObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(paintCard, 60);
  });
  observer.observe(dialog, { childList: true, characterData: true, subtree: true });

  const ready = (async () => {
    await document.fonts.ready;
    const front = await snapshot(trigger, banner, { background: accent, skipRootBox: true });
    if (dead) return;
    renderer.setTexture(0, front);
    await paintCard();
    if (!dead) dialog.style.opacity = "0";
  })();

  return {
    timeline,
    ready,
    destroy() {
      dead = true;
      observer.disconnect();
      window.clearTimeout(timer);
      timeline.kill();
      renderer.dispose();
      canvas.remove();
      shadow.remove();
      root.style.visibility = "";
      dialog.style.opacity = "";
      trigger.style.opacity = "";
      backdrop.style.opacity = "";
    },
  };
}
