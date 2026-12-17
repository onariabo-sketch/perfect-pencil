/**
 * 3D drawing mannequins: posable figures drawn on the «Muñecos» layer as a
 * reference to draw over. Each figure has a body (height, weight, somatotype,
 * bone frame and silhouette), a pose (a turn per joint) and a place on the
 * page (position, size, turn and tilt).
 *
 * The body is built from ellipsoids around a skeleton, and drawn with a
 * parallel (orthographic) projection: an ellipsoid always looks like an
 * ellipse, so a figure is a depth-sorted list of shaded ellipses. Our own
 * code and proportions (from published average body proportions), no library.
 */

// ---------- Body ----------

/** Body type (somatotype): slim and long, muscular, or rounded. */
export type Somatotype = 'ecto' | 'meso' | 'endo';
export const SOMATOTYPES: readonly Somatotype[] = ['ecto', 'meso', 'endo'];

/** Bone frame (bone structure): fine, medium or broad. */
export type BoneFrame = 'small' | 'medium' | 'large';
export const BONE_FRAMES: readonly BoneFrame[] = ['small', 'medium', 'large'];

/** Silhouette: even, broad shoulders (V) or broad hips (A). */
export type Silhouette = 'neutral' | 'shoulders' | 'hips';
export const SILHOUETTES: readonly Silhouette[] = ['neutral', 'shoulders', 'hips'];

export const MIN_HEIGHT = 60;
export const MAX_HEIGHT = 220;
/** Weight limits come from the height, as a body mass index (kg/m²). */
export const MIN_BMI = 13;
export const MAX_BMI = 48;
export const MAX_FIGURES = 12;

export const weightRange = (height: number): [number, number] => {
  const m = height / 100;
  return [Math.ceil(MIN_BMI * m * m), Math.floor(MAX_BMI * m * m)];
};

// ---------- Skeleton ----------

export const JOINTS = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'lShoulder',
  'lElbow',
  'lWrist',
  'rShoulder',
  'rElbow',
  'rWrist',
  'lHip',
  'lKnee',
  'lAnkle',
  'rHip',
  'rKnee',
  'rAnkle',
] as const;
export type JointId = (typeof JOINTS)[number];

const PARENT: Record<JointId, JointId | null> = {
  pelvis: null,
  spine: 'pelvis',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  lShoulder: 'chest',
  lElbow: 'lShoulder',
  lWrist: 'lElbow',
  rShoulder: 'chest',
  rElbow: 'rShoulder',
  rWrist: 'rElbow',
  lHip: 'pelvis',
  lKnee: 'lHip',
  lAnkle: 'lKnee',
  rHip: 'pelvis',
  rKnee: 'rHip',
  rAnkle: 'rKnee',
};

/** Turn of a joint in degrees: [forward/back, twist, sideways] about its X, Y and Z axes. */
export type JointTurn = [number, number, number];
export type Pose = Partial<Record<JointId, JointTurn>>;

export interface Figure {
  id: string;
  /** Height in cm. */
  height: number;
  /** Weight in kg. */
  weight: number;
  somatotype: Somatotype;
  frame: BoneFrame;
  silhouette: Silhouette;
  pose: Pose;
  /** Where the hips sit on the page, in page units. */
  x: number;
  y: number;
  /** Page units per cm. */
  scale: number;
  /** Turn round the vertical axis and tilt towards the viewer, in degrees. */
  yaw: number;
  pitch: number;
}

// ---------- 3×3 maths (row-major) ----------

type Mat = [number, number, number, number, number, number, number, number, number];
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const DEG = Math.PI / 180;
const I: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];

const mul = (a: Mat, b: Mat): Mat => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
  a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
  a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
  a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
  a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
  a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
  a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
const tr = (a: Mat): Mat => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const ap = (m: Mat, v: Vec3): Vec3 => ({
  x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
  y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
  z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
});
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const rotX = (a: number): Mat => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const rotY = (a: number): Mat => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const rotZ = (a: number): Mat => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

/** Joint turn (degrees) to a rotation: Z · Y · X. */
const turnToMat = ([x, y, z]: JointTurn): Mat => mul(rotZ(z * DEG), mul(rotY(y * DEG), rotX(x * DEG)));

