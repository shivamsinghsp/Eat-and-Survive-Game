import { el, hex } from './dom.js';
import { t } from '../core/I18n.js';
import { xpForLevel, BALANCE } from '../data/balance.js';
import { getAbility } from '../data/abilities.js';
import { EVOLUTION_TREE } from '../data/evolutions.js';
import { EatingSystem } from '../systems/EatingSystem.js';
import { ELEMENT_ICON } from './EvolutionScreen.js';
import { CreatureAI } from '../systems/CreatureAI.js';

/**
 * In-game HUD. DOM writes are diffed (only changed values touch the DOM) to avoid layout thrash.
 * Layout keeps the centre of the screen clear for gameplay.
 */
export class GameHUD {
  constructor(root, game) {
    this.game = game;
    this.cache = {};
    this.node = el('section', { class: 'hud', id: 'hud' });
    this.portrait = el('img', { class: 'hud-portrait', alt: '' });
    this.name = el('div', { class: 'hud-name' });
    this.level = el('div', { class: 'hud-level' });
    this.hpFill = el('div', { class: 'bar-fill hp' });
    this.hpGhost = el('div', { class: 'bar-ghost' });
    this.hpText = el('span', { class: 'bar-text' });
    this.xpFill = el('div', { class: 'bar-fill xp' });
    this.xpText = el('span', { class: 'bar-text' });
    this.evoDots = el('div', { class: 'evo-dots' });
    this.evoHint = el('div', { class: 'evo-hint' });
    this.missionMini = el('div', { class: 'mission-mini' });
    const tl = el('div', { class: 'hud-tl' },
      el('div', { class: 'hud-id' }, el('div', { class: 'portrait-wrap' }, this.portrait, this.level), el('div', { class: 'hud-bars' }, this.name,
        el('div', { class: 'bar' }, this.hpGhost, this.hpFill, this.hpText),
        el('div', { class: 'bar small' }, this.xpFill, this.xpText),
        this.evoDots, this.evoHint, this.missionMini)));
    this.bossWrap = el('div', { class: 'boss-bar hidden' });
    this.bossName = el('div', { class: 'boss-name' });
    this.bossFill = el('div', { class: 'bar-fill boss' });
    this.bossWrap.append(this.bossName, el('div', { class: 'bar boss' }, this.bossFill));
    this.missionTitle = el('div', { class: 'mission-title' });
    this.missionDesc = el('div', { class: 'mission-desc' });
    this.missionFill = el('div', { class: 'bar-fill mission' });
    this.mission = el('div', { class: 'mission-card' }, el('div', { class: 'mission-label', text: `🎯 ${t('mission')}` }), this.missionTitle, this.missionDesc, el('div', { class: 'bar tiny' }, this.missionFill));
    this.fps = el('div', { class: 'fps hidden' });
    this.pauseBtn = el('button', { class: 'icon-btn pause-btn', 'aria-label': 'Pause', onclick: () => game.pause() }, '❚❚');
    const tr = el('div', { class: 'hud-tr' }, el('div', { class: 'row' }, this.fps, this.pauseBtn), this.mission);
    this.minimap = el('canvas', { class: 'minimap', width: 150, height: 150 });
    this.abilityIcon = el('div', { class: 'ab-icon' });
    this.abilityCd = el('div', { class: 'ab-cd' });
    this.abilityKey = el('div', { class: 'ab-key', text: 'SPACE' });
    this.abilityBtn = el('button', { class: 'ability-slot primary', id: 'btn-ability', 'aria-label': 'Ability' }, this.abilityIcon, this.abilityCd, this.abilityKey);
    this.dashCd = el('div', { class: 'ab-cd' });
    this.dashBtn = el('button', { class: 'ability-slot dash', id: 'btn-dash', 'aria-label': 'Dash' }, el('div', { class: 'ab-icon', text: '💨' }), this.dashCd, el('div', { class: 'ab-key', text: 'SHIFT' }));
    this.evolveBtn = el('button', { class: 'evolve-btn hidden', id: 'btn-evolve-touch', onclick: () => game.openEvolution() }, el('span', { text: `🧬 ${t('evolve')}` }), el('small', { class: 'desk-only', text: t('pressE') }));
    const br = el('div', { class: 'hud-br' }, this.evolveBtn, el('div', { class: 'ability-row' }, this.dashBtn, this.abilityBtn));
    this.joyZone = el('div', { id: 'joy-zone', class: 'joy-zone' });
    this.coach = el('div', { class: 'coach hidden' });
    this.legend = el('div', { class: 'map-legend' },
      el('span', { class: 'lg lg-edible', text: t('edible') }),
      el('span', { class: 'lg lg-danger', text: t('danger') }));
    this.node.append(this.joyZone, tl, this.bossWrap, tr, el('div', { class: 'hud-bl' }, this.legend, this.minimap), br, this.coach);
    this.coachShown = new Set();
    this.coachTimer = 0;
    root.appendChild(this.node);
    this.mapTimer = 0;
    this.ctx = this.minimap.getContext('2d');
  }

