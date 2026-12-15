import * as THREE from 'three';
import { toon, basic, geo } from './Materials.js';

/**
 * Procedural, original stylised creature models built from data descriptors (see data/*.js `model`).
 * Every model is normalised to ~1 unit wide (collision radius 0.5) at scale 1 and faces +Z.
 * Returned group.userData.parts exposes named parts for CreatureAnimator.
 */

const DARK = 0x1d1530;

function mesh(g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = false) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  if (shadow) o.castShadow = true;
  return o;
}

function pivot(x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  return p;
}

// ───────────── shared features ─────────────
const MENACE_SCLERA = [0xffffff, 0xfff3c0, 0xffd54f, 0xff3d3d];

/** Menacing eye: narrowed almond shape, slit pupil, heavy angled brow, glow from menace 2. */
function addMenaceEye(g, d, s, side, m, glowStyle) {
  const sclera = glowStyle ? d.eye ?? MENACE_SCLERA[m] : MENACE_SCLERA[m];
  g.add(mesh(geo('sphere', 0.13, 14, 12), m >= 2 || glowStyle ? basic(sclera) : toon(sclera), 0, 0, 0, s * 1.08, s * 0.6, s * 0.72));
  const pupilCol = glowStyle && m < 3 ? 0x12081f : m >= 3 ? 0x1a0000 : DARK;
  g.add(mesh(geo('sphere', 0.07, 10, 8), toon(pupilCol), 0, 0, 0.07 * s, s * 0.32, s * 0.95, s * 0.6));
  if (m >= 2) g.add(mesh(geo('sphere', 0.2, 10, 8), basic(glowStyle ? d.glow ?? sclera : sclera, { opacity: 0.28, additive: true }), 0, 0, 0, s, s * 0.7, s * 0.6));
  const brow = mesh(geo('box', 0.3, 0.075, 0.09), toon(d.accent ?? DARK), -side * 0.02 * s, 0.075 * s, 0.07 * s, s, s, s);
  brow.rotation.z = side * (0.5 + m * 0.06);
  g.add(brow);
}

function addEyes(parent, d, y, z, spread, scale = 1) {
  const e = d.eyes || {};
  const s = (e.size || 1) * scale;
  const style = e.style || 'cute';
  const m = d.menace || 0;
  const eyes = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * spread, y, z);
    if (m >= 1) {
      addMenaceEye(g, d, s, side, Math.min(3, m), style === 'glow');
    } else if (style === 'glow') {
      g.add(mesh(geo('sphere', 0.1, 12, 10), basic(d.eye ?? 0xffffff), 0, 0, 0, s, s * 0.8, s * 0.6));
      g.add(mesh(geo('sphere', 0.14, 12, 10), basic(d.glow ?? d.eye ?? 0xffffff, { opacity: 0.35, additive: true }), 0, 0, 0, s, s, s * 0.6));
    } else {
      g.add(mesh(geo('sphere', 0.13, 14, 12), toon(0xffffff), 0, 0, 0, s, s, s * 0.75));
      g.add(mesh(geo('sphere', 0.075, 12, 10), toon(d.eye ?? DARK), 0, -0.01 * s, 0.075 * s, s, s, s * 0.6));
      g.add(mesh(geo('sphere', 0.03, 8, 6), basic(0xffffff), 0.03 * s, 0.035 * s, 0.11 * s, s, s, s));
      if (style === 'angry') {
        const brow = mesh(geo('box', 0.2, 0.04, 0.05), toon(d.accent ?? DARK), 0, 0.13 * s, 0.05 * s, s, s, s);
        brow.rotation.z = side * 0.45;
        g.add(brow);
      }
    }
    parent.add(g);
    eyes.push(g);
  }
  return eyes;
}