/** Rotation back to a joint turn in degrees (rounded to tenths). */
function matToTurn(m: Mat): JointTurn {
  const b = Math.asin(Math.max(-1, Math.min(1, -m[6])));
  let a: number;
  let c: number;
  if (Math.abs(m[6]) < 0.9999) {
    a = Math.atan2(m[7], m[8]);
    c = Math.atan2(m[3], m[0]);
  } else {
    a = Math.atan2(-m[5], m[4]);
    c = 0;
  }
  const r = (v: number) => Math.round((v / DEG) * 10) / 10 || 0;
  return [r(a), r(b), r(c)];
}

/** Rotation that turns direction u onto direction v. */
function between(u: Vec3, v: Vec3): Mat {
  const lu = Math.hypot(u.x, u.y, u.z);
  const lv = Math.hypot(v.x, v.y, v.z);
  if (lu === 0 || lv === 0) return I;
  const cx = u.y * v.z - u.z * v.y;
  const cy = u.z * v.x - u.x * v.z;
  const cz = u.x * v.y - u.y * v.x;
  const s = Math.hypot(cx, cy, cz);
  const c = (u.x * v.x + u.y * v.y + u.z * v.z) / (lu * lv);
  if (s / (lu * lv) < 1e-9) return I;
  const angle = Math.atan2(s / (lu * lv), c);
  const [x, y, z] = [cx / s, cy / s, cz / s];
  const k = 1 - Math.cos(angle);
  const sn = Math.sin(angle);
  const cs = Math.cos(angle);
  return [
    cs + x * x * k,
    x * y * k - z * sn,
    x * z * k + y * sn,
    y * x * k + z * sn,
    cs + y * y * k,
    y * z * k - x * sn,
    z * x * k - y * sn,
    z * y * k + x * sn,
    cs + z * z * k,
  ];
}

// ---------- Body measurements ----------

/** Share of the height taken by the head: about 1/5 for a small child, 1/7.5 for an adult. */
export function headShare(height: number): number {
  const t = (height - 100) / (165 - 100);
  return Math.min(0.21, Math.max(0.133, 0.2 - t * (0.2 - 0.133)));
}

interface Build {
  /** Rest positions of the joints (cm, y up, x to the figure's left, z forward), floor at y = 0. */
  rest: Record<JointId, Vec3>;
  /** Ellipsoids in a joint's frame: centre and radii along the joint's X, Y, Z. */
  parts: { joint: JointId; c: Vec3; r: Vec3; tone: number }[];
}

const FRAME: Record<BoneFrame, number> = { small: 0.88, medium: 1, large: 1.13 };

