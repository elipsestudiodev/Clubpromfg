/**
 * Code-driven stroke (line-art) golf cart scene.
 *
 * A small 3D model of the cart (body, seats, roof, posts, windshield, steering,
 * basket, wheels) is projected through an eye-level camera every frame. Only
 * silhouette / crease edges are stroked, so it reads like a storyboard sketch.
 *
 * Timeline (scene seconds) – one continuous camera, no hard cuts:
 *   A 0.0 – 5.4   approach: background draws on, cart drives in from far left and stops 3/4-front
 *   B 5.4 – 8.8   camera glides in to the near-side front rim: hold, then wheel spin (blur, arcs, dust)
 *   C 8.8 – 11.8  camera eases back out, spin winds down, cart rolls off frame right
 *   D 11.8 – 12.8 empty frame, speed lines fade
 */

type V3 = number[];
type V2 = number[];

export const SCENE_SHOTS = { A: [0, 5.4], B: [5.4, 8.8], C: [8.8, 11.8], D: [11.8, 12.8] } as const;
export const SCENE_DURATION = 12.8;
export const SCENE_VIEWBOX = { w: 1600, h: 900 };

export type ShotName = 'A' | 'B' | 'C' | 'D';

export interface StrokeCartLayers {
  bg: SVGGElement;
  fx: SVGGElement;
  cart: SVGGElement;
  fx2: SVGGElement;
}

export interface RenderOptions {
  /**
   * Real seconds spent in the close-up (shot B). When given, the wheel hold/spin runs on
   * this clock instead of scene time, so the spin keeps its speed even when scene time is
   * driven by a slow or paused loading progress.
   */
  spinTime?: number;
}

const INK = '#141414';

/* ---------------- math ---------------- */
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3) => mul(a, 1 / len(a));
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const f1 = (n: number) => n.toFixed(1);
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- camera ---------------- */
interface Cam {
  pos: V3;
  fwd: V3;
  right: V3;
  up: V3;
  f: number;
  cx: number;
  cy: number;
}
let cam: Cam;
function makeCam(pos: V3, target: V3, f = 1000): Cam {
  const fwd = norm(sub(target, pos));
  const right = norm(cross([0, 1, 0], fwd));
  const up = cross(fwd, right);
  return { pos, fwd, right, up, f, cx: SCENE_VIEWBOX.w / 2, cy: SCENE_VIEWBOX.h / 2 };
}
function P(p: V3): V3 | null {
  const d = sub(p, cam.pos);
  const z = dot(d, cam.fwd);
  if (z < 0.08) return null;
  return [cam.cx + (cam.f * dot(d, cam.right)) / z, cam.cy - (cam.f * dot(d, cam.up)) / z, z];
}
const pathD = (pts: V3[], closed: boolean) => {
  let d = '';
  pts.forEach((p, i) => (d += (i ? 'L' : 'M') + f1(p[0]) + ',' + f1(p[1])));
  return closed ? d + 'Z' : d;
};
function polyline3(pts3: V3[], closed?: boolean | number) {
  let d = '';
  let pen = false;
  for (const q of pts3) {
    const p = P(q);
    if (!p) {
      pen = false;
      continue;
    }
    d += (pen ? 'L' : 'M') + f1(p[0]) + ',' + f1(p[1]);
    pen = true;
  }
  if (closed && d && pts3.every((q) => P(q))) d += 'Z';
  return d;
}

/* ---------------- road path (world: X right, Y up, Z away from camera) ---------------- */
const ctrl: V2[] = [
  [-30, 95], [-15, 46], [-7, 24], [-3, 13], [-1.1, 8.2], [0.5, 5.7], [3.2, 4.3], [8, 3.8], [14, 3.7], [26, 3.6],
];
interface PathPt {
  x: number;
  z: number;
  s: number;
}
const PATH: PathPt[] = [];
(() => {
  const pts = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (j: number) =>
        0.5 *
        (2 * p1[j] +
          (-p0[j] + p2[j]) * t +
          (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 +
          (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      PATH.push({ x: c(0), z: c(1), s: 0 });
    }
  }
  const lastCtrl = ctrl[ctrl.length - 1];
  PATH.push({ x: lastCtrl[0], z: lastCtrl[1], s: 0 });
  let s = 0;
  PATH.forEach((p, i) => {
    if (i) s += Math.hypot(p.x - PATH[i - 1].x, p.z - PATH[i - 1].z);
    p.s = s;
  });
})();
const PATH_LEN = PATH[PATH.length - 1].s;
function pathAt(s: number) {
  s = clamp(s, 0, PATH_LEN - 0.01);
  let lo = 0;
  let hi = PATH.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (PATH[m].s < s) lo = m;
    else hi = m;
  }
  const a = PATH[lo];
  const b = PATH[hi];
  const p = (s - a.s) / (b.s - a.s || 1);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: lerp(a.x, b.x, p), z: lerp(a.z, b.z, p), fx: dx / l, fz: dz / l };
}

/* ---------------- cart model (local: x forward, y up, z = cart's right) ---------------- */
interface DecalStroke {
  pts: V3[];
  closed?: number;
  w: number;
  op?: number;
}
interface Wheel {
  x: number;
  z: number;
  front?: number;
}
interface Prism {
  name?: string;
  prof: V2[];
  U: V3;
  V: V3;
  W: V3;
  O: V3;
  w0: number;
  w1: number;
  crease: boolean[];
  normals2: V2[];
  decals?: Record<string, () => DecalStroke[]>;
  wheel?: Wheel;
  outerCap?: string;
  _E?: Edge[] | null;
}
interface PrismInput {
  name?: string;
  prof: V2[];
  U: V3;
  V: V3;
  W: V3;
  O?: V3;
  w0: number;
  w1: number;
  crease?: number;
  wheel?: Wheel;
  outerCap?: string;
}
interface Face {
  pts: V3[];
  n: V3;
  c: V3;
  key: string;
  v?: boolean;
  depth: number;
  edges: V3[][];
  obj?: Prism;
  decal?: () => DecalStroke[];
  ord: number;
  free?: undefined;
}
type Edge = [Face, Face, V3, V3];