function addMouth(parent, d, y, z, w = 0.16) {
  const mouth = new THREE.Group();
  mouth.position.set(0, y, z);
  const menace = Math.min(3, d.menace || 0);
  if (menace >= 1) {
    // snarl: wide open jaw with fangs (upper always, lower from menace 2)
    const ww = w * (1.25 + menace * 0.12);
    mouth.add(mesh(geo('sphere', 0.5, 12, 8), toon(0x2a0612), 0, 0, 0, ww, ww * (0.5 + menace * 0.08), ww * 0.32));
    mouth.add(mesh(geo('sphere', 0.5, 10, 6), toon(0xc2185b), 0, -ww * 0.12, 0.004, ww * 0.6, ww * 0.18, ww * 0.25));
    const fang = (fx, up) => {
      const f = mesh(geo('cone', 0.03 * (1 + menace * 0.35), 0.1 * (1 + menace * 0.45), 6), toon(0xfffde7), fx, up ? -ww * 0.2 : ww * 0.2, 0.035);
      f.rotation.x = up ? 0 : Math.PI;
      mouth.add(f);
    };
    for (const side of [-1, 1]) {
      fang(side * ww * 0.3, false);
      if (menace >= 2) {
        fang(side * ww * 0.14, false);
        fang(side * ww * 0.22, true);
      }
    }
    parent.add(mouth);
    return mouth;
  }
  const m = mesh(geo('sphere', 0.5, 12, 8), toon(0x3a1020), 0, 0, 0, w, w * 0.35, w * 0.3);
  mouth.add(m);
  if (d.teeth) {
    for (const side of [-1, 1]) {
      const t = mesh(geo('cone', 0.025, 0.07, 6), toon(0xffffff), side * w * 0.3, -0.01, 0.03);
      t.rotation.x = Math.PI;
      mouth.add(t);
    }
  }
  parent.add(mouth);
  return mouth;
}

function addHorns(parent, d, y, z, spread) {
  const h = d.horns;
  if (!h) return;
  const n = h.count || 2;
  const s = h.size || 1;
  for (let i = 0; i < n; i++) {
    const side = n === 1 ? 0 : i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const horn = mesh(geo('cone', 0.06 * s, 0.26 * s, 8), toon(h.color ?? 0x3e2723), side * (spread - row * 0.08), y - row * 0.08, z - row * 0.12);
    horn.rotation.z = -side * 0.45;
    horn.rotation.x = -0.35 - row * 0.2;
    parent.add(horn);
  }
}

function addSpikes(parent, d, y0, zFrom, zTo, height = 1) {
  const s = d.spikes;
  if (!s) return;
  const n = s.count || 3;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const z = zFrom + (zTo - zFrom) * t;
    const y = y0 + Math.sin(t * Math.PI) * 0.08 * height;
    const sp = mesh(geo('cone', 0.06 * s.size, 0.22 * s.size, 6), toon(s.color ?? 0xffffff, { emissive: d.glow && s.color === d.glow ? d.glow : 0x000000, emissiveIntensity: 0.6 }), 0, y, z);
    sp.rotation.x = -0.4;
    parent.add(sp);
  }
}

function addEars(parent, d, y, z, spread) {
  const type = d.ears;
  if (!type || type === 'none') return [];
  const ears = [];
  for (const side of [-1, 1]) {
    let e;
    if (type === 'round') e = mesh(geo('sphere', 0.1, 10, 8), toon(d.body), side * spread, y, z, 1, 1, 0.4);
    else if (type === 'long') {
      e = new THREE.Group();
      e.position.set(side * spread * 0.7, y, z);
      e.add(mesh(geo('sphere', 0.07, 10, 8), toon(d.body), 0, 0.18, 0, 1, 3, 0.5));
      e.add(mesh(geo('sphere', 0.045, 8, 6), toon(d.accent ?? 0xf8bbd0), 0, 0.18, 0.02, 1, 2.6, 0.4));
      e.rotation.z = -side * 0.15;
    } else {
      e = mesh(geo('cone', 0.08, 0.2, 4), toon(d.body), side * spread, y + 0.05, z);
      e.rotation.z = -side * 0.3;
    }
    parent.add(e);
    ears.push(e);
  }
  return ears;
}