/** Builds the skeleton and the body's ellipsoids for a figure's body settings. */
export function buildBody(f: Pick<Figure, 'height' | 'weight' | 'somatotype' | 'frame' | 'silhouette'>): Build {
  const H = f.height;
  const hf = headShare(H);
  // Below the neck everything follows the adult proportions, squeezed to fit under the head.
  const neckBase = 1 - hf * 1.2;
  const k = neckBase / 0.84;
  const h = (share: number) => share * k * H;
  const bmi = f.weight / (H / 100) ** 2;
  const g = Math.sqrt(Math.min(MAX_BMI, Math.max(MIN_BMI, bmi)) / 22);
  const fat = g ** 1.35;
  const bone = FRAME[f.frame];
  const so = f.somatotype;
  const limb = so === 'ecto' ? 0.86 : so === 'meso' ? 1.06 : 1.04;
  const arm = so === 'meso' ? 1.12 : limb;
  const belly = so === 'endo' ? 1.22 : so === 'ecto' ? 0.88 : 0.98;
  const chestK = so === 'meso' ? 1.1 : so === 'ecto' ? 0.9 : 1.02;
  const shoulderK =
    (so === 'meso' ? 1.06 : so === 'ecto' ? 0.95 : 1) *
    Math.sqrt(bone) *
    (f.silhouette === 'shoulders' ? 1.08 : f.silhouette === 'hips' ? 0.93 : 1);
  const hipK = (so === 'endo' ? 1.08 : 1) * (f.silhouette === 'hips' ? 1.12 : f.silhouette === 'shoulders' ? 0.95 : 1);
  const waistK = f.silhouette === 'hips' ? 0.9 : 1;

  const hipY = h(0.53);
  const pelvisY = hipY + h(0.03);
  const rest: Record<JointId, Vec3> = {
    pelvis: { x: 0, y: pelvisY, z: 0 },
    spine: { x: 0, y: h(0.63), z: 0 },
    chest: { x: 0, y: h(0.72), z: 0 },
    neck: { x: 0, y: neckBase * H, z: 0 },
    head: { x: 0, y: neckBase * H + hf * H * 0.12, z: 0 },
    lShoulder: { x: h(0.105) * shoulderK, y: h(0.818), z: 0 },
    lElbow: { x: h(0.105) * shoulderK + h(0.005), y: h(0.818 - 0.186), z: 0 },
    lWrist: { x: h(0.105) * shoulderK + h(0.01), y: h(0.818 - 0.186 - 0.146), z: 0 },
    rShoulder: { x: 0, y: 0, z: 0 },
    rElbow: { x: 0, y: 0, z: 0 },
    rWrist: { x: 0, y: 0, z: 0 },
    lHip: { x: h(0.05) * hipK, y: hipY, z: 0 },
    lKnee: { x: h(0.052) * hipK, y: h(0.285), z: 0 },
    lAnkle: { x: h(0.052) * hipK, y: h(0.039), z: 0 },
    rHip: { x: 0, y: 0, z: 0 },
    rKnee: { x: 0, y: 0, z: 0 },
    rAnkle: { x: 0, y: 0, z: 0 },
  };
  for (const [l, r] of [
    ['lShoulder', 'rShoulder'],
    ['lElbow', 'rElbow'],
    ['lWrist', 'rWrist'],
    ['lHip', 'rHip'],
    ['lKnee', 'rKnee'],
    ['lAnkle', 'rAnkle'],
  ] as const) {
    rest[r] = { ...rest[l], x: -rest[l].x };
  }

  const len = (a: JointId, b: JointId) => Math.hypot(rest[b].x - rest[a].x, rest[b].y - rest[a].y, rest[b].z - rest[a].z);
  const R = (share: number) => share * k * H;
  const head = hf * H;
  const parts: Build['parts'] = [];
  const part = (joint: JointId, c: Vec3, r: Vec3, tone = 0) => parts.push({ joint, c, r, tone });

  // Torso: hips, belly, ribcage, neck, head (and a nose, to show where the head faces).
  part('pelvis', { x: 0, y: -h(0.012), z: 0 }, { x: R(0.092) * hipK * fat, y: h(0.06), z: R(0.06) * fat });
  const belly_ = rest.chest.y - rest.spine.y;
  part('spine', { x: 0, y: belly_ * 0.45, z: R(0.006) * belly * fat }, { x: R(0.074) * waistK * fat * belly, y: belly_ * 0.78, z: R(0.056) * fat * belly });
  const ribs = rest.neck.y - rest.chest.y;
  part('chest', { x: 0, y: ribs * 0.48, z: 0 }, { x: R(0.092) * chestK * shoulderK * g, y: ribs * 0.66, z: R(0.064) * chestK * g });
  const neckLen = rest.head.y - rest.neck.y + head * 0.12;
  part('neck', { x: 0, y: neckLen * 0.4, z: 0 }, { x: R(0.03) * bone * g, y: neckLen * 0.75, z: R(0.03) * bone * g });
  part('head', { x: 0, y: head * 0.42, z: head * 0.04 }, { x: head * 0.36, y: head * 0.5, z: head * 0.42 });
  part('head', { x: 0, y: head * 0.36, z: head * 0.43 }, { x: head * 0.05, y: head * 0.08, z: head * 0.06 }, 1);

  // Arms, hands, legs and feet, with a ball at each joint like a wooden mannequin.
  for (const s of ['l', 'r'] as const) {
    const sh = `${s}Shoulder` as JointId;
    const el = `${s}Elbow` as JointId;
    const wr = `${s}Wrist` as JointId;
    const hp = `${s}Hip` as JointId;
    const kn = `${s}Knee` as JointId;
    const an = `${s}Ankle` as JointId;
    const upper = len(sh, el);
    const fore = len(el, wr);
    const hand = R(0.108);
    part(sh, { x: 0, y: -upper / 2, z: 0 }, { x: R(0.022) * arm * g, y: upper * 0.54, z: R(0.022) * arm * g });
    part(el, { x: 0, y: -fore / 2, z: 0 }, { x: R(0.018) * arm * g, y: fore * 0.54, z: R(0.016) * arm * g });
    part(wr, { x: 0, y: -hand * 0.48, z: 0 }, { x: R(0.008) * bone, y: hand * 0.5, z: R(0.024) * bone }, 1);
    const thigh = len(hp, kn);
    const shin = len(kn, an);
    part(hp, { x: 0, y: -thigh / 2, z: 0 }, { x: R(0.043) * limb * fat, y: thigh * 0.55, z: R(0.045) * limb * fat });
    part(kn, { x: 0, y: -shin / 2, z: -R(0.004) }, { x: R(0.029) * limb * g, y: shin * 0.54, z: R(0.031) * limb * g });
    part(an, { x: 0, y: -h(0.022), z: R(0.045) }, { x: R(0.022) * bone, y: h(0.021), z: R(0.076) }, 1);
    const ball = (j: JointId, share: number) => {
      const r = R(share) * bone;
      part(j, { x: 0, y: 0, z: 0 }, { x: r, y: r, z: r }, 2);
    };
    ball(sh, 0.026);
    ball(el, 0.017);
    ball(wr, 0.012);
    ball(hp, 0.03);
    ball(kn, 0.022);
    ball(an, 0.016);
  }
  return { rest, parts };
}