// prism: 2D profile (u,v) mapped as O + u*U + v*V, extruded along W for w in [w0,w1]
function prism(o: PrismInput): Prism {
  const prof = o.prof;
  const n = prof.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = prof[i];
    const b = prof[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sgn = area > 0 ? 1 : -1;
  const normals2 = prof.map((a, i) => {
    const b = prof[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [(sgn * dy) / l, (-sgn * dx) / l];
  });
  const th = ((o.crease ?? 28) * Math.PI) / 180;
  const crease = prof.map((_, k) => {
    const a = normals2[(k - 1 + n) % n];
    const b = normals2[k];
    return Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)) > th;
  });
  return { ...o, O: o.O || [0, 0, 0], normals2, crease };
}
function circle(r: number, n: number, cx = 0, cy = 0): V2[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}
function roundRect(x0: number, y0: number, x1: number, y1: number, r: number, k = 4): V2[] {
  const pts: V2[] = [];
  const c = [
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180],
    [x1 - r, y0 + r, 270],
  ];
  c.forEach(([cx, cy, a0]) => {
    for (let i = 0; i <= k; i++) {
      const a = ((a0 + (90 * i) / k) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  });
  return pts;
}
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<PrismInput> = {}) =>
  prism({
    prof: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
    U: [1, 0, 0],
    V: [0, 1, 0],
    W: [0, 0, 1],
    w0: z0,
    w1: z1,
    ...extra,
  });

const arch = (cx: number, r: number, from: number, to: number, steps = 12): V2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = lerp(from, to, i / steps);
    return [cx + r * Math.cos(a), 0.3 + r * Math.sin(a)];
  });
const BODY_PROF: V2[] = [
  [-1.15, 0.3],
  ...arch(-0.78, 0.34, Math.PI, 0),
  ...arch(0.8, 0.35, Math.PI, 0),
  [1.19, 0.3], [1.23, 0.4], [1.22, 0.58], [1.17, 0.72], [1.06, 0.82], [0.86, 0.865], [0.62, 0.865], [0.5, 0.8],
  [0.38, 0.48], [0.3, 0.41], [-0.33, 0.41], [-0.36, 0.7], [-0.41, 0.765], [-1.09, 0.765], [-1.15, 0.7],
];
const WR = 0.28;
const WHEELS: Wheel[] = [
  { x: 0.8, z: 0.52, front: 1 },
  { x: 0.8, z: -0.52, front: 1 },
  { x: -0.78, z: 0.52 },
  { x: -0.78, z: -0.52 },
];

/* wheel rim decal, in the outer cap plane; uses module spin + blur */
let SPIN = 0;
let BLUR = 0;
function wheelDecal(w: Wheel, z: number): DecalStroke[] {
  const out: DecalStroke[] = [];
  const C = (r: number, a: number): V3 => [w.x + r * Math.cos(a), WR + r * Math.sin(a), z];
  const ring = (r: number, ww: number, n = 28) =>
    out.push({ pts: Array.from({ length: n }, (_, i) => C(r, (i / n) * Math.PI * 2)), closed: 1, w: ww });
  ring(0.235, 0.45);
  ring(0.185, 0.8);
  ring(0.165, 0.5);
  ring(0.055, 0.7);
  ring(0.03, 0.4, 14);
  const ghosts = w.front && BLUR > 0.05 ? 5 : 1;
  for (let g = 0; g < ghosts; g++) {
    const off = -g * 0.11 * BLUR;
    const op = g ? 0.55 - g * 0.09 : 1;
    for (let s = 0; s < 6; s++) {
      const a = SPIN + off + (s * Math.PI) / 3;
      out.push({ pts: [C(0.06, a - 0.16), C(0.165, a - 0.07)], w: 0.6, op });
      out.push({ pts: [C(0.06, a + 0.16), C(0.165, a + 0.07)], w: 0.6, op });
      if (!g) out.push({ pts: [C(0.035, a + Math.PI / 6), C(0.042, a + Math.PI / 6)], w: 0.9 });
    }
  }
  for (let k = 0; k < 18; k++) {
    const a = SPIN + (k / 18) * Math.PI * 2;
    out.push({ pts: [C(0.255, a), C(0.275, a)], w: 0.35, op: BLUR > 0.3 ? 0.3 : 1 });
  }
  return out;
}

