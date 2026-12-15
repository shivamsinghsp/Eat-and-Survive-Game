// Captures cover images & gameplay screenshots from the production build for store listings.
// Usage: npm run build && node scripts/capture-marketing.mjs   (writes ./marketing/*.png)
// NOTE: verify the current CrazyGames image specifications before uploading; sizes below are configurable.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = 'marketing';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4180', '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch('http://localhost:4180/')).ok) break;
  } catch {
    /* server not up yet */
  }
  await new Promise((r) => setTimeout(r, 500));
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const URL = 'http://localhost:4180/?nosdk&debug';
const COVER_URL = `${URL}&cover`;
async function open(w, h, url = URL) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(url);
  await page.waitForFunction(() => window.__gameReady === true, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return page;
}
try {
  for (const [name, w, h] of [['cover-landscape-1920x1080', 1920, 1080], ['cover-portrait-800x1200', 800, 1200], ['cover-square-800x800', 800, 800]]) {
    const p = await open(w, h, COVER_URL);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${OUT}/${name}.png` });
    await p.close();
  }
  const p = await open(1920, 1080);
  const shot = async (n) => p.screenshot({ path: `${OUT}/screenshot-${n}.png` });
  await p.evaluate(() => {
    window.__game.startRun('forest');
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const s = window.__game.gm.session;
    s.player.position.set(8, 0, 6);
    s.physics?.setPlayerPosition(8, 0);
  });
  await p.waitForTimeout(1500);
  await shot('1-forest');
  await p.evaluate(() => window.__game.gm.session.progression.addXp(720));
  await p.waitForTimeout(2600);
  await p.evaluate(() => window.__game.openEvolution());
  await p.waitForTimeout(800);
  await shot('2-evolution');
  await p.evaluate(() => {
    const g = window.__game;
    g.chooseEvolution('emberclaw');
    g.ui.evolution.hide();
  });
  await p.waitForTimeout(3500);
  await p.evaluate(() => {
    const s = window.__game.gm.session;
    s.progression.addXp(2200);
    const a = s.layout.arena;
    s.teleportPlayer(a.x - 6, a.z + 3);
  });
  await p.waitForTimeout(3500);
  await p.keyboard.press('Space');
  await p.waitForTimeout(250);
  await shot('3-boss');
  for (const w of ['desert', 'dragon']) {
    await p.evaluate((id) => {
      const g = window.__game;
      if (!g.meta.progression.unlockedWorlds.includes(id)) g.meta.progression.unlockedWorlds.push(id);
      g.startRun(id);
      while (g.gm.state === 'EVOLVING') g.chooseEvolution(g.gm.session.evolution.getChoices().at(-1).id);
      g.ui.evolution.hide();
    }, w);
    await p.waitForTimeout(4000);
    await shot(`4-${w}`);
  }
  console.log('marketing images written to ./marketing');
} finally {
  await browser.close();
  server.kill();
}