function addTail(root, d, y, z) {
  const type = d.tail;
  if (!type || type === 'none') return null;
  const tail = pivot(0, y, z);
  const body = toon(d.body);
  switch (type) {
    case 'short':
      tail.add(mesh(geo('sphere', 0.1, 10, 8), body, 0, 0, -0.05));
      break;
    case 'puff':
      tail.add(mesh(geo('sphere', 0.13, 10, 8), toon(0xffffff), 0, 0.03, -0.06));
      break;
    case 'long': {
      const c = mesh(geo('cone', 0.08, 0.6, 8), body, 0, 0.05, -0.3);
      c.rotation.x = -Math.PI / 2 - 0.3;
      tail.add(c);
      break;
    }
    case 'spike': {
      const c = mesh(geo('cone', 0.1, 0.55, 8), body, 0, 0.02, -0.28);
      c.rotation.x = -Math.PI / 2 - 0.2;
      tail.add(c);
      const tip = mesh(geo('cone', 0.07, 0.18, 4), toon(d.spikes?.color ?? d.accent ?? 0xffffff), 0, 0.08, -0.55);
      tip.rotation.x = -0.6;
      tail.add(tip);
      break;
    }
    case 'flame': {
      const c = mesh(geo('cone', 0.08, 0.45, 8), body, 0, 0.05, -0.22);
      c.rotation.x = -Math.PI / 2 - 0.4;
      tail.add(c);
      const f = mesh(geo('cone', 0.1, 0.28, 8), basic(d.glow ?? 0xffa000), 0, 0.2, -0.42);
      f.rotation.x = -0.3;
      f.name = 'flame';
      tail.add(f);
      tail.add(mesh(geo('sphere', 0.16, 10, 8), basic(d.glow ?? 0xffa000, { opacity: 0.35, additive: true }), 0, 0.18, -0.42));
      break;
    }
    case 'leaf': {
      const c = mesh(geo('cone', 0.06, 0.35, 6), body, 0, 0.02, -0.16);
      c.rotation.x = -Math.PI / 2 - 0.2;
      tail.add(c);
      tail.add(mesh(geo('sphere', 0.15, 10, 8), toon(d.crestColor ?? 0x8bc34a), 0, 0.1, -0.38, 0.6, 0.25, 1.1));
      break;
    }
    case 'stinger': {
      const seg = toon(d.body);
      for (let i = 0; i < 4; i++) {
        const a = (i / 3) * Math.PI * 0.9;
        tail.add(mesh(geo('sphere', 0.08, 8, 6), seg, 0, Math.sin(a) * 0.35, -0.1 - Math.cos(a) * 0.25 + 0.15 * (i / 3)));
      }
      const st = mesh(geo('cone', 0.05, 0.16, 6), toon(d.glow ?? d.accent ?? 0x111111, { emissive: d.glow ?? 0, emissiveIntensity: 0.6 }), 0, 0.38, 0.12);
      st.rotation.x = 2.3;
      tail.add(st);
      break;
    }
    default:
      break;
  }
  root.add(tail);
  return tail;
}

function addWings(root, d, y, z, span = 1) {
  if (!d.wings) return [];
  const m = toon(d.wings.color ?? d.accent ?? 0x333333, { side: THREE.DoubleSide });
  const wings = [];
  for (const side of [-1, 1]) {
    const p = pivot(side * 0.25, y, z);
    const w = mesh(geo('wing'), m, 0, 0, 0, 0.75 * span, 0.75 * span, 1);
    w.rotation.y = side < 0 ? Math.PI : 0;
    w.rotation.x = -Math.PI / 2 + 0.25;
    p.add(w);
    p.userData.side = side;
    root.add(p);
    wings.push(p);
  }
  return wings;
}

function addCrest(parent, d, y, z) {
  const c = d.crest;
  if (!c) return;
  const col = d.crestColor ?? 0x7ddc4a;
  if (c === 'sprout') {
    const stem = mesh(geo('cyl', 0.02, 0.025, 0.16, 6), toon(0x558b2f), 0, y + 0.07, z);
    parent.add(stem);
    for (const side of [-1, 1]) {
      const leaf = mesh(geo('sphere', 0.08, 10, 8), toon(col), side * 0.07, y + 0.16, z, 1.4, 0.35, 0.8);
      leaf.rotation.z = side * 0.5;
      parent.add(leaf);
    }
  } else if (c === 'leaves') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = mesh(geo('sphere', 0.09, 8, 6), toon(col), Math.sin(a) * 0.1, y + 0.04, z + Math.cos(a) * 0.1 - 0.05, 1.3, 0.35, 0.7);
      leaf.rotation.y = a;
      leaf.rotation.z = 0.5;
      parent.add(leaf);
    }
  } else if (c === 'tree') {
    parent.add(mesh(geo('cyl', 0.03, 0.05, 0.25, 6), toon(0x5d4037), 0, y + 0.1, z - 0.08));
    parent.add(mesh(geo('ico', 0.16, 1), toon(col, { flat: true }), 0, y + 0.3, z - 0.08));
    parent.add(mesh(geo('ico', 0.11, 1), toon(col, { flat: true }), 0.12, y + 0.22, z - 0.12));
    parent.add(mesh(geo('ico', 0.1, 1), toon(col, { flat: true }), -0.12, y + 0.24, z - 0.02));
  } else if (c === 'crown') {
    parent.add(mesh(geo('cyl', 0.16, 0.14, 0.08, 10), toon(col, { emissive: col, emissiveIntensity: 0.25 }), 0, y + 0.04, z));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parent.add(mesh(geo('cone', 0.035, 0.1, 4), toon(col, { emissive: col, emissiveIntensity: 0.25 }), Math.sin(a) * 0.14, y + 0.12, z + Math.cos(a) * 0.14));
    }
  } else if (c === 'frill') {
    const f = mesh(geo('circle', 0.22, 12), toon(d.accent ?? col, { side: THREE.DoubleSide }), 0, y, z - 0.05, 1.2, 1, 1);
    parent.add(f);
  }
}