  _set(key, value, fn) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    fn(value);
  }

  show() {
    this.cache = {};
    this.node.classList.add('visible');
  }
  hide() {
    this.node.classList.remove('visible');
  }

  update(dt) {
    const g = this.game;
    const s = g.gm.session;
    if (!s) return;
    const p = s.player;
    // identity
    this._set('form', p.formId, () => {
      const url = g.portraits.get(`form:${p.formId}`, p.form.model);
      if (url) this.portrait.src = url;
      this.name.textContent = `${ELEMENT_ICON[p.form.element] || ''} ${p.form.name}`;
      this.node.style.setProperty('--accent', hex(p.form.transformation.color));
    });
    this._set('lvl', p.level, (v) => (this.level.textContent = v));
    const hpPct = Math.max(0, (p.health / p.maxHealth) * 100);
    this._set('hp', Math.round(hpPct * 2), () => {
      this.hpFill.style.width = `${hpPct}%`;
      this.hpFill.classList.toggle('low', hpPct < 30);
    });
    this._set('hpText', `${Math.ceil(p.health)}/${p.maxHealth}`, (v) => (this.hpText.textContent = v));
    this.cache.ghost = (this.cache.ghost ?? hpPct) + (hpPct - (this.cache.ghost ?? hpPct)) * Math.min(1, dt * 3);
    this.hpGhost.style.width = `${Math.max(hpPct, this.cache.ghost)}%`;
    const cur = xpForLevel(p.level);
    const next = p.level >= BALANCE.maxLevel ? cur : xpForLevel(p.level + 1);
    const xpPct = next > cur ? ((p.xp - cur) / (next - cur)) * 100 : 100;
    this._set('xp', Math.round(xpPct * 2), () => (this.xpFill.style.width = `${xpPct}%`));
    this._set('xpText', p.level >= BALANCE.maxLevel ? 'MAX' : `${Math.floor(p.xp - cur)}/${next - cur} XP`, (v) => (this.xpText.textContent = v));
    this._set('stage', `${p.form.stage}|${p.level}`, () => {
      this.evoDots.innerHTML = '';
      BALANCE.evolutionLevels.forEach((lv, i) => {
        this.evoDots.append(el('span', { class: `evo-dot ${p.form.stage > i ? 'done' : p.level >= lv ? 'ready' : ''}`, title: `Lv ${lv}`, text: lv }));
      });
    });
    // plain-language evolution progress
    const nextNode = EVOLUTION_TREE[p.formId];
    const evoText = !nextNode
      ? `👑 ${t('apex')}`
      : p.level >= nextNode.level
        ? `🧬 ${t('evolveReady')}`
        : `🧬 ${t('evolve')} ${t('level')} ${nextNode.level} · ${nextNode.level - p.level} ${t('levelsToGo')}`;
    this._set('evoHint', evoText, (v) => (this.evoHint.textContent = v));
    this._coach(dt, s, p);
    // evolve button
    const avail = s.evolution.isAvailable();
    this._set('evo', avail, (v) => this.evolveBtn.classList.toggle('hidden', !v));
    // abilities
    const abId = p.form.activeAbility;
    const ab = abId ? getAbility(abId) : null;
    this._set('ab', abId || '-', () => {
      this.abilityBtn.classList.toggle('empty', !ab);
      this.abilityIcon.textContent = ab ? ab.icon : '🔒';
      this.abilityBtn.title = ab ? `${ab.name}: ${ab.description}` : `${t('evolve')} → ${t('ability')}`;
      const next = EVOLUTION_TREE[p.formId];
      this.abilityKey.textContent = ab ? 'SPACE' : `Lv ${next?.level ?? ''}`;
    });
    const cdf = ab ? s.abilities.cooldownFraction(p, abId) : 0;
    this._set('abcd', Math.round(cdf * 50), () => {
      this.abilityCd.style.background = cdf > 0 ? `conic-gradient(rgba(10,6,30,.72) ${cdf * 360}deg, transparent 0)` : 'transparent';
      this.abilityBtn.classList.toggle('ready', !!ab && cdf <= 0);
    });
    const dashOn = p.level >= BALANCE.dash.unlockLevel;
    this._set('dashOn', dashOn, (v) => this.dashBtn.classList.toggle('empty', !v));
    const dcd = dashOn ? s.abilities.cooldownFraction(p, 'dash') : 1;
    this._set('dcd', Math.round(dcd * 50), () => (this.dashCd.style.background = dcd > 0 ? `conic-gradient(rgba(10,6,30,.72) ${dcd * 360}deg, transparent 0)` : 'transparent'));
    // mission
    const m = s.missions.active;
    this._set('mission', m ? `${m.id}|${s.missions.progressOf(m)}` : 'none', () => {
      this.mission.classList.toggle('hidden', !m);
      if (!m) return;
      const prog = s.missions.progressOf(m);
      this.missionTitle.textContent = m.title;
      this.missionDesc.textContent = `${m.description} (${Math.floor(prog)}/${m.count})`;
      this.missionFill.style.width = `${(prog / m.count) * 100}%`;
      this.missionMini.textContent = `🎯 ${m.title} · ${Math.floor(prog)}/${m.count}`;
    });
    // boss
    const b = s.boss;
    const showBoss = !!(b && b.alive);
    this._set('bossOn', showBoss, (v) => {
      this.bossWrap.classList.toggle('hidden', !v);
      document.getElementById('ui')?.classList.toggle('boss-on', v);
    });
    if (showBoss) {
      this._set('bossName', `${b.def.name} · ${t('level')} ${b.level}${b.enraged ? ' 🔥' : ''}`, (v) => (this.bossName.textContent = v));
      this._set('bossHp', Math.round(b.healthFraction * 400), () => (this.bossFill.style.width = `${b.healthFraction * 100}%`));
    }
    // fps
    const showFps = g.meta.settings.showFps;
    this._set('fpsOn', showFps, (v) => this.fps.classList.toggle('hidden', !v));
    if (showFps) this._set('fps', `${g.loop.fps} FPS · ${g.renderer.info.render.calls} dc · ${s.creatures.length} ent`, (v) => (this.fps.textContent = v));
    // minimap at 5 Hz
    this.mapTimer -= dt;
    if (this.mapTimer <= 0) {
      this.mapTimer = 0.2;
      this._drawMap(s);
    }
  }

  /** First-runs coaching: one short contextual tip at a time, each shown once per session. */
  _coach(dt, s, p) {
    const g = this.game;
    if ((g.meta.profile.runs || 0) > 3) return;
    if (s.boss && s.boss.alive) {
      this.coach.classList.add('hidden');
      return;
    }
    this.coachTimer -= dt;
    if (this.coachTimer > 0) return;
    const st = s.runStats;
    let tip = null;
    if (!this.coachShown.has('move') && st.time < 6) tip = ['move', g.isTouch ? t('coachMoveTouch') : t('coachMove')];
    else if (!this.coachShown.has('eat') && st.eaten < 3) tip = ['eat', t('coachEat')];
    else if (!this.coachShown.has('danger') && this._dangerNear(s, p)) tip = ['danger', t('coachDanger')];
    else if (!this.coachShown.has('dash') && p.level >= 3) tip = ['dash', g.isTouch ? t('coachDashTouch') : t('coachDash')];
    else if (!this.coachShown.has('ability') && p.form.activeAbility) tip = ['ability', g.isTouch ? t('coachAbilityTouch') : t('coachAbility')];
    else if (!this.coachShown.has('boss') && p.level >= s.worldDef.boss.requiredLevel && !s.bossController.defeated) tip = ['boss', t('coachBoss')];
    if (!tip) {
      this.coach.classList.add('hidden');
      return;
    }
    this.coachShown.add(tip[0]);
    this.coach.textContent = tip[1];
    this.coach.classList.remove('hidden');
    this.coachTimer = 6.5;
    clearTimeout(this._coachHide);
    this._coachHide = setTimeout(() => this.coach.classList.add('hidden'), 6000);
  }

  _dangerNear(s, p) {
    for (const c of s.creatures) {
      if (c.alive && c.position.distanceToSquared(p.position) < 196 && this.game.views.relation(c, p) < 0) return true;
    }
    return false;
  }

  _drawMap(s) {
    const c = this.ctx;
    const W = this.minimap.width;
    const h = s.halfSize;
    const k = W / (h * 2);
    const X = (x) => (x + h) * k;
    c.clearRect(0, 0, W, W);
    c.fillStyle = hex(s.worldDef.palette.ground2);
    c.globalAlpha = 0.85;
    c.fillRect(0, 0, W, W);
    c.globalAlpha = 1;
    for (const hz of s.layout.hazards) {
      c.fillStyle = hz.type === 'lava' ? '#ff5a00' : hz.type === 'ice' ? '#b3e5fc' : 'rgba(0,0,0,.25)';
      c.beginPath();
      c.arc(X(hz.x), X(hz.z), hz.r * k, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(40,120,220,.8)';
    for (const pd of s.layout.ponds) {
      c.beginPath();
      c.arc(X(pd.x), X(pd.z), pd.r * k, 0, Math.PI * 2);
      c.fill();
    }
    const a = s.layout.arena;
    c.strokeStyle = s.bossController.defeated ? '#9e9e9e' : '#ff1744';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(a.x), X(a.z), a.radius * k, 0, Math.PI * 2);
    c.stroke();
    if (!s.bossController.defeated) {
      c.fillStyle = '#ff1744';
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillText('👑', X(a.x), X(a.z) + 4);
    }
    const portal = s.bossController.portal;
    if (portal) {
      c.fillStyle = '#b388ff';
      c.beginPath();
      c.arc(X(portal.x), X(portal.z), 5, 0, Math.PI * 2);
      c.fill();
    }
    const p = s.player;
    for (const cr of s.creatures) {
      if (!cr.alive) continue;
      const edible = EatingSystem.sizeAllows(p.size, cr.size) && cr.kind !== 'boss';
      const danger = !edible && (cr.def.aiType === 'predator' || cr.def.aiType === 'elite' || cr.kind === 'boss') && CreatureAI.hostileToPlayer(cr, p);
      c.fillStyle = edible ? '#69f0ae' : danger ? '#ff5252' : '#ffe082';
      const r = cr.kind === 'boss' ? 5 : cr.category === 'elite' ? 3.5 : 2;
      c.fillRect(X(cr.position.x) - r / 2, X(cr.position.z) - r / 2, r, r);
    }
    c.save();
    c.translate(X(p.position.x), X(p.position.z));
    c.rotate(-p.heading + Math.PI);
    c.fillStyle = '#fff';
    c.strokeStyle = '#000';
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(4, 4);
    c.lineTo(-4, 4);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}