const MODEL: Prism[] = [];
const FREE: DecalStroke[] = [];
(() => {
  const body = prism({ name: 'body', prof: BODY_PROF, U: [1, 0, 0], V: [0, 1, 0], W: [0, 0, 1], w0: -0.565, w1: 0.565 });
  MODEL.push(body);
  const stripIdx = (x: number, y: number) => {
    let best = 0;
    let bd = 1e9;
    BODY_PROF.forEach((a, i) => {
      const b = BODY_PROF[(i + 1) % BODY_PROF.length];
      const d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const iLamp = stripIdx(1.195, 0.65);
  const iGrille = stripIdx(1.225, 0.49);
  const iHood = stripIdx(0.96, 0.84);
  const decals: Record<string, () => DecalStroke[]> = {};
  decals['s' + iLamp] = () => {
    const a = BODY_PROF[iLamp];
    const b = BODY_PROF[iLamp + 1];
    const out: DecalStroke[] = [];
    const at = (t: number, z: number, o = 0.012): V3 => {
      const n = body.normals2[iLamp];
      return [lerp(a[0], b[0], t) + n[0] * o, lerp(a[1], b[1], t) + n[1] * o, z];
    };
    for (const zc of [-0.36, 0.36]) {
      for (const k of [1, 0.62]) {
        out.push({
          pts: Array.from({ length: 18 }, (_, i) => {
            const q = (i / 18) * Math.PI * 2;
            return at(0.5 + 0.36 * k * Math.sin(q), zc + 0.13 * k * Math.cos(q));
          }),
          closed: 1,
          w: k === 1 ? 0.75 : 0.45,
        });
      }
    }
    out.push({
      pts: Array.from({ length: 14 }, (_, i) => {
        const q = (i / 14) * Math.PI * 2;
        return at(0.5 + 0.22 * Math.sin(q), 0.065 * Math.cos(q));
      }),
      closed: 1,
      w: 0.5,
    });
    return out;
  };
  decals['s' + iGrille] = () => {
    const a = BODY_PROF[iGrille];
    const b = BODY_PROF[iGrille + 1];
    const n = body.normals2[iGrille];
    const at = (t: number, z: number): V3 => [lerp(a[0], b[0], t) + n[0] * 0.01, lerp(a[1], b[1], t) + n[1] * 0.01, z];
    const out: DecalStroke[] = [{ pts: [at(0.22, -0.3), at(0.22, 0.3), at(0.78, 0.3), at(0.78, -0.3)], closed: 1, w: 0.6 }];
    for (const t of [0.4, 0.6]) out.push({ pts: [at(t, -0.27), at(t, 0.27)], w: 0.4 });
    return out;
  };
  decals['s' + iHood] = () => {
    const a = BODY_PROF[iHood];
    const b = BODY_PROF[iHood + 1];
    return [-0.22, 0.22].map((z) => ({
      pts: [
        [a[0] - 0.02, a[1] + 0.006, z],
        [b[0] + 0.04, b[1] + 0.006, z * 1.15],
      ],
      w: 0.4,
    }));
  };
  const sideDecal = (z: number) => (): DecalStroke[] => [
    { pts: [[-1.09, 0.62, z], [-0.45, 0.62, z], [-0.42, 0.66, z]], w: 0.45 },
    { pts: [[0.42, 0.56, z], [0.52, 0.74, z], [0.64, 0.8, z], [1.04, 0.76, z]], w: 0.45 },
  ];
  decals.c1 = sideDecal(0.567);
  decals.c0 = sideDecal(-0.567);
  body.decals = decals;

  MODEL.push(box(1.2, 1.31, 0.25, 0.37, -0.6, 0.6, { name: 'bumper' }));
  MODEL.push(box(-0.98, -0.34, 0.765, 0.88, -0.52, 0.52, { name: 'cushion', prof: roundRect(-0.98, 0.765, -0.34, 0.885, 0.04, 3) }));
  MODEL.push(
    prism({
      name: 'backrest',
      prof: [[-1.0, 0.86], [-0.89, 0.86], [-0.83, 1.24], [-0.85, 1.31], [-0.92, 1.33], [-0.97, 1.29]],
      U: [1, 0, 0], V: [0, 1, 0], W: [0, 0, 1], w0: -0.5, w1: 0.5, crease: 40,
    })
  );
  MODEL.push(box(-1.36, -1.13, 0.7, 0.98, -0.46, 0.46, { name: 'basket' }));
  MODEL.push(
    prism({
      name: 'dash',
      prof: [[0.46, 0.8], [0.62, 0.86], [0.58, 0.97], [0.45, 0.99]],
      U: [1, 0, 0], V: [0, 1, 0], W: [0, 0, 1], w0: -0.53, w1: 0.53,
    })
  );
  MODEL.push(prism({ name: 'roof', prof: roundRect(-1.22, -0.64, 0.98, 0.64, 0.12, 4), U: [1, 0, 0], V: [0, 0, 1], W: [0, 1, 0], w0: 1.8, w1: 1.89, crease: 50 }));
  MODEL.push(prism({ name: 'roofLip', prof: roundRect(-1.16, -0.6, 0.92, 0.6, 0.1, 4), U: [1, 0, 0], V: [0, 0, 1], W: [0, 1, 0], w0: 1.76, w1: 1.8, crease: 50 }));
  const post = (b: V3, t: V3, name: string) =>
    prism({ name, prof: [[-0.025, -0.025], [0.025, -0.025], [0.025, 0.025], [-0.025, 0.025]], O: b, U: [1, 0, 0], V: [0, 0, 1], W: sub(t, b), w0: 0, w1: 1 });
  for (const z of [-0.53, 0.53]) {
    MODEL.push(post([0.56, 0.95, z], [0.76, 1.77, z], 'fpost'));
    MODEL.push(post([-0.96, 0.8, z], [-1.0, 1.77, z], 'rpost'));
  }
  WHEELS.forEach((w, i) => {
    const outer = Math.sign(w.z);
    const zi = w.z - outer * 0.1;
    const zo = w.z + outer * 0.1;
    const p = prism({
      name: 'wheel' + i, prof: circle(WR, 44), O: [w.x, WR, 0], U: [1, 0, 0], V: [0, 1, 0], W: [0, 0, 1],
      w0: Math.min(zi, zo), w1: Math.max(zi, zo), crease: 40, wheel: w, outerCap: outer > 0 ? 'c1' : 'c0',
    });
    p.decals = { [p.outerCap as string]: () => wheelDecal(w, zo + outer * 0.004) };
    MODEL.push(p);
  });

  // free strokes (local coords): seat frame, windshield, steering
  for (const z of [-0.5, 0.5]) FREE.push({ pts: [[-0.97, 0.88, z], [-0.96, 1.03, z], [-0.6, 1.04, z], [-0.52, 0.88, z]], w: 0.8 });
  FREE.push({ pts: [[0.6, 1.0, -0.5], [0.6, 1.0, 0.5], [0.75, 1.74, 0.5], [0.75, 1.74, -0.5]], closed: 1, w: 0.6 });
  FREE.push({ pts: [[0.675, 1.37, -0.5], [0.675, 1.37, 0.5]], w: 0.45 });
  FREE.push({ pts: [[0.66, 1.52, 0.18], [0.7, 1.66, 0.3]], w: 0.35 }, { pts: [[0.63, 1.18, 0.25], [0.655, 1.3, 0.33]], w: 0.35 });
  const SC: V3 = [0.3, 1.08, -0.25];
  const SN = norm([-0.58, 0.81, 0]);
  const SA: V3 = [0, 0, 1];
  const SB = cross(SN, SA);
  FREE.push({ pts: [[0.52, 0.86, -0.25], SC], w: 0.7 });
  for (const r of [0.165, 0.14]) {
    FREE.push({
      pts: Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return add(SC, add(mul(SA, r * Math.cos(a)), mul(SB, r * Math.sin(a))));
      }),
      closed: 1,
      w: r > 0.15 ? 0.75 : 0.4,
    });
  }
  FREE.push({ pts: [add(SC, mul(SA, -0.14)), add(SC, mul(SA, 0.14))], w: 0.5 });
})();

/* ---------------- render cart ---------------- */
interface CartXf {
  X: number;
  Z: number;
  fx: number;
  fz: number;
}
function renderCart(cartG: SVGGElement, T: CartXf, lw: number) {
  const F: V3 = [T.fx, 0, T.fz];
  const R: V3 = [-T.fz, 0, T.fx];
  const toW = (l: V3): V3 => [T.X + l[0] * F[0] + l[2] * R[0], l[1], T.Z + l[0] * F[2] + l[2] * R[2]];
  const dirW = (l: V3): V3 => [l[0] * F[0] + l[2] * R[0], l[1], l[0] * F[2] + l[2] * R[2]];
  const faces: Face[] = [];
  const vis = (nW: V3, cW: V3) => dot(nW, sub(cW, cam.pos)) < 0;
  const cen = (a: V3[]) => mul(a.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / a.length);
  for (const o of MODEL) {
    const n = o.prof.length;
    const pt = (u: number, v: number, w: number) => add(add(add(o.O, mul(o.U, u)), mul(o.V, v)), mul(o.W, w));
    const L0 = o.prof.map(([u, v]) => toW(pt(u, v, o.w0)));
    const L1 = o.prof.map(([u, v]) => toW(pt(u, v, o.w1)));
    const P0 = L0.map(P);
    const P1 = L1.map(P);
    if (P0.some((p) => !p) || P1.some((p) => !p)) {
      o._E = null;
      continue;
    }
    const p0 = P0 as V3[];
    const p1 = P1 as V3[];
    const Wd = norm(dirW(o.W));
    const mk = (pts: V3[], nrm: V3, c: V3, key: string): Face => ({ pts, n: nrm, c, key, depth: 0, edges: [], ord: 0 });
    const c0 = mk(p0, mul(Wd, -1), cen(L0), 'c0');
    const c1 = mk(p1, Wd, cen(L1), 'c1');
    const strips: Face[] = [];
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      const n2 = o.normals2[k];
      const nW = norm(add(dirW(mul(o.U, n2[0])), dirW(mul(o.V, n2[1]))));
      strips.push(mk([p0[k], p0[k2], p1[k2], p1[k]], nW, cen([L0[k], L0[k2], L1[k2], L1[k]]), 's' + k));
    }
    const all = [c0, c1, ...strips];
    all.forEach((f) => {
      f.v = vis(f.n, f.c);
      f.depth = len(sub(f.c, cam.pos));
      f.obj = o;
      f.decal = o.decals && o.decals[f.key];
    });
    const E: Edge[] = [];
    for (let k = 0; k < n; k++) {
      const a = strips[(k - 1 + n) % n];
      const b = strips[k];
      if ((a.v || b.v) && (o.crease[k] || a.v !== b.v)) E.push([a, b, p0[k], p1[k]]);
      const k2 = (k + 1) % n;
      E.push([c0, b, p0[k], p0[k2]]);
      E.push([c1, b, p1[k], p1[k2]]);
    }
    o._E = E;
    faces.push(...all.filter((f) => f.v));
  }
  interface FreeItem {
    free: 1;
    d: string;
    w: number;
    depth: number;
    ord: number;
  }
  const frees: FreeItem[] = [];
  for (const fr of FREE) {
    const Wp = fr.pts.map(toW);
    if (Wp.some((q) => !P(q))) continue;
    frees.push({ free: 1, d: polyline3(Wp, fr.closed), w: fr.w, depth: len(sub(cen(Wp), cam.pos)) - 0.05, ord: 0 });
  }
  const items: Array<Face | FreeItem> = [...faces, ...frees].sort((a, b) => b.depth - a.depth);
  items.forEach((f, i) => (f.ord = i));
  for (const o of MODEL) {
    if (!o._E) continue;
    for (const [a, b, p, q] of o._E) {
      if (!a.v && !b.v) continue;
      const host = a.v && (!b.v || a.ord > b.ord) ? a : b;
      host.edges.push([p, q]);
    }
    o._E = null;
  }
  let svg = '';
  for (const f of items) {
    if ('free' in f && f.free) {
      svg += `<path d="${f.d}" fill="none" stroke="${INK}" stroke-width="${f1(lw * f.w * 1.1)}"/>`;
      continue;
    }
    const face = f as Face;
    svg += `<path d="${pathD(face.pts, true)}" fill="#fff" stroke="#fff" stroke-width=".7"/>`;
    if (face.edges.length)
      svg += `<path d="${face.edges.map(([p, q]) => `M${f1(p[0])},${f1(p[1])}L${f1(q[0])},${f1(q[1])}`).join('')}" fill="none" stroke="${INK}" stroke-width="${f1(lw)}"/>`;
    if (face.decal)
      for (const dc of face.decal()) {
        const d = polyline3(dc.pts.map(toW), dc.closed);
        if (d)
          svg += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${f1(lw * dc.w)}"${dc.op && dc.op < 1 ? ` opacity="${dc.op.toFixed(2)}"` : ''}/>`;
      }
  }
  cartG.innerHTML = svg;
  const bb = [1e9, 1e9, -1e9, -1e9];
  for (const f of faces)
    for (const p of f.pts) {
      bb[0] = Math.min(bb[0], p[0]);
      bb[1] = Math.min(bb[1], p[1]);
      bb[2] = Math.max(bb[2], p[0]);
      bb[3] = Math.max(bb[3], p[1]);
    }
  return { bb };
}