function addCrown(parent, d, y, z) {
  if (!d.crown) return;
  const m = toon(d.crown, { emissive: d.crown, emissiveIntensity: 0.4 });
  parent.add(mesh(geo('torus', 0.14, 0.03, 6, 16), m, 0, y, z, 1, 1, 1));
  parent.children[parent.children.length - 1].rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parent.add(mesh(geo('cone', 0.03, 0.12, 4), m, Math.sin(a) * 0.14, y + 0.06, z + Math.cos(a) * 0.14));
  }
}

function addAura(root, d) {
  if (!d.aura) return null;
  const a = mesh(geo('sphere', 0.75, 16, 12), basic(d.aura, { opacity: 0.12, additive: true }), 0, 0.5, 0);
  a.name = 'aura';
  const ring = mesh(geo('ring', 0.55, 0.72, 40), basic(d.aura, { opacity: 0.5, additive: true, side: THREE.DoubleSide }), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2;
  a.add(ring);
  ring.position.y = -0.47;
  root.add(a);
  return a;
}

// ───────────── body plans ─────────────
function buildBiped(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  const [bx0, by0, bz] = d.bodyScale || [1, 1, 1];
  const mn = Math.min(3, d.menace || 0);
  // evolved forms lose the baby-round silhouette: broader shoulders, taller frame, smaller belly
  const bx = bx0 * (1 + 0.06 * mn);
  const by = by0 * (1 + 0.05 * mn);
  const bodyMat = toon(d.body, d.translucent ? { opacity: 0.82 } : {});
  const torso = mesh(geo('sphere', 0.5, 20, 16), bodyMat, 0, 0.52 * by, 0, 0.92 * bx, 0.98 * by, 0.86 * bz, true);
  torso.name = 'torso';
  body.add(torso);
  body.add(mesh(geo('sphere', 0.5, 16, 12), toon(d.belly ?? d.body), 0, 0.44 * by, 0.16 * bz, (0.62 - mn * 0.05) * bx, (0.66 - mn * 0.06) * by, 0.6 * bz));
  if (mn >= 1) {
    // heavy shoulders / pecs and war-paint markings under the eyes
    for (const side of [-1, 1]) {
      body.add(mesh(geo('sphere', 0.5, 12, 10), bodyMat, side * 0.3 * bx, 0.74 * by, -0.02, 0.36 * (0.8 + mn * 0.15), 0.3, 0.38));
      const paint = mesh(geo('box', 0.11, 0.025, 0.02), toon(d.accent ?? DARK), side * 0.2 * bx, 0.63 * by, 0.43 * bz);
      paint.rotation.z = side * -0.5;
      body.add(paint);
      if (mn >= 2) {
        const paint2 = mesh(geo('box', 0.09, 0.022, 0.02), toon(d.accent ?? DARK), side * 0.23 * bx, 0.6 * by, 0.42 * bz);
        paint2.rotation.z = side * -0.5;
        body.add(paint2);
      }
    }
    // jutting lower jaw
    body.add(mesh(geo('sphere', 0.5, 12, 8), bodyMat, 0, 0.5 * by, 0.36 * bz, 0.34 + mn * 0.03, 0.14, 0.18));
  }
  if (d.shell) body.add(mesh(geo('sphere', 0.5, 14, 10), toon(d.shell, { flat: true }), 0, 0.6 * by, -0.14 * bz, 0.86 * bx, 0.82 * by, 0.7 * bz));
  if (d.glow) body.add(mesh(geo('sphere', 0.07, 8, 6), basic(d.glow), 0, 0.5 * by, 0.43 * bz));
  P.eyes = addEyes(body, d, 0.72 * by, 0.36 * bz, 0.17 * bx, 1);
  P.mouth = addMouth(body, d, 0.55 * by, 0.42 * bz);
  addHorns(body, d, 0.96 * by, 0.05, 0.2 * bx);
  addEars(body, d, 0.92 * by, 0.0, 0.26 * bx);
  addSpikes(body, d, 0.92 * by, 0.0, -0.36 * bz);
  addCrest(body, d, 0.98 * by, 0.0);
  addCrown(body, d, 1.02 * by, 0.02);
  // arms
  P.arms = [];
  for (const side of [-1, 1]) {
    const arm = pivot(side * 0.42 * bx, 0.55 * by, 0.05);
    arm.add(mesh(geo('sphere', 0.11, 10, 8), toon(d.body), side * 0.04, -0.1, 0.02, 0.9, 1.3, 0.9));
    if (d.claws) for (let i = -1; i <= 1; i++) {
      const ck = 1 + mn * 0.35;
      const cl = mesh(geo('cone', 0.025 * ck, 0.08 * ck, 5), toon(mn >= 2 ? 0xfff8e1 : 0xf5f5f5), side * 0.05 + i * 0.03 * ck, -0.23 - mn * 0.02, 0.06);
      cl.rotation.x = Math.PI * 0.9;
      arm.add(cl);
    }
    body.add(arm);
    P.arms.push(arm);
  }
  // feet
  P.legs = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.2 * bx, 0.16, 0);
    leg.add(mesh(geo('sphere', 0.13, 10, 8), toon(d.accent ?? d.body), 0, -0.08, 0.05, 1, 0.6, 1.3));
    root.add(leg);
    P.legs.push(leg);
  }
  P.tail = addTail(root, d, 0.3, -0.36 * bz);
  P.wings = addWings(root, d, 0.75 * by, -0.25, 1.1 * bx);
}

