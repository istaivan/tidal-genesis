// tools/audit_tidal.mjs — Static Syntax, Offline Zero-CDN, Determinism, Rule-Integrity & Glass Hygiene Audit
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live');
const failures = [];

function check(cond, msg) {
  if (!cond) failures.push(msg);
}

// 1. JS Syntax check on every first-party .js/.mjs in live/ and desktop/
const jsFiles = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'vendor' || ent.name === 'assets' || ent.name === 'node_modules') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (/\.(js|mjs)$/.test(ent.name)) jsFiles.push(full);
  }
}
walk(LIVE);
walk(path.join(ROOT, 'desktop'));

for (const f of jsFiles) {
  const res = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  check(res.status === 0, `Syntax error in ${path.relative(ROOT, f)}: ${res.stderr.trim()}`);
}

// 2. Zero-CDN offline runtime check on live/index.html
const html = fs.readFileSync(path.join(LIVE, 'index.html'), 'utf8');
check(!/esm\.sh/i.test(html), 'live/index.html still references esm.sh CDN!');
check(!/fonts\.googleapis\.com/i.test(html), 'live/index.html still references Google Fonts CDN!');
check(html.includes('./vendor/three.module.min.js'), 'live/index.html missing local vendor/three.module.min.js importmap');
check(fs.existsSync(path.join(LIVE, 'vendor/three.module.min.js')), 'live/vendor/three.module.min.js missing!');

