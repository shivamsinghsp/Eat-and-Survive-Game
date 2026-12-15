// Browser smoke test: boots the production build in headless Chromium, plays through the core loop
// and reports console errors + screenshots. Usage: npm run build && node scripts/smoke-test.mjs [outDir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // pre-installed globally in CI/dev images; or npm i -D playwright
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'smoke-output';
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4179', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch('http://localhost:4179/')).ok) break;
  } catch {
    /* server not up yet */
  }
  await new Promise((r) => setTimeout(r, 500));
}
const errors = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? ` – ${info}` : ''}`);
};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:4179/?nosdk&debug', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__gameReady === true, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/01-menu.png` });
  check('main menu visible', await page.isVisible('#main-menu'));
  await page.click('#btn-play');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/02-worlds.png` });
  await page.click('.world-card:not(.locked)');
  await page.waitForTimeout(1500);
  check('gameplay started', (await page.evaluate(() => window.__game.gm.state)) === 'PLAYING');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  const moved = await page.evaluate(() => window.__game.gm.session.player.position.length());
  check('player moves with keyboard', moved > 1, `distance ${moved.toFixed(2)}`);
  const clarity = await page.evaluate(() => {
    const g = window.__game;
    const rings = [...g.views.views.values()].filter((v) => v.userData.indicator?.visible).length;
    return { arrow: g.views.foodArrow.visible, rings, coach: !document.querySelector('.coach').classList.contains('hidden'), hint: document.querySelector('.evo-hint').textContent };
  });
  check('guide arrow points to food', clarity.arrow);
  check('edible/danger rings visible', clarity.rings > 0, `${clarity.rings} rings`);
  check('coach tip shown on first run', clarity.coach);
  check('next-evolution hint in HUD', /5/.test(clarity.hint), clarity.hint);
  await page.screenshot({ path: `${out}/03-gameplay.png` });
  // eat: place a bug next to the player
  const ate = await page.evaluate(async () => {
    const s = window.__game.gm.session;
    const bug = s.creatures.find((c) => c.defId === 'tiny_bug' && c.alive);
    bug.position.set(s.player.position.x + 0.6, 0, s.player.position.z);
    await new Promise((r) => setTimeout(r, 300));
    return bug.consumed && s.player.xp > 0;
  });
  check('eating awards XP', ate);
  // level to 5 and evolve via UI
  await page.evaluate(() => window.__game.gm.session.progression.addXp(800));
  await page.waitForTimeout(1600);
  check('evolution screen opens automatically at level 5', await page.isVisible('.evolution-screen.visible'));
  const nullText = async () => page.evaluate(() => /(^|\s)null(\s|$)/.test(document.getElementById('ui').innerText));
  check('no stray "null" text in the UI (evolution + banners)', !(await nullText()));
  await page.screenshot({ path: `${out}/04-evolution.png` });
  await page.click('.evo-card-big >> nth=0');
  await page.click('.evolution-screen .btn-primary');
  await page.waitForTimeout(300);
  await page.click('.confirm-modal .btn-primary');
  await page.waitForTimeout(1200);
  const form = await page.evaluate(() => window.__game.gm.session.player.formId);
  check('evolution applied to player', form === 'emberclaw', form);
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  check('ability used', (await page.evaluate(() => window.__game.gm.session.runStats.abilitiesUsed)) >= 1);
  await page.screenshot({ path: `${out}/05-ability.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('pause works', (await page.evaluate(() => window.__game.gm.state)) === 'PAUSED');
  await page.screenshot({ path: `${out}/06-pause.png` });
  await page.click('.pause-panel .btn-primary');
  await page.waitForTimeout(300);
  // boss
  await page.evaluate(() => {
    const s = window.__game.gm.session;
    s.progression.addXp(2200); // reach the Forest Guardian's level requirement (9)
    const a = s.layout.arena;
    s.teleportPlayer(a.x - 4, a.z + 2);
  });
  await page.waitForTimeout(2500);
  check('boss awakens', await page.evaluate(() => !!window.__game.gm.session.boss));
  await page.screenshot({ path: `${out}/07-boss.png` });
  // death
  await page.evaluate(() => {
    const p = window.__game.gm.session.player;
    p.invulnTimer = 0;
    window.__game.gm.session.combat.damage(p, 1e6, 'test', { trueDamage: true, ignoreInvuln: true });
  });
  await page.waitForTimeout(1600);
  check('death screen', await page.isVisible('.death-screen.visible'));
  await page.screenshot({ path: `${out}/08-death.png` });
  await page.click('.death-panel .btn-primary');
  await page.waitForTimeout(1200);
  check('restart', (await page.evaluate(() => window.__game.gm.session.player.level)) === 1);
  // creatures level with the player and HUD/notifications never overlap on desktop
  const lvl = await page.evaluate(() => {
    const s = window.__game.gm.session;
    s.progression.addXp(3000);
    const p = s.player.level;
    const bad = s.creatures.filter((c) => c.alive && c.kind !== 'boss' && c.level < p - 3).length;
    return { p, bad };
  });
  check('creatures keep within 3 levels of the player', lvl.bad === 0, JSON.stringify(lvl));
  // other worlds render
  for (const w of ['desert', 'ice', 'dragon']) {
    await page.evaluate((id) => {
      const g = window.__game;
      if (!g.meta.progression.unlockedWorlds.includes(id)) g.meta.progression.unlockedWorlds.push(id);
      g.startRun(id);
      if (g.gm.state === 'EVOLVING') {
        const pick = () => g.gm.session.evolution.getChoices()[0]?.id;
        while (g.gm.state === 'EVOLVING') g.chooseEvolution(pick());
        g.ui.evolution.hide();
      }
    }, w);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/09-world-${w}.png` });
    check(`world ${w} loads`, (await page.evaluate(() => window.__game.gm.session.worldDef.id)) === w);
  }
  const perf = await page.evaluate(() => ({ fps: window.__game.loop.fps, calls: window.__game.renderer.info.render.calls, tris: window.__game.renderer.info.render.triangles, geos: window.__game.renderer.info.memory.geometries }));
  console.log('perf (software GL, not representative of real GPUs):', JSON.stringify(perf));
  await page.evaluate(() => window.__game.toMenu());
  await page.click('text=Collection');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/10-collection.png` });
  await page.keyboard.press('Escape');
  await page.click('text=Settings');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/11-settings.png` });
  await page.keyboard.press('Escape');
  // ── scrolling: short desktop window ──
  await page.setViewportSize({ width: 1100, height: 520 });
  await page.waitForTimeout(300);
  await page.click('text=Collection');
  await page.waitForTimeout(800);
  const colScroll = await page.evaluate(async () => {
    const b = document.querySelector('.collection-body');
    const before = b.scrollTop;
    b.dispatchEvent(new WheelEvent('wheel', { deltaY: 600, bubbles: true }));
    b.scrollBy(0, 600); // what the browser does for wheel input on a scrollable element
    await new Promise((r) => setTimeout(r, 100));
    return { scrollable: b.scrollHeight > b.clientHeight, moved: b.scrollTop > before };
  });
  check('collection scrolls (short window)', colScroll.scrollable && colScroll.moved, JSON.stringify(colScroll));
  await page.mouse.move(550, 300);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(300);
  check('mouse wheel scrolls collection', await page.evaluate(() => document.querySelector('.collection-body').scrollTop > 0));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.setViewportSize({ width: 700, height: 380 });
  await page.click('text=Settings');
  await page.waitForTimeout(400);
  const setScroll = await page.evaluate(() => {
    const m = [...document.querySelectorAll('.modal.visible')].pop();
    return { needs: m.scrollHeight > m.clientHeight, overflowY: getComputedStyle(m).overflowY };
  });
  check('settings modal is scrollable when it does not fit', !setScroll.needs || setScroll.overflowY === 'auto', JSON.stringify(setScroll));
  await page.locator('.settings-panel .btn-primary').scrollIntoViewIfNeeded();
  await page.click('.settings-panel .btn-primary');
  await page.waitForTimeout(300);
  check('settings Back button reachable by scrolling', !(await page.isVisible('.modal.visible .settings-panel')));
  await page.setViewportSize({ width: 1280, height: 720 });
  // mobile
  const mob = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const mp = await mob.newPage();
  mp.on('pageerror', (e) => errors.push(`[mobile] ${e}`));
  await mp.goto('http://localhost:4179/?nosdk&debug');
  await mp.waitForFunction(() => window.__gameReady === true, null, { timeout: 60000 });
  // touch scrolling must not be blocked on menus (world select on a small phone)
  await mp.click('#btn-play');
  await mp.waitForTimeout(400);
  const touchOk = await mp.evaluate(() => {
    const panel = document.querySelector('.world-panel');
    const ev = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [] });
    panel.dispatchEvent(ev);
    let el = panel;
    let blocked = false;
    while (el) {
      if (getComputedStyle(el).touchAction === 'none') blocked = true;
      el = el.parentElement;
    }
    const scroller = panel.scrollHeight > panel.clientHeight ? panel : document.querySelector('#main-menu');
    const before = scroller.scrollTop;
    scroller.scrollBy(0, 400);
    return { prevented: ev.defaultPrevented, blocked, scrolled: scroller.scrollTop > before || scroller.scrollHeight <= scroller.clientHeight };
  });
  check('touch scrolling allowed on menus (mobile)', !touchOk.prevented && !touchOk.blocked && touchOk.scrolled, JSON.stringify(touchOk));
  await mp.screenshot({ path: `${out}/12b-mobile-worlds.png` });
  await mp.evaluate(() => window.__game.startRun('forest'));
  await mp.waitForTimeout(1500);
  const box = await mp.locator('#joy-zone').boundingBox();
  check('touch joystick present', !!box);
  await mp.evaluate(() => window.__game.gm.session.progression.addXp(260));
  await mp.waitForTimeout(700);
  const overlap = await mp.evaluate(() => {
    const r = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const hit = (a, b) => a && b && a.width && b.width && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const card = r('.hud-id');
    const toast = r('.toast');
    const map = r('.minimap');
    return { toastVsCard: hit(toast, card), mapVsCard: hit(map, card), toastVsMap: hit(toast, map), nullText: /(^|\s)null(\s|$)/.test(document.getElementById('ui').innerText) };
  });
  check('mobile HUD: notifications/minimap do not overlap the HUD card', !overlap.toastVsCard && !overlap.mapVsCard && !overlap.toastVsMap, JSON.stringify(overlap));
  check('mobile: no stray "null" text', !overlap.nullText);
  await mp.screenshot({ path: `${out}/12-mobile.png` });
} catch (e) {
  check('smoke run', false, String(e));
} finally {
  await browser.close();
  server.kill();
}
check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