function buildQuad(d, root, P, dragon = false) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  const bodyMat = toon(d.body);
  body.add(mesh(geo('sphere', 0.5, 18, 14), bodyMat, 0, 0.45, -0.05, 0.72, 0.6, 1.0, true));
  body.add(mesh(geo('sphere', 0.5, 14, 10), toon(d.belly ?? d.body), 0, 0.38, 0.0, 0.6, 0.45, 0.86));
  if (d.stripes) for (let i = 0; i < 3; i++) body.add(mesh(geo('box', 0.72, 0.06, 0.07), toon(d.stripes), 0, 0.62, -0.25 + i * 0.18, 1, 1, 1));
  const head = pivot(0, dragon ? 0.85 : 0.62, dragon ? 0.5 : 0.42);
  body.add(head);
  P.head = head;
  if (dragon) {
    const neck = mesh(geo('cyl', 0.12, 0.18, 0.5, 8), bodyMat, 0, 0.66, 0.32);
    neck.rotation.x = 0.7;
    body.add(neck);
  }
  head.add(mesh(geo('sphere', 0.27, 16, 12), bodyMat, 0, 0, 0, 1, 0.92, 1, true));
  head.add(mesh(geo('sphere', 0.15, 12, 10), toon(d.belly ?? d.body), 0, -0.06, 0.2, 1, 0.75, 1.1));
  head.add(mesh(geo('sphere', 0.035, 8, 6), toon(DARK), 0, 0.0, 0.36));
  P.eyes = addEyes(head, d, 0.08, 0.17, 0.12, 0.85);
  P.mouth = addMouth(head, d, -0.1, 0.3, 0.13);
  addHorns(head, d, 0.22, -0.05, 0.12);
  addEars(head, d, 0.22, -0.04, 0.15);
  if (d.crest === 'frill') {
    const f = mesh(geo('circle', 0.3, 12), toon(d.accent ?? 0xff7043, { side: THREE.DoubleSide }), 0, 0.02, -0.12);
    head.add(f);
  } else addCrest(head, d, 0.22, -0.05);
  if (d.glow) head.add(mesh(geo('sphere', 0.32, 12, 10), basic(d.glow, { opacity: 0.08, additive: true })));
  addSpikes(body, d, 0.78, 0.25, -0.45);
  P.legs = [];
  for (const [x, z] of [[-0.22, 0.28], [0.22, 0.28], [-0.22, -0.32], [0.22, -0.32]]) {
    const leg = pivot(x, 0.32, z);
    leg.add(mesh(geo('cyl', 0.07, 0.06, 0.3, 8), toon(d.body), 0, -0.15, 0));
    leg.add(mesh(geo('sphere', 0.08, 8, 6), toon(d.accent ?? d.body), 0, -0.3, 0.03, 1, 0.6, 1.3));
    root.add(leg);
    P.legs.push(leg);
  }
  P.tail = addTail(root, d, 0.48, -0.5);
  P.wings = addWings(root, d, 0.75, -0.05, dragon ? 1.4 : 1);
}