/** The last bodies built, so a fit that tries many poses builds each body once. */
const builds = new Map<string, Build>();
function bodyOf(f: Pick<Figure, 'height' | 'weight' | 'somatotype' | 'frame' | 'silhouette'>): Build {
  const key = `${f.height}|${f.weight}|${f.somatotype}|${f.frame}|${f.silhouette}`;
  let b = builds.get(key);
  if (!b) {
    if (builds.size > 32) builds.clear();
    b = buildBody(f);
    builds.set(key, b);
  }
  return b;
}

// ---------- Pose and projection ----------

interface Posed {
  /** World position (cm, figure space) and rotation of every joint. */
  pos: Record<JointId, Vec3>;
  rot: Record<JointId, Mat>;
}

function posed(b: Build, pose: Pose): Posed {
  const pos = {} as Record<JointId, Vec3>;
  const rot = {} as Record<JointId, Mat>;
  for (const j of JOINTS) {
    const p = PARENT[j];
    const local = pose[j] ? turnToMat(pose[j]!) : I;
    if (!p) {
      pos[j] = b.rest[j];
      rot[j] = local;
    } else {
      pos[j] = add(pos[p], ap(rot[p], sub(b.rest[j], b.rest[p])));
      rot[j] = mul(rot[p], local);
    }
  }
  return { pos, rot };
}

/** The view: turn round the vertical axis, then tilt. */
const viewOf = (f: Pick<Figure, 'yaw' | 'pitch'>): Mat => mul(rotX(f.pitch * DEG), rotY(f.yaw * DEG));

/** One shaded ellipse of the drawn figure, in page units. */
export interface Blob {
  x: number;
  y: number;
  /** Semi-axes and the turn of the first one (radians). */
  a: number;
  b: number;
  angle: number;
  /** Larger is nearer the viewer. */
  depth: number;
  /** 0 body, 1 hands, feet and nose, 2 joint balls. */
  tone: number;
}

export interface Projected {
  blobs: Blob[];
  /** Where each joint is on the page, and its depth. */
  joints: Record<JointId, { x: number; y: number; depth: number }>;
}

/** Figure point (cm, figure space) to page point and depth. */
function toPage(f: Figure, view: Mat, root: Vec3, p: Vec3) {
  const q = ap(view, sub(p, root));
  return { x: f.x + q.x * f.scale, y: f.y - q.y * f.scale, depth: q.z };
}