/* ---------------- background ---------------- */
function scallop(cx: number, cy: number, rx: number, ry: number, n: number, R: () => number, flatBottom = 0.75) {
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const j = 0.85 + R() * 0.3;
    let y = Math.sin(a) * ry * j;
    if (y > ry * flatBottom) y = ry * flatBottom + (y - ry * flatBottom) * 0.3;
    pts.push([cx + Math.cos(a) * rx * j, cy + y]);
  }
  let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const ox = mx - cx;
    const oy = my - cy;
    const l = Math.hypot(ox, oy) || 1;
    const bulge = Math.hypot(b[0] - a[0], b[1] - a[1]) * (0.42 + R() * 0.25);
    d += `Q${f1(mx + (ox / l) * bulge)},${f1(my + (oy / l) * bulge)} ${f1(b[0])},${f1(b[1])}`;
  }
  return d + 'Z';
}
function tree(X: number, Z: number, h: number, seed: number, lwBase: number) {
  const base = P([X, 0, Z]);
  if (!base) return '';
  const s = cam.f / base[2];
  const R = rng(seed);
  const bx = base[0];
  const by = base[1];
  const lw = Math.max(1, lwBase * Math.min(1.6, s / 60 + 0.6));
  const cy = by - h * 0.63 * s;
  const rx = h * 0.42 * s;
  const ry = h * 0.27 * s;
  const fork = by - h * 0.33 * s;
  const tw = h * 0.04 * s;
  // trunk: flared root, slight lean, tapering into the fork
  const lean = (R() - 0.5) * tw * 1.2;
  const tr = (k: number) =>
    `M${f1(bx + k * tw * 1.9)},${f1(by)} C${f1(bx + k * tw * 0.95)},${f1(by - tw * 0.4)} ${f1(bx + k * tw * 0.72 + lean * 0.3)},${f1(lerp(by, fork, 0.3))} ${f1(bx + k * tw * 0.62 + lean * 0.6)},${f1(lerp(by, fork, 0.6))} S${f1(bx + k * tw * 0.5 + lean)},${f1(fork)} ${f1(bx + k * tw * 0.3 + lean)},${f1(fork)}`;
  let out = `<path d="${tr(-1)}${tr(1)}" stroke-width="${f1(lw)}"/>`;
  // bark marks + root flare
  out += `<path d="M${f1(bx - tw * 0.2)},${f1(lerp(by, fork, 0.5))}q${f1(tw * 0.3)},${f1(-tw * 1.5)} ${f1(tw * 0.1)},${f1(-tw * 3)}M${f1(bx + tw * 0.25)},${f1(lerp(by, fork, 0.2))}q${f1(tw * 0.2)},${f1(-tw)} ${f1(-tw * 0.05)},${f1(-tw * 2)}" stroke-width="${f1(lw * 0.5)}" opacity=".7"/>`;
  out += `<path d="M${f1(bx - tw * 1.9)},${f1(by)}q${f1(-tw * 0.8)},${f1(tw * 0.15)} ${f1(-tw * 1.6)},${f1(tw * 0.1)}M${f1(bx + tw * 1.9)},${f1(by)}q${f1(tw * 0.7)},${f1(tw * 0.2)} ${f1(tw * 1.5)},${f1(tw * 0.05)}" stroke-width="${f1(lw * 0.6)}"/>`;
  const fx = bx + lean;
  for (const [dx, dy] of [[-0.55, -0.9], [0.05, -1.1], [0.6, -0.85], [-0.25, -0.95]]) {
    out += `<path d="M${f1(fx)},${f1(fork)} Q${f1(fx + dx * rx * 0.3)},${f1(fork - ry * 0.5)} ${f1(fx + dx * rx * 0.75)},${f1(cy + ry * (-dy - 0.7) * 0.6)}" stroke-width="${f1(lw * 0.85)}"/>`;
  }
  out += `<path d="${scallop(fx, cy, rx, ry, 15, R)}" fill="#fff" stroke-width="${f1(lw * 1.1)}"/>`;
  for (let i = 0; i < 6; i++) {
    const ax = fx + (R() - 0.5) * rx * 1.2;
    const ay = cy + (R() - 0.3) * ry * 0.9;
    const r = rx * (0.12 + R() * 0.1);
    out += `<path d="M${f1(ax - r)},${f1(ay)} Q${f1(ax)},${f1(ay - r * 0.9)} ${f1(ax + r)},${f1(ay)}" stroke-width="${f1(lw * 0.55)}" opacity=".8"/>`;
  }
  return out;
}
function bush(X: number, Z: number, w: number, seed: number, lwBase: number) {
  const b = P([X, 0, Z]);
  if (!b) return '';
  const s = cam.f / b[2];
  const R = rng(seed);
  return `<path d="${scallop(b[0], b[1] - w * 0.22 * s, w * 0.5 * s, w * 0.24 * s, 7, R, 0.6)}" fill="#fff" stroke-width="${f1(lwBase * 0.8)}"/>`;
}
function building(lwBase: number) {
  const x0 = -4, x1 = 60, z0 = 44, z1 = 34, h = 4.4;
  const at = (t: number, y: number, o = 0): V3 => [lerp(x0, x1, t), y, lerp(z0, z1, t) - o];
  let out = '';
  const face = [at(0, 0), at(1, 0), at(1, h), at(0, h)];
  out += `<path d="${polyline3(face, 1)}" fill="#fff" stroke-width="${f1(lwBase)}"/>`;
  out += `<path d="${polyline3([at(0, h + 0.35, 0.6), at(1, h + 0.35, 0.6)])}${polyline3([at(0, h, 0.6), at(1, h, 0.6)])}" stroke-width="${f1(lwBase * 0.9)}"/>`;
  out += `<path d="${polyline3([at(0, h + 0.35, 0.6), at(0, h, 0.6)])}" stroke-width="${f1(lwBase * 0.7)}"/>`;
  let d = '';
  for (let t = 0; t <= 1.0001; t += 1 / 20) d += polyline3([at(t, 0), at(t, h)]);
  out += `<path d="${d}" stroke-width="${f1(lwBase * 0.5)}"/>`;
  out += `<path d="${polyline3([at(0, 1.0), at(1, 1.0)])}${polyline3([at(0, 3.4), at(1, 3.4)])}" stroke-width="${f1(lwBase * 0.45)}"/>`;
  return out;
}
function road(lwBase: number) {
  const edge = (off: number) => {
    const pts: V3[] = [];
    for (let i = 0; i < PATH.length; i += 3) {
      const a = PATH[i];
      const b = PATH[Math.min(i + 1, PATH.length - 1)];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      pts.push([a.x + (-dz / l) * off, 0, a.z + (dx / l) * off]);
    }
    return pts;
  };
  let out = '';
  for (const [off, w] of [[2.3, 1], [2.75, 0.8], [-2.3, 1]]) {
    const pts = edge(off);
    const far = pts[0];
    const next = pts[3];
    pts.unshift(add(far, mul(norm(sub(far, next)), 40)));
    out += `<path d="${polyline3(pts)}" stroke-width="${f1(lwBase * 1.15 * w)}"/>`;
  }
  return out;
}
function horizon(lwBase: number) {
  const a = P([-400, 0, 300]);
  const b = P([400, 0, 300]);
  if (!a || !b) return '';
  return `<path d="M${f1(a[0] - 2000)},${f1(a[1] + ((a[1] - b[1]) * 2000) / (b[0] - a[0]))}L${f1(b[0] + 2000)},${f1(b[1] + ((b[1] - a[1]) * 2000) / (b[0] - a[0]))}" stroke-width="${f1(lwBase * 0.9)}"/>`;
}
function grass(lwBase: number) {
  const R = rng(7);
  let d = '';
  for (let i = 0; i < 40; i++) {
    const X = -16 + R() * 13;
    const Z = 5 + R() * 26;
    const p = P([X, 0, Z]);
    if (!p) continue;
    const s = (cam.f / p[2]) * 0.12;
    d += `M${f1(p[0])},${f1(p[1])}l${f1(-s * 0.3)},${f1(-s)}M${f1(p[0] + s * 0.25)},${f1(p[1])}l${f1(s * 0.15)},${f1(-s * 0.8)}`;
  }
  return `<path d="${d}" stroke-width="${f1(lwBase * 0.5)}" opacity=".7"/>`;
}