function buildBlob(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  body.add(mesh(geo('sphere', 0.5, 20, 14), toon(d.body, d.translucent ? { opacity: 0.85, emissive: d.glow ?? 0, emissiveIntensity: 0.25 } : { emissive: d.glow ?? 0, emissiveIntensity: 0.25 }), 0, 0.4, 0, 1, 0.82, 1, true));
  body.add(mesh(geo('sphere', 0.2, 10, 8), basic(0xffffff, { opacity: 0.35, additive: true }), -0.16, 0.62, 0.12, 1, 0.6, 0.6));
  if (d.translucent) body.add(mesh(geo('ico', 0.14, 0), toon(d.accent, { flat: true }), 0, 0.35, -0.05));
  P.eyes = addEyes(body, d, 0.5, 0.38, 0.14, 0.9);
  P.mouth = addMouth(body, d, 0.33, 0.45, 0.12);
  addSpikes({ add: (o) => { o.position.x = (Math.random() - 0.5) * 0.6; body.add(o); } }, d, 0.75, 0.25, -0.3);
  if (d.flower) {
    body.add(mesh(geo('sphere', 0.08, 8, 6), toon(d.flower), 0, 0.8, 0, 1.3, 0.4, 1.3));
    body.add(mesh(geo('sphere', 0.04, 6, 4), toon(0xffeb3b), 0, 0.83, 0));
  }
  P.legs = [];
}

function buildBug(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  body.add(mesh(geo('sphere', 0.5, 16, 12), toon(d.body, { emissive: d.glow ?? 0, emissiveIntensity: d.glow ? 0.2 : 0 }), 0, 0.3, -0.06, 0.8, 0.5, 0.95, true));
  body.add(mesh(geo('box', 0.03, 0.05, 0.8), toon(d.accent), 0, 0.55, -0.06));
  const head = pivot(0, 0.3, 0.38);
  body.add(head);
  P.head = head;
  head.add(mesh(geo('sphere', 0.2, 12, 10), toon(d.accent), 0, 0, 0));
  P.eyes = addEyes(head, d, 0.07, 0.13, 0.09, 0.7);
  for (const side of [-1, 1]) {
    const ant = mesh(geo('cyl', 0.012, 0.012, 0.28, 4), toon(DARK), side * 0.07, 0.25, 0.05);
    ant.rotation.z = -side * 0.4;
    ant.rotation.x = 0.4;
    head.add(ant);
    if (d.claws) {
      const claw = mesh(geo('sphere', 0.09, 8, 6), toon(d.accent), side * 0.22, -0.05, 0.18, 1.2, 0.6, 1.5);
      head.add(claw);
    }
  }
  addHorns(head, d, 0.15, 0.05, 0.0);
  if (d.glow) body.add(mesh(geo('sphere', 0.12, 8, 6), basic(d.glow, { opacity: 0.7, additive: true }), 0, 0.33, -0.48));
  P.legs = [];
  const n = (d.legs || 6) / 2;
  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const leg = pivot(side * 0.3, 0.22, 0.22 - i * (0.5 / Math.max(1, n - 1)));
      const l = mesh(geo('cyl', 0.025, 0.02, 0.32, 4), toon(DARK), side * 0.12, -0.08, 0);
      l.rotation.z = side * 1.0;
      leg.add(l);
      root.add(leg);
      P.legs.push(leg);
    }
  }
  P.tail = addTail(root, d, 0.32, -0.45);
}

function buildBird(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  body.add(mesh(geo('sphere', 0.45, 18, 14), toon(d.body), 0, 0.5, 0, 1, 1, 1, true));
  body.add(mesh(geo('sphere', 0.34, 14, 10), toon(d.belly ?? d.body), 0, 0.42, 0.14, 1, 1, 0.9));
  const beak = mesh(geo('cone', 0.07, 0.18, 6), toon(d.accent ?? 0xff9800), 0, 0.55, 0.47);
  beak.rotation.x = Math.PI / 2;
  body.add(beak);
  P.eyes = addEyes(body, d, 0.66, 0.36, 0.14, 0.9);
  P.mouth = null;
  const tail = mesh(geo('cone', 0.12, 0.25, 4), toon(d.accent ?? d.body), 0, 0.55, -0.45);
  tail.rotation.x = -2.2;
  body.add(tail);
  P.wings = [];
  if (d.wings) P.wings = addWings(root, d, 0.6, -0.05, 1.1);
  else {
    for (const side of [-1, 1]) {
      const w = pivot(side * 0.42, 0.55, 0);
      w.add(mesh(geo('sphere', 0.2, 10, 8), toon(d.body), side * 0.04, 0, -0.03, 0.4, 0.9, 1.2));
      w.userData.side = side;
      w.userData.small = true;
      root.add(w);
      P.wings.push(w);
    }
  }
  P.legs = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.14, 0.12, 0.02);
    leg.add(mesh(geo('cyl', 0.02, 0.02, 0.14, 4), toon(d.accent ?? 0xff9800), 0, -0.04, 0));
    leg.add(mesh(geo('sphere', 0.05, 6, 4), toon(d.accent ?? 0xff9800), 0, -0.11, 0.04, 1, 0.4, 1.4));
    root.add(leg);
    P.legs.push(leg);
  }
}