/** The figure as depth-sorted ellipses (far first), ready to paint. */
export function projectFigure(f: Figure): Projected {
  const b = bodyOf(f);
  const { pos, rot } = posed(b, f.pose);
  const view = viewOf(f);
  const root = b.rest.pelvis;
  const joints = {} as Projected['joints'];
  for (const j of JOINTS) joints[j] = toPage(f, view, root, pos[j]);
  const blobs: Blob[] = b.parts.map(({ joint, c, r, tone }) => {
    const centre = toPage(f, view, root, add(pos[joint], ap(rot[joint], c)));
    // Ellipsoid axes on screen: columns of view · rotation · radii, y flipped.
    const m = mul(view, rot[joint]);
    const cols = [
      [m[0] * r.x, -m[3] * r.x],
      [m[1] * r.y, -m[4] * r.y],
      [m[2] * r.z, -m[5] * r.z],
    ];
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (const [u, v] of cols) {
      sxx += u! * u!;
      sxy += u! * v!;
      syy += v! * v!;
    }
    const tr2 = (sxx + syy) / 2;
    const det = Math.sqrt(Math.max(0, ((sxx - syy) / 2) ** 2 + sxy * sxy));
    const l1 = tr2 + det;
    const l2 = Math.max(0, tr2 - det);
    const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    return {
      x: centre.x,
      y: centre.y,
      a: Math.sqrt(l1) * f.scale,
      b: Math.sqrt(l2) * f.scale,
      angle,
      depth: centre.depth,
      tone,
    };
  });
  blobs.sort((p, q) => p.depth - q.depth);
  return { blobs, joints };
}

/** Page box around a figure. */
export function figureBounds(f: Figure): { minX: number; minY: number; maxX: number; maxY: number } {
  const { blobs } = projectFigure(f);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const o of blobs) {
    minX = Math.min(minX, o.x - o.a);
    maxX = Math.max(maxX, o.x + o.a);
    minY = Math.min(minY, o.y - o.a);
    maxY = Math.max(maxY, o.y + o.a);
  }
  return { minX, minY, maxX, maxY };
}

/** True when a page point falls on the figure's body. */
export function hitsFigure(f: Figure, p: { x: number; y: number }, slack = 0): boolean {
  return projectFigure(f).blobs.some((o) => {
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const c = Math.cos(o.angle);
    const s = Math.sin(o.angle);
    const u = dx * c + dy * s;
    const v = -dx * s + dy * c;
    const a = o.a + slack;
    const b = Math.max(o.b, 1e-6) + slack;
    return (u / a) ** 2 + (v / b) ** 2 <= 1;
  });
}

// ---------- Posing handles ----------

/** A handle moves `tip` by turning `pivot`. */
export const HANDLES = [
  { id: 'head', pivot: 'neck', tip: 'head' },
  { id: 'chest', pivot: 'spine', tip: 'neck' },
  { id: 'lElbow', pivot: 'lShoulder', tip: 'lElbow' },
  { id: 'lHand', pivot: 'lElbow', tip: 'lWrist' },
  { id: 'rElbow', pivot: 'rShoulder', tip: 'rElbow' },
  { id: 'rHand', pivot: 'rElbow', tip: 'rWrist' },
  { id: 'lKnee', pivot: 'lHip', tip: 'lKnee' },
  { id: 'lFoot', pivot: 'lKnee', tip: 'lAnkle' },
  { id: 'rKnee', pivot: 'rHip', tip: 'rKnee' },
  { id: 'rFoot', pivot: 'rKnee', tip: 'rAnkle' },
] as const satisfies readonly { id: string; pivot: JointId; tip: JointId }[];
export type HandleId = (typeof HANDLES)[number]['id'];

/** Where the posing handles are on the page (the head's sits at the top of the head). */
export function handlePoints(f: Figure): { id: HandleId; x: number; y: number }[] {
  const b = bodyOf(f);
  const { pos, rot } = posed(b, f.pose);
  const view = viewOf(f);
  const root = b.rest.pelvis;
  return HANDLES.map((h) => {
    const at = h.id === 'head' ? add(pos.head, ap(rot.head, { x: 0, y: headShare(f.height) * f.height * 0.75, z: 0 })) : pos[h.tip];
    const p = toPage(f, view, root, at);
    return { id: h.id, x: p.x, y: p.y };
  });
}