/* ---------------- timeline ---------------- */
const SH = SCENE_SHOTS;
/** Camera dolly from the wide shot onto the near-side front wheel (no hard cut). */
const DOLLY_IN: [number, number] = [SH.B[0], SH.B[0] + 1.3];
/** Camera eases back out to the wide shot before the cart drives off. */
const DOLLY_OUT: [number, number] = [SH.C[0], SH.C[0] + 0.9];
/** Cart starts rolling again once the camera is almost back out. */
const EXIT_START = SH.C[0] + 0.6;
/** Rim hold before the wheel starts spinning (seconds after shot B starts, incl. the dolly). */
const SPIN_START = 1.9;
const S_STOP = (() => {
  const q = PATH.find((p) => p.z < 6.3);
  return q ? q.s : PATH_LEN * 0.8;
})();
/** Exit target: far enough along the road that the cart is fully out of frame on the right. */
const S_EXIT = (() => {
  const q = PATH.find((p) => p.x > 9.5);
  return q ? q.s : PATH_LEN;
})();
const camWide = () => makeCam([0, 1.6, 0], [0, 1.6, 1]);
/** Wheel spin speed in rad/s (~1.7 rev/s): readable spokes with a light blur. */
const W_MAX = 11;
const W_RAMP = 1.1;
/** Near-side (camera-facing) front wheel in cart-local coords. */
const NEAR_FRONT_WHEEL: V3 = [0.8, WR, -0.52];
let lastSpinAngle = 0;