function buildMushroom(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  body.add(mesh(geo('cyl', 0.26, 0.32, 0.5, 14), toon(d.body), 0, 0.3, 0, 1, 1, 1, true));
  const cap = mesh(geo('hemi', 0.5, 18), toon(d.accent), 0, 0.5, 0, 1.05, 0.75, 1.05, true);
  body.add(cap);
  const spot = toon(d.spots ?? 0xffffff);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    body.add(mesh(geo('sphere', 0.06, 8, 6), spot, Math.sin(a) * 0.32, 0.72 + (i % 2) * 0.04, Math.cos(a) * 0.32, 1, 0.45, 1));
  }
  body.add(mesh(geo('sphere', 0.07, 8, 6), spot, 0, 0.88, 0, 1, 0.4, 1));
  P.eyes = addEyes(body, d, 0.36, 0.27, 0.1, 0.75);
  P.mouth = addMouth(body, d, 0.22, 0.3, 0.1);
  P.legs = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.14, 0.08, 0.02);
    leg.add(mesh(geo('sphere', 0.09, 8, 6), toon(d.body), 0, -0.03, 0.03, 1, 0.6, 1.3));
    root.add(leg);
    P.legs.push(leg);
  }
}

function buildTurtle(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  body.add(mesh(geo('hemi', 0.5, 16), toon(d.shell, { flat: true }), 0, 0.15, -0.05, 1, 0.9, 1.1, true));
  body.add(mesh(geo('cyl', 0.5, 0.5, 0.08, 16), toon(d.accent), 0, 0.17, -0.05, 1.02, 1, 1.12));
  if (d.glow) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    body.add(mesh(geo('sphere', 0.05, 6, 4), basic(d.glow), Math.sin(a) * 0.3, 0.45, Math.cos(a) * 0.3 - 0.05));
  }
  const head = pivot(0, 0.28, 0.5);
  body.add(head);
  P.head = head;
  head.add(mesh(geo('sphere', 0.19, 12, 10), toon(d.body), 0, 0, 0, 1, 0.9, 1.1));
  P.eyes = addEyes(head, d, 0.06, 0.13, 0.08, 0.65);
  P.mouth = addMouth(head, d, -0.06, 0.18, 0.1);
  P.legs = [];
  for (const [x, z] of [[-0.32, 0.25], [0.32, 0.25], [-0.32, -0.3], [0.32, -0.3]]) {
    const leg = pivot(x, 0.12, z);
    leg.add(mesh(geo('sphere', 0.12, 8, 6), toon(d.body), 0, -0.04, 0, 1, 0.8, 1));
    root.add(leg);
    P.legs.push(leg);
  }
  P.tail = null;
}

function buildGolem(d, root, P) {
  const body = pivot(0, 0, 0);
  root.add(body);
  P.body = body;
  const bodyMat = toon(d.body, { flat: true });
  body.add(mesh(geo('dodeca', 0.42, 0), bodyMat, 0, 0.6, 0, 1.05, 0.95, 0.85, true));
  const head = pivot(0, 1.0, 0.05);
  body.add(head);
  P.head = head;
  head.add(mesh(geo('dodeca', 0.22, 0), bodyMat, 0, 0, 0, 1, 0.9, 0.9, true));
  P.eyes = addEyes(head, { ...d, eyes: { style: 'glow', size: 0.9 } }, 0.02, 0.17, 0.08, 0.8);
  if (d.teeth) P.mouth = addMouth(head, d, -0.1, 0.17, 0.14);
  if (d.moss) for (let i = 0; i < 4; i++) body.add(mesh(geo('sphere', 0.12, 8, 6), toon(d.moss), (i - 1.5) * 0.15, 0.95, -0.05 - (i % 2) * 0.1, 1.2, 0.5, 1));
  if (d.crystals) for (let i = 0; i < 4; i++) {
    const c = mesh(geo('cone', 0.06, 0.3, 5), toon(d.crystals, { emissive: d.glow ?? d.crystals, emissiveIntensity: 0.35 }), (i - 1.5) * 0.14, 0.95, -0.15);
    c.rotation.x = -0.4;
    c.rotation.z = (i - 1.5) * 0.3;
    body.add(c);
  }
  if (d.cracks) for (let i = 0; i < 5; i++) body.add(mesh(geo('box', 0.04, 0.22, 0.02), basic(d.cracks), (i - 2) * 0.13, 0.6 + (i % 2) * 0.1, 0.36));
  if (d.fur) body.add(mesh(geo('ico', 0.46, 1), toon(d.body, { flat: true }), 0, 0.62, -0.02, 1.08, 0.88, 0.85));
  if (d.glow) body.add(mesh(geo('sphere', 0.09, 8, 6), basic(d.glow), 0, 0.65, 0.36));
  addCrest(head, d, 0.17, -0.02);
  P.arms = [];
  for (const side of [-1, 1]) {
    const arm = pivot(side * 0.5, 0.85, 0);
    arm.add(mesh(geo('dodeca', 0.17, 0), toon(d.accent ?? d.body, { flat: true }), 0, -0.25, 0.02, 0.9, 1.5, 0.9));
    arm.add(mesh(geo('dodeca', 0.16, 0), bodyMat, 0, -0.52, 0.05));
    body.add(arm);
    P.arms.push(arm);
  }
  P.legs = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.2, 0.3, 0);
    leg.add(mesh(geo('dodeca', 0.15, 0), toon(d.accent ?? d.body, { flat: true }), 0, -0.15, 0, 1, 1.2, 1));
    root.add(leg);
    P.legs.push(leg);
  }
}