/**
 * Turns the handle's joint so the handle points at a page point, keeping its
 * distance from the viewer (the pose changes in the plane of the screen).
 */
export function poseToward(f: Figure, handle: HandleId, target: { x: number; y: number }): Figure {
  const h = HANDLES.find((x) => x.id === handle)!;
  const b = bodyOf(f);
  const { pos, rot } = posed(b, f.pose);
  const view = viewOf(f);
  const root = b.rest.pelvis;
  const pivot = pos[h.pivot];
  const tipPoint = h.id === 'head' ? add(pos.head, ap(rot.head, { x: 0, y: headShare(f.height) * f.height * 0.75, z: 0 })) : pos[h.tip];
  const tipView = ap(view, sub(tipPoint, root));
  const goalView = { x: (target.x - f.x) / f.scale, y: -(target.y - f.y) / f.scale, z: tipView.z };
  const goal = add(ap(tr(view), goalView), root);
  const turn = between(sub(tipPoint, pivot), sub(goal, pivot));
  const parent = PARENT[h.pivot];
  const parentRot = parent ? rot[parent] : I;
  const local = mul(tr(parentRot), mul(turn, rot[h.pivot]));
  return { ...f, pose: { ...f.pose, [h.pivot]: matToTurn(local) } };
}

/** The bones as page segments (a stick figure), from the hips out to the top of the head, hands and toes. */
export function skeletonSegments(f: Figure): [{ x: number; y: number }, { x: number; y: number }][] {
  const b = bodyOf(f);
  const { pos, rot } = posed(b, f.pose);
  const view = viewOf(f);
  const root = b.rest.pelvis;
  const at = (p: Vec3) => {
    const q = toPage(f, view, root, p);
    return { x: q.x, y: q.y };
  };
  const J = (j: JointId) => at(pos[j]);
  const tip = (j: JointId, local: Vec3) => at(add(pos[j], ap(rot[j], local)));
  const head = headShare(f.height) * f.height;
  const hand = f.height * 0.1;
  const foot = f.height * 0.13;
  const segs: [{ x: number; y: number }, { x: number; y: number }][] = [
    [J('pelvis'), J('spine')],
    [J('spine'), J('chest')],
    [J('chest'), J('neck')],
    [J('neck'), tip('head', { x: 0, y: head * 0.92, z: 0 })],
    [J('lHip'), J('rHip')],
    [J('lShoulder'), J('rShoulder')],
  ];
  for (const s of ['l', 'r'] as const) {
    const j = (n: string) => `${s}${n}` as JointId;
    segs.push(
      [J(j('Shoulder')), J(j('Elbow'))],
      [J(j('Elbow')), J(j('Wrist'))],
      [J(j('Wrist')), tip(j('Wrist'), { x: 0, y: -hand, z: 0 })],
      [J(j('Hip')), J(j('Knee'))],
      [J(j('Knee')), J(j('Ankle'))],
      [J(j('Ankle')), tip(j('Ankle'), { x: 0, y: -f.height * 0.03, z: foot * 0.7 })],
    );
  }
  return segs;
}

/** Two fingers on a figure: it follows them, turning round its vertical axis and growing as they do. */
export function pinchFigure(
  base: Figure,
  from: [{ x: number; y: number }, { x: number; y: number }],
  to: [{ x: number; y: number }, { x: number; y: number }],
): Figure {
  const mid = (a: typeof from) => ({ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 });
  const ang = (a: typeof from) => Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x);
  const len = (a: typeof from) => Math.hypot(a[1].x - a[0].x, a[1].y - a[0].y);
  const m0 = mid(from);
  const m1 = mid(to);
  const k = len(from) > 0 ? len(to) / len(from) : 1;
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, base.scale * k));
  const kk = scale / base.scale;
  return {
    ...base,
    x: m1.x + (base.x - m0.x) * kk,
    y: m1.y + (base.y - m0.y) * kk,
    scale,
    yaw: wrap180(base.yaw - (ang(to) - ang(from)) / DEG),
  };
}

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 60;

