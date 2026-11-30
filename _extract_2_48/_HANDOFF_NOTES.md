# TIDAL GENESIS — Developer Handoff Notes
> Prepared for seamless continuation outside Rosebud (e.g. Anthropic Claude directly)
> Model context: this project was built with Rosie (Rosebud AI's Senior Engineer persona) using Three.js v0.160, Tone.js v14.7.77, vanilla ES modules, no build step.

---

## 1. Project Overview

**TIDAL GENESIS** is a 3D voxel planet survival arcade game. The player manages critter populations on alien worlds, using tidal engineering tools (channels, dams, pumps, gates) to guide creatures away from lethal tide zones. The core design rule is: *strength is inverse to ease of progress* — higher power tools are more chaotic, harder to control.

**Entry point:** `index.html` → `<script type="module" src="main.js">`

**Live URL structure (Rosebud):** served as a static site, no server-side logic.

---

## 2. File Map

| File | Role |
|---|---|
| `index.html` | Shell, importmap (three + tone CDN), all CSS, UI overlay HTML |
| `config.js` | All tunable constants: planet size, tide params, strength levels, scoring |
| `worldTypes.js` | 8 world definitions (ice/rocky/gas) with visual + gameplay properties |
| `sessionSeed.js` | PRNG seeded on session start; `SESSION_SEED`, `SOLAR_TYPES`, `rng()` |
| `main.js` | Entry: renderer, scene, camera, lobby → initGame, input handling, HUD |
| `lobbyScreen.js` | Full-screen lobby: world/solar picker, difficulty select, lore display |
| `planet.js` | Three.js planet mesh, atmosphere, surface texture, solar type |
| `moons.js` | Moon orbital system, visual meshes |
| `environment.js` | Starfield, nebula, ambient/directional lighting |
| `tideSystem.js` | Tide level calculation from moon positions; danger zone logic |
| `voxelGrid.js` | 30³ voxel space; place/remove/render channels/dams/pumps/gates/colonies |
| `critterSystem.js` | Critter spawn, flee AI, death by burn/freeze/radiation, score tracking |
| `vanAllenBelts.js` | Gas giant radiation belt visual + irradiation detection |
| `roundManager.js` | Round timing, splash screens (4 pages), round-end, game-over, high scores |
| `audioSystem.js` | Full Tone.js procedural audio; lazy-init; all SFX and ambient systems |
| `highScoreSystem.js` | localStorage persistence, initials entry widget, leaderboard HTML |
| `rosie/controls/rosieControls.js` | Desktop orbit camera controller |
| `rosie/controls/rosieMobileControls.js` | Touch orbit + pinch zoom |

**Assets:**
- `assets/planet-surface-ice.webp` — planet surface texture
- `assets/liquid-biome-texture.webp` — liquid layer texture
- `assets/critter-sprite.webp` — critter billboard sprite

---

## 3. Architecture Notes

### Module Communication (No Circular Imports)
- `AudioSystem` is instantiated at module scope in `main.js` **before** `initGame()` and stored on `window._audioSystem`
- `critterSystem.js` and `roundManager.js` call `window._audioSystem.*` for SFX to avoid circular dependency
- `highScoreSystem.js` has zero game imports — it's pure data + DOM widget

### State Flow
```
LobbyScreen.show() → Promise resolves with launchConfig
  → initGame(launchConfig)
    → constructs all systems
    → roundManager.startSplash()
      → user presses ENTER/Begin
        → roundManager starts round loop
          → round ends → round-end screen
            → next round OR session complete
              → game-over screen → high score check
                → promptInitials() [async, awaited]
                  → leaderboard reveal
                    → back to splash page 0 (title)
```

### Key Config Values (`config.js`)
- `STRENGTH_FLOW_RATES: [0.02, 0.06, 0.14, 0.28, 0.5]` — power 1-5 flow rates
- `STRENGTH_INSTABILITY: [0, 0.01, 0.04, 0.12, 0.35]` — random perturbation per level
- `STRENGTH_BACKLASH: [0, 0, 0.1, 0.3, 0.7]` — chance channel breaks after use
- `SAFE_MIN/MAX: 0.32/0.68` — normalized tide "temperature" safe band
- `FREEZE_THRESHOLD: 0.25` / `BURN_THRESHOLD: 0.75`

### Scoring (in `roundManager.js`)
- Grade table: PERFECT (≥95%), EXCELLENT (≥85%), GOOD (≥70%), FAIR (≥50%), POOR (≥30%), FAILED (<30%)
- Round multiplier increases each round
- Overpopulation penalty: score divided if critter count is too high
- Per-session: cumulative avg survival % shown on game-over screen

---

## 4. Outstanding Work (What Wasn't Finished)

These were in the backlog at handoff time. Each is self-contained and can be tackled independently.

---

### 4.1 Continent / Obstacle Rendering
**Status:** `hasContinents` flag and `continentStyle` strings are defined in every world type, but the actual 3D obstacle geometry is never rendered.

**What needs doing:**
- In `planet.js` (or a new `continents.js`), read `worldType.hasContinents`, `continentCount`, `continentStyle`
- Procedurally place obstacle voxels/meshes on the planet surface using `rng()` for determinism
- Style variants: `crystal_shards` (tall spiky columns, ice worlds), `rocky_islands` (squat rounded blobs), `lava_flows` (thin branching ridge lines), `mesa_terrain` (flat-topped plateaus)
- Obstacles should affect critter pathfinding: `critterSystem.js` flee logic checks for blocked cells
- Suggested approach: treat continents as impassable `VOXEL.ICE`-type cells pre-seeded into the `VoxelGrid` before round start
- The `fleeSpeedMultiplier` per world type already accounts for continent slowdown — so the critters just need to actually be blocked

**Files to edit:** `planet.js` or new `continents.js`, `voxelGrid.js` (seed obstacles), `critterSystem.js` (respect blocked cells in flee vector)

---

### 4.2 Gas Giant UI Text Swap ("burn/freeze" → "pressure/altitude")
**Status:** All gas giant worlds share the same tide bar label and danger zone wording as ice/rocky worlds, which reads awkwardly.

**What needs doing:**
- In `index.html`, the tide bar label reads: `◁ FREEZE ZONE · TIDE LEVEL · BURN ZONE ▷`
- When `worldType.isGasGiant === true`, this should read: `◁ LOW PRESSURE · ALTITUDE BAND · HIGH PRESSURE ▷` (or similar)
- Same swap in `roundManager.js` splash page body text (already partially flagged with `isGas` variable)
- Death message in `critterSystem.js`: "froze" → "imploded", "burned" → "crushed by pressure"
- The `audioSystem.js` death SFX labelling (cosmetic only — sounds don't need to change)

**Files to edit:** `index.html` (tide bar label, update dynamically from JS), `roundManager.js` (splash body), `critterSystem.js` (death messages), optionally `audioSystem.js` (label strings)

**Implementation note:** `worldType` is available in `roundManager` context already. For `index.html` the label element is `#tide-bar-label` — update its `textContent` in `main.js`'s `populateSessionHUD()`.

---

### 4.3 Seed Replay / Deterministic Sessions
**Status:** The session seed is displayed and copyable (bottom-left HUD panel, `SOL-XXXXXXXX` format) but entering a known seed does NOT reproduce the same session.

**What needs doing:**
- `sessionSeed.js` exports `SESSION_SEED` (a random hex string generated fresh each load) and `rng()` (a seeded PRNG)
- The lobby needs a "ENTER SEED" text input so players can paste a seed from a previous run
- The seed, world ID, solar ID, and difficulty all need to be stored together for a complete replay (seed alone is not enough if world/solar were random)
- High score entries already store `worldName` — extend `highScoreSystem.js` entry format to also save `seed`, `solarId`, `worldId`, `difficulty`
- On replay: pass the stored seed into `sessionSeed.js` init instead of generating a random one
- `sessionSeed.js` currently uses a simple LCG (`rng()`); make sure all procedural randomness in `planet.js`, `critterSystem.js`, `moons.js` uses `rng()` and not `Math.random()` directly — audit and replace any bare `Math.random()` calls

**Files to edit:** `sessionSeed.js` (accept external seed), `lobbyScreen.js` (seed input field), `highScoreSystem.js` (extend entry schema), `main.js` (pass seed through), plus audit all files for `Math.random()` usage

---

### 4.4 Continent-Aware Critter Pathfinding
**Status:** Critter flee logic uses a simple vector-away-from-danger approach with no obstacle avoidance.

**What needs doing (depends on 4.1 first):**
- Replace the flee vector calculation in `critterSystem.js` with a lightweight grid-based pathfinding (A* or flow field) that respects impassable voxels
- Flow field approach is recommended: pre-compute a gradient field on the voxel grid surface pointing away from danger zones, update it when tides change
- Critters sample the nearest flow field cell and apply that as their flee direction
- This also makes channels/dams genuinely useful as pathfinding shapers rather than just visual

---

### 4.5 Tool Backlash Visual Feedback
**Status:** `STRENGTH_BACKLASH` values are defined in config but there is no visual feedback when a channel breaks.

**What needs doing:**
- When a channel/pump/gate voxel is removed due to backlash (random check in `voxelGrid.js`), flash it red briefly before removal
- Add a screen-shake or edge-flash effect (the `#warning-flash` element already exists in the DOM)
- Play a "crack/break" SFX — `audioSystem.js` already has `voxelClick()`; add a `voxelBreak()` variant with a lower pitched noise burst

---

### 4.6 Leaderboard Pagination
**Status:** `highScoreSystem.js` stores top 12 entries. The leaderboard HTML renders all 12 at once — on small screens this can overflow.

**What needs doing:**
- Add prev/next page buttons to `buildLeaderboardHTML()` output (show 5 per page)
- Or: make the leaderboard container scrollable with a styled scrollbar

---

### 4.7 Mobile Tool Selection
**Status:** The tool bar at the bottom is clickable on mobile, but there's no swipe gesture to cycle tools, and the toolbar can be partially obscured by the strength +/- buttons on some phones.

**What needs doing:**
- Swipe left/right on the tool bar area to cycle selected tool
- Adjust `bottom` positioning of tool bar to account for mobile safe areas (`env(safe-area-inset-bottom)`)
- Consider a collapsed "active tool" indicator that expands on tap for very small screens

---

## 5. Generated Asset Inventory

All assets are in the `assets/` folder. Here's the full map of what exists and how each one maps to the code:

### Surface Textures (planet `surfaceTexture` field in `worldTypes.js`)
| File | World Types | Notes |
|---|---|---|
| `assets/planet-surface-ice.webp` | `cryo_ocean` | Original — cracked blue ice |
| `assets/planet-surface-crystal.webp` | `shard_world` | Blue-white crystal shard fractures |
| `assets/planet-surface-rocky.webp` | `archipelago`, `dustlands` | Cracked ochre/rust desert |
| `assets/planet-surface-lava.webp` | `lava_shelf` | Black basalt + glowing orange cracks |
| `assets/planet-surface-gas.webp` | `jovian_ribbon` | Jupiter-style amber cloud bands |
| `assets/planet-surface-neptune.webp` | `neptunian_veil` | Deep blue swirling vortex clouds |
| `assets/planet-surface-plasma.webp` | `chromatic_giant` | Magenta/violet plasma with lightning |

**How to wire them up:** In `worldTypes.js`, each world has a `surfaceTexture` field. Currently they all point to `assets/planet-surface-ice.webp`. Replace each with the matching path above. In `planet.js`, `_buildIceCap()` loads `this._wt.surfaceTexture || 'assets/planet-surface-ice.webp'`.

### Liquid/Atmosphere Textures
| File | Use |
|---|---|
| `assets/liquid-biome-texture.webp` | Original liquid ocean layer (all worlds) |

### Critter Sprites (per world category)
| File | World Category | Creature |
|---|---|---|
| `assets/critter-sprite.webp` | Original (all worlds fallback) | Generic alien |
| `assets/critter-sprite-aquatic.webp` | Ice worlds (`cryo_ocean`, `shard_world`) | Bioluminescent jellyfish |
| `assets/critter-sprite-rocky.webp` | Rocky worlds (`archipelago`, `dustlands`) | Orange/green crab |
| `assets/critter-sprite-lava.webp` | `lava_shelf` | Ceramic-shelled lava turtle |
| `assets/critter-sprite-gas.webp` | Gas giants (all three) | Amber balloon creature |

**How to wire them up:** In `worldTypes.js`, add a `critterSprite` field to each world. In `critterSystem.js`, change the texture load line:
```js
this._critterTex = this._loader.load(worldType?.critterSprite || 'assets/critter-sprite.webp');
```

### Continent Obstacle Sprites (for Feature 4.1)
| File | Style | Used by |
|---|---|---|
| `assets/continent-obstacle-crystal.webp` | Tall crystal spire, transparent bg | `shard_world` (continentStyle: 'crystal_shards') |
| `assets/continent-obstacle-rock.webp` | Flat-top mesa island, transparent bg | `archipelago`, `dustlands`, `lava_shelf` |

**How to use:** When building continent obstacle meshes in `planet.js` or `continents.js`, load these as billboard sprites (THREE.Sprite) placed on the planet surface at continent positions generated by `rng()`.

### UI / Environment
| File | Use |
|---|---|
| `assets/lobby-background.webp` | Background image for `lobbyScreen.js` overlay div |
| `assets/moon-texture.webp` | Apply to moon sphere meshes in `moons.js` via `THREE.TextureLoader` |
| `assets/food-source-sprite.webp` | Replace procedural food spheres in `critterSystem.js` `_spawnFood()` |
| `assets/voxel-colony-icon.webp` | Colony voxel billboard or HUD icon |

**Lobby bg wiring:** In `lobbyScreen.js` `_buildUI()`, the overlay div has `background: #000010`. Replace with:
```js
background: url('assets/lobby-background.webp') center/cover no-repeat, #000010
```

**Moon texture wiring:** In `moons.js`, the moon sphere material is a plain `MeshStandardMaterial` with a color. Add:
```js
const moonTex = new THREE.TextureLoader().load('assets/moon-texture.webp');
// pass to material: map: moonTex
```

---

## 6. How to Run Locally (Outside Rosebud — section was previously §5)

The project is buildless — just serve the files from a local HTTP server (ES modules require HTTP, not `file://`):

```bash
# Option A: Python
python3 -m http.server 8080

# Option B: Node (npx)
npx serve .

# Option C: VS Code Live Server extension
# Right-click index.html → "Open with Live Server"
```

Then open `http://localhost:8080` in Chrome or Firefox.

**No npm install needed.** All dependencies (`three`, `tone`) are loaded from `https://esm.sh` via the importmap in `index.html`.

---

## 6. Extending the Importmap

If you want to add new CDN libraries, edit the `<script type="importmap">` block in `index.html`:

```json
{
  "imports": {
    "three": "https://esm.sh/three@0.160.0",
    "three/": "https://esm.sh/three@0.160.0/",
    "tone": "https://esm.sh/tone@14.7.77",
    "your-lib": "https://esm.sh/your-lib@version"
  }
}
```

Three.js addons (OrbitControls, etc.) are imported as:
```js
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
```

---

## 7. Prompting Tips for Claude

When continuing this project with Claude (Anthropic), paste in the relevant file contents alongside your request. Claude works best when it can see the actual code rather than just descriptions.

**Recommended workflow:**
1. Share the full content of any file you want to change
2. Share `config.js` and `worldTypes.js` as constant context (they're short and define the whole game's parameter space)
3. For audio work, also share `audioSystem.js`
4. For UI work, also share the `<style>` block from `index.html`

**Useful prompt prefix:**
> "This is TIDAL GENESIS, a buildless Three.js + Tone.js voxel planet game. No build step — pure ES modules. Here are the relevant files: [paste]. Please [task]."

**Claude model recommendation:** Use **Claude Sonnet 4** or **Claude Opus 4** for complex multi-file refactors. Sonnet 3.5 is fine for isolated feature additions.

---

## 8. Known Quirks & Gotchas

- **Tone.js lazy init**: `audio.start()` MUST be called after a user gesture. It's already guarded in `main.js` via a `_audioStarted` flag on the first click/keydown/touch. Don't instantiate Tone nodes at module scope — they go inside the `_init()` method of `AudioSystem`.
- **`rng()` vs `Math.random()`**: The seeded PRNG is in `sessionSeed.js`. Some older parts of the codebase may still call `Math.random()` directly — these won't be reproducible with seed replay. Audit before implementing feature 4.3.
- **`window._audioSystem`**: This global is how `critterSystem` and `roundManager` fire SFX without circular imports. It's set in `main.js` line ~50. If you refactor, maintain this pattern or switch to an event emitter.
- **Gas giant Van Allen belts**: `vanAllenBelts.js` handles both the visual rings AND the irradiation detection. It exposes `getIrradiatedCount()` and `getIrradiatedCritters()` used by `roundManager` and `audioSystem`.
- **Splash page X key**: X is context-sensitive — during splash it cycles pages, during a round-end screen it ends the session early, during game-over it returns to title. The state machine is in `roundManager.js`.
- **`promptInitials()` is async**: `_triggerGameOver()` in `roundManager.js` is `async` and awaits the initials widget. State is set to `'initials'` during this window to block Enter/X from interfering.
- **High score key**: `localStorage` key is `tidal_genesis_scores_v2`. If you change the entry schema significantly, bump to `_v3` and add a migration or the old entries will cause JSON parse issues.

---

*End of handoff notes. Good luck — the universe needs its critters saved.*
