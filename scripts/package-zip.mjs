// Packages dist/ into monster-evolution-crazygames-build.zip and prints size/file-count checks.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const ZIP = 'monster-evolution-crazygames-build.zip';
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/index.html missing – run "npm run build" first.');
  process.exit(1);
}
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push({ path: p, size: statSync(p).size });
  }
};
walk(DIST);
const total = files.reduce((a, f) => a + f.size, 0);
// initial download = everything the page loads at boot (all JS/CSS/fonts referenced from index; models are procedural)
const mb = (n) => (n / 1024 / 1024).toFixed(2);
console.log(`files: ${files.length}`);
console.log(`total size: ${mb(total)} MB`);
const TARGET_INITIAL_MB = 20;
const TARGET_TOTAL_MB = 100;
console.log(`initial-download target < ${TARGET_INITIAL_MB} MB: ${total / 1048576 < TARGET_INITIAL_MB ? 'OK' : 'OVER'}`);
console.log(`total package target < ${TARGET_TOTAL_MB} MB: ${total / 1048576 < TARGET_TOTAL_MB ? 'OK' : 'OVER'}`);
if (existsSync(ZIP)) rmSync(ZIP);
execFileSync('zip', ['-r', '-9', '-q', `../${ZIP}`, '.'], { cwd: DIST, stdio: 'inherit' });
console.log(`created ${ZIP} (${mb(statSync(ZIP).size)} MB)`);
