import * as THREE from 'three';

// Shared toon materials & geometries. Caching keeps GPU state changes and memory low.
let gradientMap = null;
export function getGradientMap() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
  gradientMap = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

const matCache = new Map();
/** Cached toon material. opts: emissive (hex), emissiveIntensity, transparent, opacity, flat */
export function toon(color, opts = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? ''}|${opts.opacity ?? 1}|${opts.flat ? 1 : 0}|${opts.side ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: getGradientMap(),
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
      flatShading: !!opts.flat,
      side: opts.side ?? THREE.FrontSide,
    });
    matCache.set(key, m);
  }
  return m;
}

const basicCache = new Map();
export function basic(color, opts = {}) {
  const key = `${color}|${opts.opacity ?? 1}|${opts.additive ? 1 : 0}|${opts.side ?? 0}`;
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: (opts.opacity ?? 1) < 1 || !!opts.additive,
      opacity: opts.opacity ?? 1,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !opts.additive && (opts.opacity ?? 1) >= 1,
      side: opts.side ?? THREE.FrontSide,
    });
    basicCache.set(key, m);
  }
  return m;
}

const geoCache = new Map();
export function geo(kind, ...args) {
  const key = `${kind}|${args.join(',')}`;
  let g = geoCache.get(key);
  if (g) return g;
  switch (kind) {
    case 'sphere': g = new THREE.SphereGeometry(args[0] ?? 0.5, args[1] ?? 16, args[2] ?? 12); break;
    case 'hemi': g = new THREE.SphereGeometry(args[0] ?? 0.5, args[1] ?? 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); break;
    case 'cone': g = new THREE.ConeGeometry(args[0] ?? 0.2, args[1] ?? 0.5, args[2] ?? 8); break;
    case 'cyl': g = new THREE.CylinderGeometry(args[0] ?? 0.2, args[1] ?? 0.2, args[2] ?? 1, args[3] ?? 10); break;
    case 'box': g = new THREE.BoxGeometry(args[0] ?? 1, args[1] ?? 1, args[2] ?? 1); break;
    case 'dodeca': g = new THREE.DodecahedronGeometry(args[0] ?? 0.5, args[1] ?? 0); break;
    case 'ico': g = new THREE.IcosahedronGeometry(args[0] ?? 0.5, args[1] ?? 0); break;
    case 'torus': g = new THREE.TorusGeometry(args[0] ?? 0.5, args[1] ?? 0.1, args[2] ?? 8, args[3] ?? 24, args[4] ?? Math.PI * 2); break;
    case 'ring': g = new THREE.RingGeometry(args[0] ?? 0.8, args[1] ?? 1, args[2] ?? 48); break;
    case 'circle': g = new THREE.CircleGeometry(args[0] ?? 1, args[1] ?? 32); break;
    case 'plane': g = new THREE.PlaneGeometry(args[0] ?? 1, args[1] ?? 1); break;
    case 'wing': {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.5, 0.55, 1.0, 0.35);
      s.lineTo(0.8, 0.1);
      s.lineTo(0.95, -0.15);
      s.lineTo(0.6, -0.05);
      s.lineTo(0.55, -0.3);
      s.lineTo(0.3, -0.1);
      s.lineTo(0, 0);
      g = new THREE.ShapeGeometry(s);
      break;
    }
    default: throw new Error(`geo: unknown kind ${kind}`);
  }
  geoCache.set(key, g);
  return g;
}