interface SceneState {
  shot: ShotName;
  s: number;
  spin: number;
  draw?: number;
  blur?: number;
  /** 0 = wide camera, 1 = rim close-up camera */
  dolly: number;
  push: number;
  launch?: number;
}
function state(t: number, spinTime?: number): SceneState {
  const dollyIn = eio(seg(t, DOLLY_IN[0], DOLLY_IN[1]));
  const dollyOut = 1 - eio(seg(t, DOLLY_OUT[0], DOLLY_OUT[1]));
  const dolly = t < SH.C[0] ? dollyIn : dollyOut;
  const push = eio(seg(t, DOLLY_IN[1], SH.C[0]));
  if (t < SH.B[0]) {
    const p = seg(t, 0.5, SH.A[1] - 0.3);
    const s = S_STOP * (1 - Math.pow(1 - p, 2.4));
    return { shot: 'A', s, draw: seg(t, 0, 1.6), spin: s / WR, dolly: 0, push: 0 };
  }
  if (t < SH.C[0]) {
    const tb = spinTime ?? t - SH.B[0];
    let ang = 0;
    let w = 0;
    if (tb > SPIN_START) {
      const u = tb - SPIN_START;
      ang = u < W_RAMP ? (W_MAX * u * u) / (2 * W_RAMP) : W_MAX * (W_RAMP / 2 + (u - W_RAMP));
      w = W_MAX * clamp(u / W_RAMP);
    }
    const spin = S_STOP / WR + ang;
    lastSpinAngle = spin;
    return { shot: 'B', s: S_STOP, spin, blur: w / W_MAX, dolly, push };
  }
  // Wind the spin down while the camera pulls back, then roll away gently.
  const wd = seg(t, SH.C[0], EXIT_START);
  const windDown = W_MAX * (EXIT_START - SH.C[0]) * (wd - (wd * wd) / 2);
  const q = seg(t, EXIT_START, SH.D[0]);
  const launch = Math.pow(q, 1.7);
  const s = lerp(S_STOP, S_EXIT, launch);
  return {
    shot: t < SH.D[0] ? 'C' : 'D',
    s,
    spin: lastSpinAngle + windDown + (s - S_STOP) / WR,
    blur: (1 - wd) * (lastSpinAngle > S_STOP / WR ? 1 : 0),
    dolly,
    push: 1,
    launch,
  };
}