// 3. Zero bare Math.random() inside deterministic simulation files
const DET_FILES = [
  'planet.js', 'moons.js', 'continents.js', 'environment.js',
  'voxelGrid.js', 'tideSystem.js', 'critterSystem.js', 'vanAllenBelts.js', 'lobbyScreen.js',
];
for (const rel of DET_FILES) {
  const raw = fs.readFileSync(path.join(LIVE, rel), 'utf8');
  const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const bare = codeOnly.match(/Math\.random\s*\(/g);
  check(!bare, `Bare Math.random() found in deterministic sim file live/${rel} (${bare?.length || 0} hits)`);
}

// 4. Critical v4.00 Forensic Bug-Fix Invariants
const vgTxt = fs.readFileSync(path.join(LIVE, 'voxelGrid.js'), 'utf8');
check(vgTxt.includes('gridToLonLat('), 'voxelGrid.js missing unified gridToLonLat() 180-deg longitude fix!');

const lobbyTxt = fs.readFileSync(path.join(LIVE, 'lobbyScreen.js'), 'utf8');
check(/DIFFICULTY_SAFE_SHRINK\s*=\s*\[\s*0\s*,\s*-0\.07\s*,\s*0\.0\s*,\s*0\.045\s*,\s*0\.095\s*\]/.test(lobbyTxt),
  'lobbyScreen.js DIFFICULTY_SAFE_SHRINK not fixed to monotonic [0, -0.07, 0.0, 0.045, 0.095]');

// 5. UE5 C99 byte-identity check
const cWasm = fs.readFileSync(path.join(ROOT, 'tools/wasm/tidal_kernel.c'));
const cUe5  = fs.readFileSync(path.join(ROOT, 'ue5/Source/TidalGenesis/Private/tidal_kernel.c'));
check(cWasm.equals(cUe5), 'UE5 tidal_kernel.c diverged from tools/wasm/tidal_kernel.c!');

// 6. All 6 Polyasset house files exist on disk
const POLY_FILES = [
  'tidal_bathymetry.geo', 'orbital_resonance.ndc', 'astrolabe_plates.dxf',
  'genesis_seals.doi', 'tidal_chimes.doa', 'abyssal_hall_ir.wav',
];
for (const pf of POLY_FILES) {
  const full = path.join(LIVE, 'assets/polyasset', pf);
  check(fs.existsSync(full) && fs.statSync(full).size > 32, `Missing or empty polyasset file: ${pf}`);
}

// 7. Splash & Glass Hygiene (no forbidden internal methodology words on Title/HUD)
const glassText = fs.readFileSync(path.join(LIVE, 'titleScreen.js'), 'utf8') + '\n' + html;
for (const bad of ['polyitch', 'remounted', 'non-infringing', 'pure-instrumental', 'pure instrumental']) {
  check(!new RegExp(bad, 'i').test(glassText), `Forbidden glass phrase "${bad}" found in Title/HTML!`);
}

// 8. Version lock across VERSION, live/version.js, package.json
const ver = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();
const verUs = ver.replace(/\./g, '_');
const verJs = fs.readFileSync(path.join(LIVE, 'version.js'), 'utf8');
check(verJs.includes(`'v${ver}'`), `live/version.js does not match VERSION (${ver})`);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
check(pkg.build?.portable?.artifactName === `TidalGenesis-v${verUs}-win64.exe`,
  `package.json portable.artifactName (${pkg.build?.portable?.artifactName}) does not match VERSION (${verUs})`);

// 9. v4.50 Zero Dead CONFIG Keys & Compaction-Recovery Wiring Invariants
const cfgTxt = fs.readFileSync(path.join(LIVE, 'config.js'), 'utf8');
const cfgBlock = cfgTxt.match(/export const CONFIG = \{([\s\S]*?)\n\};/)?.[1] || '';
const cfgKeys = [...cfgBlock.matchAll(/^\s+([A-Z0-9_]+)\s*:/gm)].map(m => m[1]);
const allLiveNonCfg = jsFiles
  .filter(f => f.startsWith(LIVE) && path.basename(f) !== 'config.js')
  .map(f => fs.readFileSync(f, 'utf8')).join('\n');
const deadCfg = cfgKeys.filter(k => !new RegExp(`CONFIG\\.${k}\\b`).test(allLiveNonCfg));
check(deadCfg.length === 0, `Dead CONFIG keys with 0 runtime refs: ${deadCfg.join(', ')}`);

const planetTxt  = fs.readFileSync(path.join(LIVE, 'planet.js'), 'utf8');
const critterTxt = fs.readFileSync(path.join(LIVE, 'critterSystem.js'), 'utf8');
const audioTxt   = fs.readFileSync(path.join(LIVE, 'audioSystem.js'), 'utf8');
const moonsTxt   = fs.readFileSync(path.join(LIVE, 'moons.js'), 'utf8');
const roundTxt   = fs.readFileSync(path.join(LIVE, 'roundManager.js'), 'utf8');
const hsTxt      = fs.readFileSync(path.join(LIVE, 'highScoreSystem.js'), 'utf8');
check(planetTxt.includes('bandColors') && planetTxt.includes('diamondRain') && planetTxt.includes('blowholes'),
  'planet.js missing v4.50 bandColors / diamondRain / blowholes world phenomena wiring!');
check(critterTxt.includes('_spawnRadiationBurst(') && critterTxt.includes('invertDanger') && critterTxt.includes('jet_stream_x1000'),
  'critterSystem.js missing _spawnRadiationBurst / invertDanger / jet_stream_x1000 wiring!');
check(audioTxt.includes('_schedulePadChord('), 'audioSystem.js missing restored _schedulePadChord()!');
check(moonsTxt.includes('getTidalDirection(') && moonsTxt.includes('getMoonPositions('),
  'moons.js missing restored getTidalDirection() / getMoonPositions()!');
check(vgTxt.includes('hpRing') && vgTxt.includes('repairColony(') && vgTxt.includes('surfaceVoxelWorld('),
  'voxelGrid.js missing 3D hpRing / repairColony / surfaceVoxelWorld wiring!');
check(roundTxt.includes('shop-repair-btn') && roundTxt.includes('ROUND HISTORY') && roundTxt.includes('CREDITS CASHED OUT'),
  'roundManager.js missing Shop Repair / Round History / Credits Cashed Out telemetry!');
check(hsTxt.includes('coloniesAlive') && hsTxt.includes('>COL<'),
  'highScoreSystem.js missing restored COL (colonies intact) Hall of Fame column!');

if (failures.length) {
  console.error('AUDIT TIDAL FAIL:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log(`AUDIT TIDAL PASS v${ver}: ${jsFiles.length} JS syntax OK, 0 CDN, 0 bare sim Math.random, 0/${cfgKeys.length} dead CONFIG keys, all 8 world mechanics & v2.60 restorations wired, UE5 C99 byte-identical, 6/6 polyasset, glass clean.`);
