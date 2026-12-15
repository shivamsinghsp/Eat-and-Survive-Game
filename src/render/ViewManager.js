import * as THREE from 'three';
import { buildCreatureModel, makeFlashable } from './CreatureFactory.js';
import { animateCreature } from './CreatureAnimator.js';
import { basic, toon, geo } from './Materials.js';
import { KeyedPool } from '../utils/ObjectPool.js';
import { EV } from '../core/Events.js';
import { getForm } from '../data/evolutions.js';
import { getCreature } from '../data/creatures.js';
import { BALANCE } from '../data/balance.js';

// Solid (non-additive) rings read clearly on every ground colour, including green grass and white snow.
const IND_EDIBLE = new THREE.MeshBasicMaterial({ color: 0x00e676, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
const IND_DANGER = new THREE.MeshBasicMaterial({ color: 0xff1744, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
const IND_OUTLINE = new THREE.MeshBasicMaterial({ color: 0x10202a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });

/** "!" danger badge texture (drawn once). */
let dangerTexture = null;
function getDangerTexture() {
  if (dangerTexture || typeof document === 'undefined') return dangerTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ff1744';
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 32, 35);
  dangerTexture = new THREE.CanvasTexture(c);
  dangerTexture.colorSpace = THREE.SRGBColorSpace;
  return dangerTexture;
}

/** Cached "Lv N" tag textures (danger = red, neutral = light). */
const levelTexCache = new Map();
function getLevelTexture(level, danger) {
  const key = `${level}|${danger ? 1 : 0}`;
  if (levelTexCache.has(key) || typeof document === 'undefined') return levelTexCache.get(key) || null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = danger ? 'rgba(160,0,30,0.92)' : 'rgba(20,14,44,0.85)';
  g.beginPath();
  g.roundRect(4, 4, 120, 40, 18);
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = danger ? '#ff8a9a' : 'rgba(255,255,255,0.6)';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`Lv ${level}`, 64, 26);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  levelTexCache.set(key, tex);
  return tex;
}

function arrowMesh(color) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.55);
  s.lineTo(0.42, -0.25);
  s.lineTo(0, -0.05);
  s.lineTo(-0.42, -0.25);
  s.closePath();
  const geo2 = new THREE.ShapeGeometry(s);
  const m = new THREE.Mesh(geo2, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.97, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.01;
  // dark outline so the arrow reads on any ground colour
  const o = new THREE.Mesh(geo2, new THREE.MeshBasicMaterial({ color: 0x0b0820, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  o.rotation.x = -Math.PI / 2;
  o.scale.setScalar(1.3);
  o.renderOrder = 3;
  const holder = new THREE.Group();
  holder.add(o, m);
  holder.renderOrder = 4;
  m.renderOrder = 4;
  return holder;
}
const PLAYER_ANIM = { idleBob: 0.05, walkCycle: 11, runCycle: 15 };

/**
 * Presentation of simulation entities: creature/player/boss views (pooled per species), food,
 * pickups, projectiles, boss telegraphs and the world portal. Reads entity state every frame.
 */
export class ViewManager {
  constructor(scene, bus) {
    this.scene = scene;
    this.bus = bus;
    this.root = new THREE.Group();
    this.root.name = 'entities';
    scene.add(this.root);
    this.session = null;
    this.views = new Map(); // entity.id -> view
    this.pool = new KeyedPool((defId) => {
      const def = defId.startsWith('form:') ? getForm(defId.slice(5)) : getCreature(defId);
      const v = buildCreatureModel(def.model);
      makeFlashable(v);
      v.userData.poolKey = defId;
      return v;
    }, 12);
    this.playerView = null;
    this.foodMesh = null;
    this.pickupMeshes = new Map();
    this.projMeshes = [];
    this.projPool = [];
    this.telegraphMesh = null;
    this.laneMesh = null;
    this.portal = null;
    this.time = 0;
    this.shadowsOn = true;
    this.foodArrow = arrowMesh(0x00e676);
    this.dangerArrow = arrowMesh(0xff1744);
    this.foodArrow.visible = this.dangerArrow.visible = false;
    this.root.add(this.foodArrow, this.dangerArrow);
    const on = (e, f) => bus.on(e, f);
    on(EV.CREATURE_SPAWNED, ({ creature }) => this.session && this._addView(creature));
    on(EV.CREATURE_REMOVED, ({ creature }) => this._removeView(creature));
    on(EV.EVOLUTION_APPLIED, () => this.rebuildPlayer());
    on(EV.PORTAL_OPENED, (e) => this._makePortal(e.x, e.z));
  }

  attach(session) {
    this.detach();
    this.session = session;
    for (const c of session.creatures) this._addView(c);
    this.rebuildPlayer();
    this._buildFood();
  }

  detach() {
    this.foodArrow.visible = this.dangerArrow.visible = false;
    for (const [, v] of this.views) this._release(v);
    this.views.clear();
    if (this.playerView) {
      this.playerView.removeFromParent();
      this._disposeView(this.playerView);
      this.playerView = null;
    }
    if (this.foodMesh) {
      this.foodMesh.forEach((m) => m.removeFromParent());
      this.foodMesh = null;
    }
    for (const m of this.pickupMeshes.values()) m.removeFromParent();
    this.pickupMeshes.clear();
    for (const m of this.projMeshes) {
      m.removeFromParent();
      this.projPool.push(m);
    }
    this.projMeshes.length = 0;
    this.telegraphMesh?.removeFromParent();
    this.laneMesh?.removeFromParent();
    if (this.portal) {
      this.portal.removeFromParent();
      this.portal = null;
    }
    // species pools belong to a world; drop them to free memory on world change
    this.pool.drain((v) => this._disposeView(v));
    this.session = null;
  }

  _disposeView(v) {
    for (const m of v.userData.flashMats || []) m.dispose();
  }

  _release(v) {
    v.removeFromParent();
    if (!this.pool.release(v.userData.poolKey, v)) this._disposeView(v);
  }

  _setShadows(v) {
    v.traverse((o) => {
      if (o.isMesh && o.userData.castsShadow === undefined) o.userData.castsShadow = o.castShadow;
      if (o.isMesh) o.castShadow = this.shadowsOn && o.userData.castsShadow;
    });
  }

  _addView(c) {
    if (this.views.has(c.id)) return;
    const v = this.pool.acquire(c.defId);
    v.userData.entity = c;
    v.userData.spawnT = 0;
    v.userData.animState = null;
    if (!v.userData.indicator) {
      const ind = new THREE.Group();
      const outline = new THREE.Mesh(geo('ring', 0.54, 0.84, 40), IND_OUTLINE);
      const ring = new THREE.Mesh(geo('ring', 0.58, 0.8, 40), IND_EDIBLE);
      outline.rotation.x = ring.rotation.x = -Math.PI / 2;
      outline.position.y = 0.045;
      ring.position.y = 0.055;
      outline.renderOrder = 1;
      ring.renderOrder = 2;
      ind.add(outline, ring);
      ind.userData.ring = ring;
      v.add(ind);
      v.userData.indicator = ind;
      if (typeof document !== 'undefined') {
        const tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
        tag.renderOrder = 21;
        tag.visible = false;
        v.add(tag);
        v.userData.levelTag = tag;
      }
      const tex = getDangerTexture();
      if (tex) {
        const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        badge.renderOrder = 20;
        badge.visible = false;
        v.add(badge);
        v.userData.badge = badge;
      }
    }
    this._setShadows(v);
    this.root.add(v);
    this.views.set(c.id, v);
  }

  _removeView(c) {
    const v = this.views.get(c.id);
    if (!v) return;
    this.views.delete(c.id);
    this._release(v);
  }

  rebuildPlayer() {
    const s = this.session;
    if (!s) return;
    if (this.playerView) {
      this.playerView.removeFromParent();
      this._disposeView(this.playerView);
    }
    const form = s.player.form;
    const v = buildCreatureModel(form.model);
    makeFlashable(v);
    // player marker ring so the hero is always easy to find
    const ring = new THREE.Mesh(geo('ring', 0.62, 0.72, 40), basic(0x7dffd6, { opacity: 0.55, additive: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.name = 'marker';
    v.add(ring);
    v.userData.rest = v.userData.rest || {};
    this._setShadows(v);
    this.playerView = v;
    this.root.add(v);
  }

  _buildFood() {
    const s = this.session;
    const n = s.foods.length;
    if (!n) return;
    const def = s.worldDef.food;
    const fruit = new THREE.InstancedMesh(geo('sphere', 0.22, 10, 8), toon(def.color, { emissive: def.color, emissiveIntensity: 0.25 }), n * 3);
    const leaf = new THREE.InstancedMesh(geo('ico', 0.35, 0), toon(0x558b2f, { flat: true }), n);
    this.foodMesh = [fruit, leaf];
    this.root.add(fruit, leaf);
    this._foodDirty = true;
  }

  _updateFood() {
    const s = this.session;
    if (!this.foodMesh) return;
    const [fruit, leaf] = this.foodMesh;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    s.foods.forEach((f, i) => {
      const k = f.available ? 1 : 0.001;
      const bob = Math.sin(this.time * 2 + i) * 0.05;
      m.compose(p.set(f.position.x, 0.25, f.position.z), q.identity(), sc.set(1.2, 0.6, 1.2));
      leaf.setMatrixAt(i, m);
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1 + i;
        m.compose(p.set(f.position.x + Math.sin(a) * 0.2, 0.5 + bob + j * 0.05, f.position.z + Math.cos(a) * 0.2), q.identity(), sc.setScalar(k));
        fruit.setMatrixAt(i * 3 + j, m);
      }
    });
    fruit.instanceMatrix.needsUpdate = true;
    leaf.instanceMatrix.needsUpdate = true;
  }

  _makePortal(x, z) {
    if (this.portal) this.portal.removeFromParent();
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const ring = new THREE.Mesh(geo('torus', 2.2, 0.25, 10, 40), toon(0xb388ff, { emissive: 0x7c4dff, emissiveIntensity: 0.8 }));
    ring.position.y = 2.6;
    const swirl = new THREE.Mesh(geo('circle', 2.1, 40), basic(0x40c4ff, { opacity: 0.6, additive: true, side: THREE.DoubleSide }));
    swirl.position.y = 2.6;
    const base = new THREE.Mesh(geo('ring', 1.6, 2.6, 40), basic(0xb388ff, { opacity: 0.5, additive: true, side: THREE.DoubleSide }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.06;
    g.add(ring, swirl, base);
    g.userData = { ring, swirl, base };
    this.portal = g;
    this.root.add(g);
  }

  _updateProjectiles() {
    const list = this.session.bossController.projectiles;
    while (this.projMeshes.length < list.length) {
      let m = this.projPool.pop();
      if (!m) {
        m = new THREE.Mesh(geo('sphere', 1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const glow = new THREE.Mesh(geo('sphere', 1.8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.add(glow);
      }
      this.root.add(m);
      this.projMeshes.push(m);
    }
    while (this.projMeshes.length > list.length) {
      const m = this.projMeshes.pop();
      m.removeFromParent();
      this.projPool.push(m);
    }
    for (let i = 0; i < list.length; i++) {
      const pr = list[i];
      const m = this.projMeshes[i];
      m.position.set(pr.x, 1.0, pr.z);
      m.scale.setScalar(pr.radius * 0.6);
      m.material.color.setHex(pr.color);
      m.children[0].material.color.setHex(pr.color);
    }
  }

  _updateTelegraph() {
    const b = this.session.boss;
    const t = b && b.alive ? b.telegraph : null;
    if (!t || (t.kind !== 'slam' && t.kind !== 'charge')) {
      this.telegraphMesh?.removeFromParent();
      this.laneMesh?.removeFromParent();
      return;
    }
    const k = Math.min(1, t.time / t.total);
    if (t.kind === 'slam') {
      if (!this.telegraphMesh) {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(geo('ring', 0.93, 1, 48), basic(0xff1744, { opacity: 0.9, side: THREE.DoubleSide }));
        const fill = new THREE.Mesh(geo('circle', 1, 48), basic(0xff1744, { opacity: 0.35, side: THREE.DoubleSide }));
        outer.rotation.x = fill.rotation.x = -Math.PI / 2;
        outer.position.y = 0.09;
        fill.position.y = 0.08;
        g.add(outer, fill);
        g.userData.fill = fill;
        this.telegraphMesh = g;
      }
      const g = this.telegraphMesh;
      if (!g.parent) this.root.add(g);
      g.position.set(t.x, 0, t.z);
      g.scale.setScalar(t.radius);
      g.userData.fill.scale.setScalar(Math.max(0.01, k));
    } else {
      if (!this.laneMesh) {
        this.laneMesh = new THREE.Mesh(geo('plane', 1, 1), basic(0xff1744, { opacity: 0.4, side: THREE.DoubleSide }));
        this.laneMesh.rotation.x = -Math.PI / 2;
      }
      const m = this.laneMesh;
      if (!m.parent) this.root.add(m);
      if (t.time < t.total) {
        const len = t.length * Math.max(0.15, k);
        m.scale.set(t.width, len, 1);
        m.position.set(t.x + t.dirX * len * 0.5, 0.09, t.z + t.dirZ * len * 0.5);
        m.rotation.z = Math.atan2(t.dirX, t.dirZ);
      } else m.removeFromParent();
    }
  }

  _updatePickups() {
    const s = this.session;
    const seen = new Set();
    for (const k of s.pickups) {
      seen.add(k.id);
      let m = this.pickupMeshes.get(k.id);
      if (!m) {
        const color = k.type === 'heal' ? 0xff4081 : 0x40c4ff;
        m = new THREE.Mesh(geo('ico', 0.35, 0), toon(color, { emissive: color, emissiveIntensity: 0.6, flat: true }));
        const glow = new THREE.Mesh(geo('sphere', 0.7, 10, 8), basic(color, { opacity: 0.25, additive: true }));
        m.add(glow);
        this.pickupMeshes.set(k.id, m);
        this.root.add(m);
      }
      m.position.set(k.position.x, 0.7 + Math.sin(this.time * 3 + k.id) * 0.2, k.position.z);
      m.rotation.y = this.time * 2;
      m.visible = k.life > 3 || Math.sin(this.time * 20) > 0;
    }
    for (const [id, m] of this.pickupMeshes) {
      if (!seen.has(id)) {
        m.removeFromParent();
        this.pickupMeshes.delete(id);
      }
    }
  }

  update(dt, camera) {
    const s = this.session;
    if (!s) return;
    this.time += dt;
    const camX = camera.position.x;
    const camZ = camera.position.z;
    const cullD2 = BALANCE.ai.animationCullDistance ** 2;
    const p = s.player;
    for (const [, v] of this.views) {
      const c = v.userData.entity;
      const scale = c.size * (v.userData.deathScale ?? 1);
      v.userData.spawnT = Math.min(1, (v.userData.spawnT || 0) + dt * 3);
      const pop = v.userData.spawnT < 1 ? 1 - Math.pow(1 - v.userData.spawnT, 3) : 1;
      v.position.set(c.position.x, 0, c.position.z);
      v.rotation.y = c.heading;
      v.scale.setScalar(Math.max(0.001, scale * pop));
      const dx = c.position.x - camX;
      const dz = c.position.z - camZ;
      if (dx * dx + dz * dz < cullD2) animateCreature(v, c, dt, this.time, c.def.animations);
      // frozen/stunned tint
      v.userData.extraGlow = c.stunTimer > 0 ? 0.25 : 0;
      const ind = v.userData.indicator;
      if (ind) {
        const rel = c.alive ? this.relation(c, p) : 0;
        ind.visible = rel !== 0;
        if (rel) {
          ind.userData.ring.material = rel > 0 ? IND_EDIBLE : IND_DANGER;
          const pulse = rel > 0 ? 1 + Math.sin(this.time * 6 + c.id) * 0.07 : 1;
          ind.scale.setScalar(pulse);
        }
        const tag = v.userData.levelTag;
        if (tag) {
          const near = dx * dx + dz * dz < 900;
          tag.visible = c.alive && rel <= 0 && c.kind !== 'boss' && near && c.category !== 'tiny';
          if (tag.visible) {
            const danger = rel < 0;
            const key = `${c.level}|${danger}`;
            if (tag.userData.key !== key) {
              tag.material.map = getLevelTexture(c.level, danger);
              tag.material.needsUpdate = true;
              tag.userData.key = key;
            }
            const k = 1 / Math.max(0.3, c.size);
            tag.scale.set(1.5 * k, 0.56 * k, 1);
            tag.position.y = 1.25 + 0.35 / Math.max(0.3, c.size) + (danger ? 0.8 * k : 0);
          }
        }
        const badge = v.userData.badge;
        if (badge) {
          badge.visible = rel < 0 && c.kind !== 'boss';
          if (badge.visible) {
            // constant on-screen size regardless of creature size
            const k = 0.9 / Math.max(0.3, c.size);
            badge.scale.setScalar(k * (1 + Math.sin(this.time * 8) * 0.08));
            badge.position.y = 1.25 + 0.35 / Math.max(0.3, c.size);
          }
        }
      }
    }
    const pv = this.playerView;
    if (pv) {
      pv.position.set(p.position.x, 0, p.position.z);
      pv.rotation.y = p.heading;
      pv.scale.setScalar(p.visualSize * (pv.userData.deathScale ?? 1));
      pv.visible = !(p.invulnTimer > 0.6 && Math.sin(this.time * 30) > 0.3);
      pv.userData.extraGlow = p.isDashing ? 0.35 : 0;
      animateCreature(pv, p, dt, this.time, PLAYER_ANIM);
      const marker = pv.getObjectByName('marker');
      if (marker) marker.rotation.z = this.time;
    }
    this._updateGuides(p);
    this._updateFood();
    this._updatePickups();
    this._updateProjectiles();
    this._updateTelegraph();
    if (this.portal) {
      const u = this.portal.userData;
      u.ring.rotation.z = this.time;
      u.swirl.rotation.z = -this.time * 2;
      u.swirl.lookAt(camera.position);
      u.ring.lookAt(camera.position);
      u.base.scale.setScalar(1 + Math.sin(this.time * 3) * 0.08);
    }
  }

  /** Ground arrows around the player: green → nearest edible creature, red → nearest nearby threat. */
  _updateGuides(p) {
    const s = this.session;
    let food = null;
    let foodD = 40 * 40;
    let danger = null;
    let dangerD = 14 * 14;
    for (const c of s.creatures) {
      if (!c.alive) continue;
      const d = c.position.distanceToSquared(p.position);
      const rel = this.relation(c, p);
      if (rel > 0 && d < foodD) {
        foodD = d;
        food = c;
      } else if (rel < 0 && d < dangerD + c.radius * c.radius * 4) {
        dangerD = d;
        danger = c;
      }
    }
    const place = (arrow, target, minDist) => {
      if (!p.alive || !target) {
        arrow.visible = false;
        return;
      }
      const dx = target.position.x - p.position.x;
      const dz = target.position.z - p.position.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        arrow.visible = false;
        return;
      }
      arrow.visible = true;
      const r = p.radius * (p.visualSize / p.size) + 1.0;
      arrow.position.set(p.position.x + (dx / d) * r, 0.12, p.position.z + (dz / d) * r);
      arrow.rotation.y = Math.atan2(dx, dz) + Math.PI; // shape points along -z after the x-rotation
      arrow.scale.setScalar((0.8 + p.visualSize * 0.25) * (1 + Math.sin(this.time * 6) * 0.08));
    };
    place(this.foodArrow, food, p.radius + (food?.radius || 0) + 2.5);
    place(this.dangerArrow, danger, 0);
  }

  /** +1 edible by the player, -1 dangerous to the player, 0 neutral. */
  relation(c, p) {
    if (c.kind !== 'boss' && p.size >= c.size * BALANCE.eat.sizeRatio) return 1;
    const ai = c.def.aiType;
    if (c.kind === 'boss' || ((ai === 'predator' || ai === 'elite') && c.size >= p.size * 0.85)) return -1;
    if (c.aggroTimer > 0 && c.aggroTarget === p) return -1;
    return 0;
  }

  setShadows(on) {
    this.shadowsOn = on;
    for (const [, v] of this.views) this._setShadows(v);
    if (this.playerView) this._setShadows(this.playerView);
  }

  stats() {
    return { views: this.views.size, pooled: [...this.pool.map.values()].reduce((a, l) => a + l.length, 0) };
  }
}