function speedLines(bb: number[], alpha: number, ink: number) {
  const R = rng(99);
  let d = '';
  for (let i = 0; i < 9; i++) {
    const y = lerp(bb[1] + (bb[3] - bb[1]) * 0.15, bb[3] - (bb[3] - bb[1]) * 0.05, R());
    const L = (bb[2] - bb[0]) * (0.6 + R() * 0.9);
    const x1 = bb[0] + (bb[2] - bb[0]) * (0.1 + R() * 0.2);
    d += `M${f1(x1 - L)},${f1(y)}L${f1(x1)},${f1(y + (R() - 0.5) * 6)}`;
  }
  return `<path d="${d}" stroke-width="${f1(1.6 * ink)}" opacity="${alpha.toFixed(2)}"/>`;
}

/**
 * Creates a scene bound to four SVG <g> layers. Call `render(t)` with scene time
 * in seconds (0 … SCENE_DURATION). Returns the current shot name.
 */
export function createStrokeCartScene(layers: StrokeCartLayers, opts: { inkScale?: number } = {}) {
  const ink = opts.inkScale ?? 1;
  const { bg: bgG, fx: fxG, cart: cartG, fx2: fx2G } = layers;
  let lastBB: number[] | null = null;
  let bgKey = '';

  const lineWidthFor = (Zd: number) => clamp(0.7 + (cam.f / Zd) * 0.012, 1, 4.6) * ink;

  function renderBG(drawP: number) {
    const lw = 2.1 * ink;
    // Only rebuild when the camera moved or the draw-on is still running.
    const key = `${cam.pos.map((v) => v.toFixed(3)).join()}|${cam.fwd.map((v) => v.toFixed(4)).join()}|${cam.cx.toFixed(1)},${cam.cy.toFixed(1)}|${drawP >= 1 ? 1 : drawP.toFixed(3)}`;
    if (key === bgKey) return;
    bgKey = key;
    let s = horizon(lw);
    s += building(lw);
    s += bush(6, 33, 3.2, 3, lw) + bush(9.5, 32, 2.6, 4, lw) + bush(-14, 30, 2.4, 5, lw) + bush(15, 23, 2.2, 6, lw);
    s += road(lw);
    s += grass(lw);
    s += tree(-3.2, 52, 7, 11, lw) + tree(9.5, 21, 8.5, 22, lw) + tree(-7.6, 11.5, 8.2, 33, lw) + tree(-19, 40, 7, 44, lw);
    bgG.innerHTML = s;
    if (drawP >= 1) return;
    const els = bgG.querySelectorAll('path');
    els.forEach((el, i) => {
      el.setAttribute('pathLength', '1');
      el.setAttribute('stroke-dasharray', '1 1');
      const p = clamp(drawP * 1.6 - (i / els.length) * 0.6);
      el.setAttribute('stroke-dashoffset', (1 - p).toFixed(3));
      if (el.getAttribute('fill') === '#fff') el.setAttribute('fill-opacity', p.toFixed(2));
    });
  }

  function render(tIn: number, ro: RenderOptions = {}): ShotName {
    const t = clamp(tIn, 0, SCENE_DURATION);
    const st = state(t, ro.spinTime);
    const pa = pathAt(Math.min(st.s, PATH_LEN - 0.02));
    const T: CartXf = { X: pa.x, Z: pa.z, fx: pa.fx, fz: pa.fz };
    SPIN = -st.spin;
    BLUR = st.blur || 0;
    fxG.innerHTML = '';
    fx2G.innerHTML = '';

    const F: V3 = [T.fx, 0, T.fz];
    const R: V3 = [-T.fz, 0, T.fx];
    const toW = (l: V3): V3 => [T.X + l[0] * F[0] + l[2] * R[0], l[1], T.Z + l[0] * F[2] + l[2] * R[2]];
    const Wc = toW(NEAR_FRONT_WHEEL);

    // Continuous camera: blend the wide eye-level camera into the rim close-up.
    const wide = camWide();
    const camPos = (): [V3, V3] => {
      const dist = lerp(1.45, 1.08, st.push);
      // Camera stands on the side facing the wide camera, a little ahead of the wheel,
      // so the cart keeps facing right just like in the wide shot.
      const pos = add(add(add(Wc, mul(R, -dist)), mul(F, (0.62 * dist) / 1.45)), [0, 0.06, 0]);
      const target = add(add(Wc, mul(F, 0.18)), [0, 0.07, 0]);
      return [pos, target];
    };
    if (st.dolly > 0) {
      const [cp, ct] = camPos();
      const wideTarget = add(wide.pos, wide.fwd);
      const k = st.dolly;
      // Arc the dolly slightly so the move reads as a camera glide, not a zoom.
      const pos = add([lerp(wide.pos[0], cp[0], k), lerp(wide.pos[1], cp[1], k), lerp(wide.pos[2], cp[2], k)], [0, Math.sin(k * Math.PI) * 0.25, 0]);
      const target: V3 = [lerp(wideTarget[0], ct[0], k), lerp(wideTarget[1], ct[1], k), lerp(wideTarget[2], ct[2], k)];
      cam = makeCam(pos, target);
    } else cam = wide;

    const tt = ro.spinTime ?? t;
    if (BLUR > 0.2 && st.dolly > 0.6) {
      cam.cx += (Math.sin(tt * 91) + Math.sin(tt * 57)) * 1.1 * BLUR;
      cam.cy += Math.cos(tt * 77) * 1.0 * BLUR;
    }

    renderBG(st.draw ?? 1);
    const lw = lineWidthFor(len(sub([T.X, 0.6, T.Z], cam.pos)));
    cartG.setAttribute('opacity', (st.shot === 'A' ? clamp(t / 0.9) : 1).toFixed(2));
    const r = renderCart(cartG, T, lw);

    if (BLUR > 0.05 && st.dolly > 0.3) {
      // Motion arcs around the tire and dust kicked back from the contact patch.
      const zO = NEAR_FRONT_WHEEL[2] - 0.105;
      const C = (rad: number, a: number): V3 => toW([NEAR_FRONT_WHEEL[0] + rad * Math.cos(a), WR + rad * Math.sin(a), zO]);
      let d = '';
      for (let k = 0; k < 5; k++) {
        const a0 = -st.spin * 0.9 + k * 1.27;
        const rad = 0.3 + (k % 3) * 0.025;
        const arc = 0.45 + 0.35 * BLUR;
        d += polyline3(Array.from({ length: 12 }, (_, i) => C(rad, a0 - (i / 11) * arc)));
      }
      fx2G.innerHTML = `<path d="${d}" stroke-width="${f1(lw * 0.6)}" opacity="${(0.3 + 0.5 * BLUR).toFixed(2)}"/>`;
      const Rr = rng(Math.floor(tt * 10));
      let dd = '';
      const contact: V3 = [Wc[0], 0.01, Wc[2]];
      for (let i = 0; i < 12; i++) {
        const back = 0.25 + Rr() * 0.8;
        const side = (Rr() - 0.5) * 0.5;
        const up = Rr() * 0.2 * BLUR;
        const a = add(contact, add(mul(F, -(0.15 + Rr() * 0.2)), mul(R, side * 0.3)));
        const b = add(add(contact, add(mul(F, -back), mul(R, side))), [0, up, 0]);
        const pa2 = P(a);
        const pb = P(b);
        if (pa2 && pb)
          dd += `M${f1(pa2[0])},${f1(pa2[1])}Q${f1((pa2[0] + pb[0]) / 2)},${f1(Math.min(pa2[1], pb[1]) - 8 * BLUR)} ${f1(pb[0])},${f1(pb[1])}`;
      }
      fxG.innerHTML = `<path d="${dd}" stroke-width="${f1(lw * 0.5)}" opacity="${(0.2 + 0.55 * BLUR).toFixed(2)}"/>`;
    }

    if (st.shot === 'C' || st.shot === 'D') {
      if (r.bb[2] > r.bb[0] && r.bb[0] < SCENE_VIEWBOX.w) lastBB = r.bb;
      const alpha = st.shot === 'C' ? clamp((st.launch ?? 0) * 1.6) * 0.6 : 0.6 * (1 - seg(t, SH.D[0], SH.D[0] + 1.0));
      if (lastBB && alpha > 0.01) {
        const drift = st.shot === 'D' ? (t - SH.D[0]) * 500 : 0;
        const bb = [lastBB[0] + drift, lastBB[1], lastBB[2] + drift, lastBB[3]];
        fxG.innerHTML += speedLines(bb, alpha, ink);
      }
    } else lastBB = null;
    return st.shot;
  }

  return { render };
}