/** An angle in degrees, between -180 and 180. */
export const wrap180 = (deg: number) => {
  const d = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Math.round(d * 10) / 10;
};

// ---------- Library ----------

export type PoseId = 'stand' | 'walk' | 'run' | 'sit' | 'armsUp' | 'action' | 'thinking';
export const POSE_IDS: readonly PoseId[] = ['stand', 'walk', 'run', 'sit', 'armsUp', 'action', 'thinking'];

/** Starting poses. Arms: X back(+)/forward(−), Z out (left +, right −); legs: X forward(−)/back(+). */
export const POSES: Record<PoseId, Pose> = {
  stand: { lShoulder: [0, 0, 8], rShoulder: [0, 0, -8], lElbow: [-8, 0, 0], rElbow: [-8, 0, 0] },
  walk: {
    spine: [3, 0, 0],
    lShoulder: [22, 0, 6],
    rShoulder: [-22, 0, -6],
    lElbow: [-12, 0, 0],
    rElbow: [-28, 0, 0],
    lHip: [-24, 0, 0],
    lKnee: [8, 0, 0],
    rHip: [16, 0, 0],
    rKnee: [24, 0, 0],
  },
  run: {
    spine: [12, 0, 0],
    neck: [-8, 0, 0],
    lShoulder: [45, 0, 8],
    rShoulder: [-55, 0, -8],
    lElbow: [-90, 0, 0],
    rElbow: [-85, 0, 0],
    lHip: [-60, 0, 0],
    lKnee: [70, 0, 0],
    rHip: [25, 0, 0],
    rKnee: [80, 0, 0],
  },
  sit: {
    spine: [4, 0, 0],
    lShoulder: [-18, 0, 10],
    rShoulder: [-18, 0, -10],
    lElbow: [-55, 0, 0],
    rElbow: [-55, 0, 0],
    lHip: [-88, 0, 6],
    rHip: [-88, 0, -6],
    lKnee: [88, 0, 0],
    rKnee: [88, 0, 0],
  },
  armsUp: { lShoulder: [0, 0, 165], rShoulder: [0, 0, -165], lElbow: [-10, 0, 0], rElbow: [-10, 0, 0], neck: [-12, 0, 0] },
  action: {
    pelvis: [0, -20, 0],
    spine: [6, 25, -4],
    chest: [0, 12, 0],
    neck: [0, -20, 0],
    lShoulder: [-75, 0, 25],
    lElbow: [-20, 0, 0],
    rShoulder: [20, 0, -40],
    rElbow: [-100, 0, 0],
    lHip: [-35, 0, 12],
    lKnee: [45, 0, 0],
    rHip: [12, 0, -14],
    rKnee: [8, 0, 0],
  },
  thinking: {
    pelvis: [0, 0, 4],
    spine: [0, 0, -4],
    neck: [12, 10, 4],
    lShoulder: [-20, 0, 12],
    lElbow: [-95, 0, 0],
    rShoulder: [-45, 0, -12],
    rElbow: [-140, 0, 0],
    lHip: [0, 0, 4],
    rHip: [-6, 0, -2],
    rKnee: [10, 0, 0],
  },
};

export type BodyId = 'meso' | 'ecto' | 'endo' | 'athlete' | 'teen' | 'child' | 'elder';
export const BODY_IDS: readonly BodyId[] = ['meso', 'ecto', 'endo', 'athlete', 'teen', 'child', 'elder'];

/** The library: starting bodies. Every value can then be changed. */
export const BODIES: Record<BodyId, Pick<Figure, 'height' | 'weight' | 'somatotype' | 'frame' | 'silhouette'>> = {
  meso: { height: 175, weight: 74, somatotype: 'meso', frame: 'medium', silhouette: 'shoulders' },
  ecto: { height: 170, weight: 54, somatotype: 'ecto', frame: 'small', silhouette: 'neutral' },
  endo: { height: 166, weight: 92, somatotype: 'endo', frame: 'large', silhouette: 'hips' },
  athlete: { height: 185, weight: 86, somatotype: 'meso', frame: 'large', silhouette: 'shoulders' },
  teen: { height: 155, weight: 45, somatotype: 'ecto', frame: 'small', silhouette: 'neutral' },
  child: { height: 115, weight: 21, somatotype: 'meso', frame: 'small', silhouette: 'neutral' },
  elder: { height: 163, weight: 68, somatotype: 'endo', frame: 'medium', silhouette: 'hips' },
};

