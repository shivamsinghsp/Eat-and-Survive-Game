import * as THREE from 'three';
import { toon, basic, geo, getGradientMap } from './Materials.js';
import { Random } from '../utils/Random.js';

/**
 * Builds a world's static scenery from its layout using instanced meshes (one draw call per prop part).
 * Vegetation sways using a tiny vertex-shader wind patch.
 */

const windUniform = { value: 0 };
export function updateWind(t) {
  windUniform.value = t;
}

function windMaterial(color, strength, opts = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: getGradientMap(), flatShading: !!opts.flat });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float wph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        #else
          float wph = 0.0;
        #endif
        float wamt = max(0.0, position.y) * ${strength.toFixed(3)};
        transformed.x += sin(uWind * 1.7 + wph) * wamt;
        transformed.z += cos(uWind * 1.3 + wph) * wamt * 0.6;`
      );
  };
  m.customProgramCacheKey = () => `wind${strength}`;
  m.userData.wind = true;
  return m;
}

// Prefab parts: [geometry, material, localMatrix params {p:[x,y,z], s:[x,y,z], r:[x,y,z]}, castShadow, colorVar]
function prefab(type, palette) {
  const P = (g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], shadow = false, colors = null) => ({ g, m, p, s, r, shadow, colors });
  switch (type) {
    case 'tree':
      return [
        P(geo('cyl', 0.22, 0.32, 2.2, 7), toon(0x7a5230), [0, 1.1, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('ico', 1.4, 1), windMaterial(0x4caf50, 0.05, { flat: true }), [0, 2.9, 0], [1, 0.9, 1], [0, 0, 0], true, [0x4caf50, 0x66bb6a, 0x43a047, 0x7cb342]),
        P(geo('ico', 1.0, 1), windMaterial(0x66bb6a, 0.05, { flat: true }), [0.6, 3.6, 0.2], [1, 0.9, 1], [0, 0, 0], true, [0x66bb6a, 0x81c784, 0x8bc34a]),
      ];
    case 'pine':
      return [
        P(geo('cyl', 0.18, 0.25, 1.2, 6), toon(0x6d4c41), [0, 0.6, 0]),
        P(geo('cone', 1.3, 2.0, 7), windMaterial(0x2e7d32, 0.04, { flat: true }), [0, 1.9, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('cone', 0.95, 1.6, 7), windMaterial(0x388e3c, 0.04, { flat: true }), [0, 2.9, 0], [1, 1, 1], [0, 0, 0], true),
      ];
    case 'snowpine':
      return [
        P(geo('cyl', 0.18, 0.25, 1.2, 6), toon(0x5d4037), [0, 0.6, 0]),
        P(geo('cone', 1.3, 2.0, 7), toon(0x2e6b4f, { flat: true }), [0, 1.9, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('cone', 1.0, 1.0, 7), toon(0xf5fbff, { flat: true }), [0, 2.55, 0], [1, 1, 1]),
        P(geo('cone', 0.8, 1.5, 7), toon(0x35795a, { flat: true }), [0, 3.0, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('cone', 0.55, 0.7, 7), toon(0xffffff, { flat: true }), [0, 3.5, 0]),
      ];
    case 'rock':
      return [P(geo('dodeca', 1.0, 0), toon(0x9e9e9e, { flat: true }), [0, 0.45, 0], [1, 0.75, 1], [0, 0, 0], true, [0x9e9e9e, 0x8d8d8d, 0xa1887f, 0xb0bec5])];
    case 'darkrock':
      return [P(geo('dodeca', 1.2, 0), toon(0x3e3432, { flat: true }), [0, 0.5, 0], [1, 0.8, 1], [0, 0, 0], true, [0x3e3432, 0x2b2422, 0x4e3b37])];
    case 'bush':
      return [
        P(geo('ico', 0.6, 1), windMaterial(0x558b2f, 0.06, { flat: true }), [0, 0.45, 0], [1, 0.8, 1], [0, 0, 0], false, [0x558b2f, 0x689f38, 0x7cb342]),
        P(geo('sphere', 0.08, 6, 4), toon(0xe53935), [0.35, 0.7, 0.3]),
      ];
    case 'mushroom':
      return [
        P(geo('cyl', 0.08, 0.1, 0.35, 6), toon(0xfff3e0), [0, 0.17, 0]),
        P(geo('hemi', 0.25, 10), toon(0xe53935), [0, 0.32, 0], [1, 0.7, 1], [0, 0, 0], false, [0xe53935, 0xff7043, 0xab47bc, 0x42a5f5]),
      ];
    case 'flower':
      return [
        P(geo('cyl', 0.015, 0.015, 0.35, 3), windMaterial(0x558b2f, 0.15), [0, 0.17, 0]),
        P(geo('sphere', 0.09, 6, 4), windMaterial(0xffeb3b, 0.15), [0, 0.37, 0], [1, 0.5, 1], [0, 0, 0], false, [0xffeb3b, 0xff4081, 0xffffff, 0xba68c8, 0xff7043, 0x4fc3f7]),
      ];
    case 'grass':
      return [P(geo('cone', 0.08, 0.45, 3), windMaterial(palette.ground2, 0.25), [0, 0.22, 0], [1, 1, 1], [0, 0, 0], false, [palette.ground, palette.ground2, 0x8bc34a])];
    case 'log':
      return [
        P(geo('cyl', 0.35, 0.35, 2.2, 8), toon(0x6d4c41), [0, 0.35, 0], [1, 1, 1], [0, 0, Math.PI / 2], true),
        P(geo('sphere', 0.15, 6, 4), toon(0x7cb342), [0.3, 0.62, 0], [2, 0.6, 1.2]),
      ];
    case 'cactus':
      return [
        P(geo('cyl', 0.35, 0.4, 2.4, 8), toon(0x43a047), [0, 1.2, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('sphere', 0.35, 8, 6), toon(0x43a047), [0, 2.4, 0]),
        P(geo('cyl', 0.18, 0.18, 0.9, 6), toon(0x4caf50), [0.55, 1.5, 0], [1, 1, 1], [0, 0, 0.0]),
        P(geo('cyl', 0.18, 0.18, 0.5, 6), toon(0x4caf50), [0.35, 1.05, 0], [1, 1, 1], [0, 0, Math.PI / 2]),
        P(geo('sphere', 0.14, 6, 4), toon(0xff4081), [0, 2.75, 0]),
      ];
    case 'mesa':
      return [
        P(geo('cyl', 1.8, 2.3, 2.5, 9), toon(0xd08850, { flat: true }), [0, 1.25, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('cyl', 1.6, 1.8, 1.4, 9), toon(0xe0a060, { flat: true }), [0, 3.2, 0], [1, 1, 1], [0, 0, 0], true),
      ];
    case 'pillar':
      return [
        P(geo('box', 1.1, 3.4, 1.1), toon(0xe6c99a, { flat: true }), [0, 1.7, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('box', 1.5, 0.35, 1.5), toon(0xd7b377, { flat: true }), [0, 3.5, 0], [1, 1, 1], [0, 0.2, 0.05], true),
        P(geo('box', 1.5, 0.3, 1.5), toon(0xd7b377, { flat: true }), [0, 0.15, 0]),
      ];
    case 'drybush':
      return [P(geo('ico', 0.45, 0), windMaterial(0xa1887f, 0.08, { flat: true }), [0, 0.3, 0], [1, 0.7, 1], [0, 0, 0], false, [0xa1887f, 0x8d6e63, 0xbcaaa4])];
    case 'dune':
      return [P(geo('hemi', 2.0, 12), toon(palette.ground2), [0, 0, 0], [1.6, 0.35, 1])];
    case 'bones':
      return [
        P(geo('cyl', 0.07, 0.07, 1.1, 5), toon(0xfafafa), [0, 0.1, 0], [1, 1, 1], [0, 0, Math.PI / 2]),
        P(geo('sphere', 0.22, 8, 6), toon(0xf5f5f5), [0.7, 0.2, 0]),
      ];
    case 'icespike':
      return [
        P(geo('cone', 0.7, 2.8, 5), toon(0x9fe3ff, { flat: true, emissive: 0x1a5a7a, emissiveIntensity: 0.4 }), [0, 1.4, 0], [1, 1, 1], [0, 0, 0], true),
        P(geo('cone', 0.4, 1.6, 5), toon(0xc8f1ff, { flat: true }), [0.5, 0.8, 0.2], [1, 1, 1], [0.2, 0, -0.3]),
      ];
    case 'snowmound':
      return [P(geo('hemi', 1.2, 12), toon(0xffffff), [0, 0, 0], [1.4, 0.45, 1])];
    case 'crystal':
      return [P(geo('ico', 0.25, 0), toon(0x80deea, { flat: true, emissive: 0x18ffff, emissiveIntensity: 0.4 }), [0, 0.3, 0], [0.6, 1.6, 0.6], [0, 0, 0], false, [0x80deea, 0xb388ff, 0x82b1ff])];
    case 'obsidian':
      return [P(geo('cone', 0.7, 2.6, 5), toon(0x1c1a24, { flat: true }), [0, 1.3, 0], [1, 1, 1], [0, 0, 0.1], true)];
    case 'ribs':
      return [0, 1, 2, 3].map((i) => P(geo('torus', 1.4, 0.14, 6, 12, Math.PI), toon(0xece2d0), [0, 0, (i - 1.5) * 0.7], [1, 1.3, 1], [0, 0, 0], true));
    case 'deadtree':
      return [
        P(geo('cyl', 0.15, 0.3, 3.0, 6), toon(0x2b2020), [0, 1.5, 0], [1, 1, 1], [0, 0, 0.08], true),
        P(geo('cyl', 0.06, 0.1, 1.4, 5), toon(0x2b2020), [0.5, 2.4, 0], [1, 1, 1], [0, 0, -0.9]),
        P(geo('cyl', 0.05, 0.09, 1.1, 5), toon(0x2b2020), [-0.4, 2.0, 0.1], [1, 1, 1], [0.2, 0, 0.9]),
      ];
    case 'emberrock':
      return [P(geo('dodeca', 0.35, 0), toon(0x3e2723, { flat: true, emissive: 0xff3d00, emissiveIntensity: 0.35 }), [0, 0.2, 0], [1, 0.8, 1])];
    default:
      return [P(geo('dodeca', 0.8, 0), toon(0x9e9e9e, { flat: true }), [0, 0.4, 0])];
  }
}

const _m = new THREE.Matrix4();
const _l = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function instanceGroup(type, items, palette, rng, shadowsOn) {
  const group = new THREE.Group();
  if (!items.length) return group;
  for (const part of prefab(type, palette)) {
    const im = new THREE.InstancedMesh(part.g, part.m, items.length);
    _l.compose(_v.set(...part.p), _q.setFromEuler(_e.set(...part.r)), _s.set(...part.s));
    items.forEach((it, i) => {
      _m.compose(_v.set(it.x, 0, it.z), _q.setFromEuler(_e.set(0, it.rot || 0, 0)), _s.setScalar(it.scale || 1));
      _m.multiply(_l);
      im.setMatrixAt(i, _m);
      if (part.colors) im.setColorAt(i, _c.setHex(part.colors[Math.floor(rng.next() * part.colors.length)]));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = shadowsOn && part.shadow;
    im.receiveShadow = false;
    im.computeBoundingSphere();
    group.add(im);
  }
  return group;
}

function groundMesh(world, layout) {
  const p = world.palette;
  const size = (layout.halfSize + 40) * 2;
  const seg = 90;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c1 = new THREE.Color(p.ground);
  const c2 = new THREE.Color(p.ground2);
  const cp = new THREE.Color(p.path);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 0.11) * Math.cos(z * 0.09) + Math.sin((x + z) * 0.05) * 0.6 + Math.sin(x * 0.37 + z * 0.29) * 0.25;
    tmp.copy(c1).lerp(c2, THREE.MathUtils.clamp(0.5 + n * 0.4, 0, 1));
    // winding paths
    const pathD = Math.min(Math.abs(z - Math.sin(x * 0.06) * 14), Math.abs(x - Math.cos(z * 0.05) * 16));
    if (pathD < 2.2) tmp.lerp(cp, 0.75 * (1 - pathD / 2.2));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    // raise terrain outside the playable square to form natural walls
    const edge = Math.max(Math.abs(x), Math.abs(z)) - layout.halfSize;
    if (edge > 0) pos.setY(i, Math.min(9, edge * 0.45) + (n + 1) * Math.min(1, edge * 0.1));
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getGradientMap() });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.userData.disposable = true;
  return mesh;
}

const HAZARD_STYLE = {
  thorns: { color: 0x3e5d1e, rim: 0x6d4c41, opacity: 0.85 },
  heat: { color: 0xff7043, rim: 0xffab40, opacity: 0.35, additive: true, pulse: true },
  quicksand: { color: 0xa1784a, rim: 0x8d6e63, opacity: 0.9, swirl: true },
  ice: { color: 0xb3e5fc, rim: 0xe1f5fe, opacity: 0.85 },
  snow: { color: 0xffffff, rim: 0xe3f2fd, opacity: 0.95 },
  frost: { color: 0x18ffff, rim: 0x80deea, opacity: 0.45, additive: true, pulse: true },
  lava: { color: 0xff5a00, rim: 0x2b1a14, opacity: 1, glow: true, pulse: true },
};

function hazardMesh(h) {
  const st = HAZARD_STYLE[h.type] || HAZARD_STYLE.thorns;
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.z);
  const rim = new THREE.Mesh(geo('circle', 1, 32), basic(st.rim, { opacity: Math.min(1, st.opacity + 0.1) }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.03;
  rim.scale.setScalar(h.r * 1.08);
  const disc = new THREE.Mesh(
    geo('circle', 1, 32),
    st.glow ? new THREE.MeshBasicMaterial({ color: st.color }) : basic(st.color, { opacity: st.opacity, additive: st.additive })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.05;
  disc.scale.setScalar(h.r);
  g.add(rim, disc);
  if (h.type === 'thorns') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = h.r * (0.3 + (i % 3) * 0.22);
      const sp = new THREE.Mesh(geo('cone', 0.12, 0.6, 4), toon(0x5d4037));
      sp.position.set(Math.sin(a) * r, 0.3, Math.cos(a) * r);
      sp.rotation.z = Math.sin(a * 3) * 0.4;
      g.add(sp);
    }
  }
  if (h.type === 'lava') {
    const glow = new THREE.Mesh(geo('circle', 1, 32), basic(0xffc400, { opacity: 0.6, additive: true }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.07;
    glow.scale.setScalar(h.r * 0.6);
    g.add(glow);
    g.userData.glow = glow;
  }
  if (h.type === 'snow') {
    const m = new THREE.Mesh(geo('hemi', 1, 12), toon(0xffffff));
    m.scale.set(h.r * 0.9, 0.25, h.r * 0.9);
    g.add(m);
  }
  if (h.type === 'frost') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = new THREE.Mesh(geo('cone', 0.2, 0.9, 4), toon(0xb2ebf2, { emissive: 0x18ffff, emissiveIntensity: 0.4 }));
      c.position.set(Math.sin(a) * h.r * 0.6, 0.4, Math.cos(a) * h.r * 0.6);
      g.add(c);
    }
  }
  g.userData.hazard = h;
  g.userData.disc = disc;
  g.userData.style = st;
  return g;
}

function pondMesh(p, palette) {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  const shore = new THREE.Mesh(geo('circle', 1, 40), toon(palette.path));
  shore.rotation.x = -Math.PI / 2;
  shore.position.y = 0.02;
  shore.scale.setScalar(p.r * 1.12);
  const water = new THREE.Mesh(geo('circle', 1, 40), new THREE.MeshToonMaterial({ color: palette.water, gradientMap: getGradientMap(), transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  water.scale.setScalar(p.r);
  water.receiveShadow = true;
  water.userData.disposeMaterial = true;
  const ripple = new THREE.Mesh(geo('ring', 0.9, 1, 40), basic(0xffffff, { opacity: 0.35, additive: true }));
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.07;
  g.add(shore, water, ripple);
  // lily pads / reeds
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const pad = new THREE.Mesh(geo('circle', 0.35, 10), toon(0x66bb6a));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(Math.sin(a) * p.r * 0.6, 0.08, Math.cos(a) * p.r * 0.6);
    g.add(pad);
  }
  g.userData.ripple = ripple;
  g.userData.r = p.r;
  return g;
}

function arenaMesh(a, world) {
  const g = new THREE.Group();
  g.position.set(a.x, 0, a.z);
  const floor = new THREE.Mesh(geo('circle', 1, 48), toon(world.palette.path));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.03;
  floor.scale.setScalar(a.radius);
  floor.receiveShadow = true;
  const rune = new THREE.Mesh(geo('ring', 0.86, 0.92, 64), basic(0xff1744, { opacity: 0.8, additive: true, side: THREE.DoubleSide }));
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = 0.06;
  rune.scale.setScalar(a.radius);
  const inner = new THREE.Mesh(geo('ring', 0.25, 0.3, 6), basic(0xff1744, { opacity: 0.7, additive: true, side: THREE.DoubleSide }));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.06;
  inner.scale.setScalar(a.radius);
  g.add(floor, rune, inner);
  const stoneMat = toon(0x78909c, { flat: true });
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const st = new THREE.Mesh(geo('box', 1.0, 2.6 + (i % 3) * 0.6, 0.9), stoneMat);
    st.position.set(Math.sin(ang) * (a.radius + 0.8), 1.3, Math.cos(ang) * (a.radius + 0.8));
    st.rotation.y = ang;
    st.castShadow = true;
    g.add(st);
    const gem = new THREE.Mesh(geo('ico', 0.22, 0), basic(0xff5252));
    gem.position.set(st.position.x, 2.9 + (i % 3) * 0.6, st.position.z);
    g.add(gem);
  }
  // dormant boss mound
  const mound = new THREE.Mesh(geo('hemi', 3.2, 16), toon(0x5d4037, { flat: true }));
  mound.scale.set(1, 0.4, 1);
  g.add(mound);
  g.userData.rune = rune;
  g.userData.inner = inner;
  g.userData.mound = mound;
  return g;
}

/** Build the full environment. Returns { group, animated, arena, dispose }. */
export function buildEnvironment(world, layout, quality) {
  const rng = new Random(world.seed + 99);
  const group = new THREE.Group();
  group.name = `world-${world.id}`;
  group.add(groundMesh(world, layout));

  const byType = new Map();
  const push = (it) => {
    if (!byType.has(it.type)) byType.set(it.type, []);
    byType.get(it.type).push(it);
  };
  for (const o of layout.obstacles) push(o);
  for (const o of layout.border) push(o);
  const density = quality.decorDensity;
  for (const d of layout.decor) if (rng.next() < density || d.type === 'dune' || d.type === 'snowmound') push(d);
  for (const [type, items] of byType) group.add(instanceGroup(type, items, world.palette, rng, quality.shadows));

  const animated = { hazards: [], ponds: [], arena: null };
  for (const p of layout.ponds) {
    const m = pondMesh(p, world.palette);
    group.add(m);
    animated.ponds.push(m);
  }
  for (const h of layout.hazards) {
    const m = hazardMesh(h);
    group.add(m);
    animated.hazards.push(m);
  }
  for (const e of layout.elites) {
    const ring = new THREE.Mesh(geo('ring', 0.97, 1, 64), basic(0xffd54f, { opacity: 0.25, additive: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(e.x, 0.05, e.z);
    ring.scale.setScalar(e.territoryRadius);
    group.add(ring);
  }
  animated.arena = arenaMesh(layout.arena, world);
  group.add(animated.arena);

  const update = (t) => {
    updateWind(t);
    for (const p of animated.ponds) {
      const k = (t * 0.35) % 1;
      p.userData.ripple.scale.setScalar(p.userData.r * (0.2 + k * 0.8));
      p.userData.ripple.material.opacity = 0.35;
    }
    for (const h of animated.hazards) {
      if (h.userData.style.pulse) h.userData.disc.scale.setScalar(h.userData.hazard.r * (0.96 + Math.sin(t * 3 + h.position.x) * 0.04));
      if (h.userData.glow) h.userData.glow.scale.setScalar(h.userData.hazard.r * (0.55 + Math.sin(t * 2 + h.position.z) * 0.1));
    }
    const a = animated.arena.userData;
    a.rune.rotation.z = t * 0.2;
    a.inner.rotation.z = -t * 0.5;
  };

  const dispose = () => {
    group.traverse((o) => {
      if (o.userData.disposable) {
        o.geometry?.dispose();
        o.material?.dispose();
      }
      if (o.isInstancedMesh) {
        o.dispose();
        if (o.material.userData.wind) o.material.dispose();
      }
      if (o.userData.disposeMaterial) o.material.dispose();
    });
  };
  return { group, update, animated, dispose };
}
