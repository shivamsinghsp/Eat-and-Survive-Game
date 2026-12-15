// Procedural animation driven by entity state: idle, walk, run, eat, attack, hurt, death, ability, evolve.
const ACTION_TIME = { eat: 0.3, attack: 0.28, hurt: 0.25, ability: 0.5, evolve: 1.2, death: 0.7 };

function rest(o) {
  const r = o.userData.rest;
  o.position.set(r.px, r.py, r.pz);
  o.rotation.set(r.rx, r.ry, r.rz);
  o.scale.set(r.sx, r.sy, r.sz);
}

export function animateCreature(view, e, dt, time, cfg = {}) {
  const P = view.userData.parts;
  const st = (view.userData.animState ||= { phase: Math.random() * 6, blink: 2 + Math.random() * 3, blinkT: 0, seed: Math.random() * 10 });
  const speed01 = Math.min(1.6, e.anim.speed01 || 0);
  const cycle = speed01 > 0.75 ? cfg.runCycle || 15 : cfg.walkCycle || 10;
  st.phase += dt * cycle * Math.min(1, speed01 + 0.05) * (speed01 > 0.05 ? 1 : 0);
  const ph = st.phase;
  const t = time + st.seed;
  const idleBob = cfg.idleBob ?? 0.05;
  const plan = view.userData.plan;

  // action timing
  let action = e.anim.action;
  const at = e.anim.time;
  const dur = ACTION_TIME[action];
  if (dur && at > dur && action !== 'death') {
    e.anim.action = 'idle';
    action = 'idle';
  }
  const k = dur ? Math.min(1, at / dur) : 0;
  const pulse = dur ? Math.sin(k * Math.PI) : 0;

  // body
  if (P.body) {
    rest(P.body);
    const bob = Math.abs(Math.sin(ph)) * 0.06 * speed01 + Math.sin(t * 3) * idleBob * (1 - Math.min(1, speed01));
    P.body.position.y += bob;
    if (plan === 'blob') {
      const hop = Math.abs(Math.sin(ph * 0.6)) * speed01;
      P.body.position.y += hop * 0.2;
      P.body.scale.y *= 1 + Math.sin(t * 4) * 0.05 - hop * 0.1;
      P.body.scale.x *= 1 - Math.sin(t * 4) * 0.03 + hop * 0.05;
    }
    P.body.rotation.z += Math.sin(ph) * 0.05 * speed01;
    P.body.rotation.x += speed01 * 0.08;
    if (action === 'eat') {
      P.body.position.z += pulse * 0.15;
      P.body.scale.y *= 1 - pulse * 0.12;
      P.body.scale.x *= 1 + pulse * 0.1;
    } else if (action === 'attack') {
      P.body.position.z += pulse * 0.22;
      P.body.rotation.x += pulse * 0.25;
    } else if (action === 'hurt') {
      P.body.rotation.x -= pulse * 0.3;
      P.body.scale.setScalar(P.body.scale.x * (1 + pulse * 0.08));
    } else if (action === 'ability') {
      P.body.rotation.y += k * Math.PI * 2;
      P.body.position.y += pulse * 0.25;
    } else if (action === 'evolve') {
      P.body.rotation.y += k * Math.PI * 4;
      P.body.position.y += pulse * 0.4;
    }
  }
  if (P.head) {
    rest(P.head);
    P.head.rotation.x += Math.sin(t * 2) * 0.04;
    if (action === 'eat') P.head.rotation.x += pulse * 0.4;
  }
  // legs
  for (let i = 0; i < P.legs.length; i++) {
    const leg = P.legs[i];
    rest(leg);
    const off = plan === 'bug' ? (i % 2) * Math.PI + Math.floor(i / 2) * 1.2 : i % 2 === 0 ? 0 : Math.PI;
    const diag = P.legs.length === 4 && i >= 2 ? Math.PI : 0;
    const sw = Math.sin(ph + off + diag);
    if (plan === 'bug') leg.rotation.y += sw * 0.5 * Math.min(1, speed01 + 0.1);
    else {
      leg.rotation.x += sw * 0.7 * speed01;
      leg.position.y += Math.max(0, -Math.cos(ph + off + diag)) * 0.06 * speed01;
    }
  }
  for (let i = 0; i < P.arms.length; i++) {
    const arm = P.arms[i];
    rest(arm);
    arm.rotation.x += Math.sin(ph + (i ? 0 : Math.PI)) * 0.5 * speed01 + Math.sin(t * 2 + i) * 0.05;
    if (action === 'attack') arm.rotation.x -= pulse * 1.6;
    if (action === 'ability') arm.rotation.z += (i ? -1 : 1) * pulse * 1.2;
  }
  for (const w of P.wings) {
    rest(w);
    const side = w.userData.side || 1;
    const amp = w.userData.small ? 0.5 : 0.35;
    const f = w.userData.small ? 10 : 4;
    w.rotation.z += side * (Math.sin(t * f * (speed01 > 0.5 ? 1.6 : 1)) * amp + 0.15);
  }
  if (P.tail) {
    rest(P.tail);
    P.tail.rotation.y += Math.sin(t * 4 + ph * 0.5) * 0.35;
    const flame = P.tail.getObjectByName('flame');
    if (flame) flame.scale.setScalar(1 + Math.sin(t * 20) * 0.15);
  }
  if (P.mouth) {
    rest(P.mouth);
    const open = action === 'eat' ? pulse : action === 'attack' ? pulse * 0.7 : 0;
    P.mouth.scale.y *= 1 + open * 3;
    P.mouth.scale.x *= 1 + open * 0.4;
  }
  // blink
  st.blink -= dt;
  if (st.blink <= 0) {
    st.blinkT = 0.12;
    st.blink = 2.5 + Math.random() * 3;
  }
  if (st.blinkT > 0) st.blinkT -= dt;
  for (const eye of P.eyes) {
    rest(eye);
    if (st.blinkT > 0 && action !== 'death') eye.scale.y *= 0.15;
    if (action === 'death') eye.scale.y *= 0.2;
  }
  if (P.aura) {
    rest(P.aura);
    P.aura.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    P.aura.rotation.y = t * 0.8;
  }
  // root-level transforms: death tip-over + shrink
  view.rotation.z = 0;
  if (action === 'death') {
    const d = Math.min(1, at / ACTION_TIME.death);
    view.rotation.z = d * 1.4;
    view.userData.deathScale = 1 - d * 0.8;
  } else view.userData.deathScale = 1;

  // hit flash
  const mats = view.userData.flashMats;
  if (mats) {
    const f = Math.max(0, e.hitFlash || 0) * (e.kind === 'player' ? 2.2 : 1.4);
    const extra = view.userData.extraGlow || 0;
    for (const m of mats) {
      const b = m.userData.baseEmissive;
      m.emissive.setRGB(b.r + f + extra, b.g + f + extra * 0.8, b.b + f + extra * 0.5);
    }
  }
}