/** A new figure from the library, standing in the middle of the page, about 60% of its height. */
export function newFigure(id: string, body: BodyId, page: { width: number; height: number }): Figure {
  const b = BODIES[body];
  const scale = (page.height * 0.6) / 175;
  return {
    id,
    ...b,
    pose: { ...POSES.stand },
    x: page.width / 2,
    // The hips sit a little below the middle, so the whole figure fits.
    y: page.height / 2 + (175 * 0.05 - b.height * 0.06) * scale,
    scale,
    yaw: 20,
    pitch: 0,
  };
}

/** Keeps the weight inside what the height allows. */
export function setHeight(f: Figure, height: number): Figure {
  const h = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(height)));
  const [lo, hi] = weightRange(h);
  return { ...f, height: h, weight: Math.min(hi, Math.max(lo, f.weight)) };
}

export function setWeight(f: Figure, weight: number): Figure {
  const [lo, hi] = weightRange(f.height);
  return { ...f, weight: Math.min(hi, Math.max(lo, Math.round(weight))) };
}

/** Body mass index of the figure (kg/m²), to one decimal. */
export const bmiOf = (f: Pick<Figure, 'height' | 'weight'>) => Math.round((f.weight / (f.height / 100) ** 2) * 10) / 10;

/** Mirror image of a pose (left and right swapped). */
export function mirrorPose(pose: Pose): Pose {
  const out: Pose = {};
  for (const [j, t] of Object.entries(pose) as [JointId, JointTurn][]) {
    const other = (j.startsWith('l') ? `r${j.slice(1)}` : j.startsWith('r') ? `l${j.slice(1)}` : j) as JointId;
    out[other] = [t[0], -t[1], -t[2]];
  }
  return out;
}

/**
 * The figure's depth turned inside out: what was nearest the viewer is now
 * farthest. With its pose mirrored, its turn reflected and its tilt reversed,
 * its outline on the page does not move, so this swaps front for back, which a
 * line sketch alone can't tell apart.
 */
export function flipFigure(f: Figure): Figure {
  return { ...f, yaw: wrap180(180 - f.yaw), pitch: f.pitch === 0 ? 0 : -f.pitch, pose: mirrorPose(f.pose) };
}

// ---------- File checks ----------

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTurn = (v: unknown): v is JointTurn =>
  Array.isArray(v) && v.length === 3 && v.every((n) => isNum(n) && Math.abs(n) <= 360);

export function isFigure(v: unknown): v is Figure {
  if (typeof v !== 'object' || v === null) return false;
  const f = v as Record<string, unknown>;
  if (!(typeof f.id === 'string' && f.id.length > 0)) return false;
  if (!(isNum(f.height) && f.height >= MIN_HEIGHT && f.height <= MAX_HEIGHT)) return false;
  if (!isNum(f.weight)) return false;
  const [lo, hi] = weightRange(f.height);
  if (f.weight < lo || f.weight > hi) return false;
  if (!(SOMATOTYPES as readonly unknown[]).includes(f.somatotype)) return false;
  if (!(BONE_FRAMES as readonly unknown[]).includes(f.frame)) return false;
  if (!(SILHOUETTES as readonly unknown[]).includes(f.silhouette)) return false;
  if (!(isNum(f.x) && isNum(f.y) && isNum(f.scale) && f.scale >= MIN_SCALE && f.scale <= MAX_SCALE)) return false;
  if (!(isNum(f.yaw) && Math.abs(f.yaw) <= 180 && isNum(f.pitch) && Math.abs(f.pitch) <= 90)) return false;
  if (typeof f.pose !== 'object' || f.pose === null || Array.isArray(f.pose)) return false;
  return Object.entries(f.pose).every(([k, t]) => (JOINTS as readonly string[]).includes(k) && isTurn(t));
}