/** Build a creature model. Returns a THREE.Group with userData.parts and userData.plan. */
/** Extra danger features for menace ≥ 2 (horns/spikes/claws if the design lacks them) – data stays authoritative. */
function menaceDesc(desc) {
  const m = desc.menace || 0;
  if (m < 2) return desc;
  const out = { ...desc };
  if (!out.horns && desc.plan !== 'blob' && desc.plan !== 'mushroom') out.horns = { count: 2, color: desc.accent ?? DARK, size: 0.7 + m * 0.15 };
  else if (out.horns) out.horns = { ...out.horns, size: (out.horns.size || 1) * (1 + (m - 1) * 0.12) };
  if (!out.spikes) out.spikes = { count: 3 + m, color: desc.glow ?? desc.accent ?? 0x333333, size: 0.55 + m * 0.1 };
  out.claws = true;
  out.teeth = true;
  if (m >= 3 && !out.aura) out.aura = desc.glow ?? 0xff1744;
  return out;
}

function addShoulderSpikes(body, d, y, x) {
  const col = d.spikes?.color ?? d.accent ?? DARK;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const s = mesh(geo('cone', 0.05, 0.2 - i * 0.05, 6), toon(col), side * (x + i * 0.05), y + i * 0.06, -0.02 - i * 0.06);
      s.rotation.z = -side * (0.9 + i * 0.2);
      body.add(s);
    }
  }
}

export function buildCreatureModel(rawDesc) {
  const desc = menaceDesc(rawDesc);
  const root = new THREE.Group();
  const P = { body: null, head: null, legs: [], arms: [], wings: [], eyes: [], mouth: null, tail: null, aura: null };
  switch (desc.plan) {
    case 'quad': buildQuad(desc, root, P); break;
    case 'dragon': buildQuad(desc, root, P, true); break;
    case 'blob': buildBlob(desc, root, P); break;
    case 'bug': buildBug(desc, root, P); break;
    case 'bird': buildBird(desc, root, P); break;
    case 'mushroom': buildMushroom(desc, root, P); break;
    case 'turtle': buildTurtle(desc, root, P); break;
    case 'golem': buildGolem(desc, root, P); break;
    case 'biped':
    default: buildBiped(desc, root, P); break;
  }
  const menace = desc.menace || 0;
  if (menace >= 2 && desc.plan === 'biped' && P.body) addShoulderSpikes(P.body, desc, 0.78, 0.36);
  // aggressive forward lean grows with menace (cute Sprout stands upright)
  if (P.body && menace >= 1) P.body.rotation.x = 0.06 * menace;
  P.aura = addAura(root, desc);
  // ground contact shadow blob (cheap, always visible even with shadows off)
  const blob = mesh(geo('circle', 0.5, 20), basic(0x000000, { opacity: 0.22 }), 0, 0.02, 0);
  blob.rotation.x = -Math.PI / 2;
  blob.renderOrder = -1;
  root.add(blob);
  P.shadow = blob;
  // record rest poses
  root.traverse((o) => {
    o.userData.rest = { px: o.position.x, py: o.position.y, pz: o.position.z, rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z, sx: o.scale.x, sy: o.scale.y, sz: o.scale.z };
  });
  root.userData.parts = P;
  root.userData.plan = desc.plan;
  return root;
}

/** Give a view its own copy of the main body material so hit-flashes don't affect other creatures. */
export function makeFlashable(root) {
  const mats = [];
  root.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshToonMaterial && o.castShadow) {
      o.material = o.material.clone();
      o.material.userData.baseEmissive = o.material.emissive.clone();
      mats.push(o.material);
    }
  });
  root.userData.flashMats = mats;
  return mats;
}
