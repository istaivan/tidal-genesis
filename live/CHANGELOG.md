# TIDAL GENESIS — Changelog

> Each entry corresponds to a single delivered zip. Version increments scale with
> the magnitude of changes (≈0.01 × change-cluster count, larger for foundational
> work). Format intentionally human-readable — no semver, no machine parsing.

---

## v4.50 — 2026-11-28 — Full Compaction Recovery, All 8 Exo-World Mechanics Live, Live Fluid Flux & Colony Repair

**Magnitude:** `50` (`0.01 × 50 = +0.50`, advancing `v4.00 → v4.50`). Forensic archaeology across `original rosebud version/` (`v1.50`), `Tidal_Genesis_1_57..2_48.zip`, `tidal_genesis-v2_60_FULL.zip`, and `v4.00` recovered every lost feature and strongly wired every unfulfilled promise across physics, 3D visuals, WASM kernels, audio, and UI telemetry.

- **Compaction-Recovered `v1.50–v2.60` Polish & Telemetry:** Restored 3-layer deterministic `_spawnRadiationBurst()` (violet inner splatter + radioactive lime equatorial ring + fast white-hot streakers), dynamic `critter.auraRing` / `isBody` emissive flicker / radiation spasms / `#rad-bar` / `getFoods()` / `getLostCount()`, `_schedulePadChord()` harmonic ambient pad bed, `MoonSystem.getTidalDirection()` & `getMoonPositions()` wired into fluid particle drift & live synchronized `.dxf` Astrolabe rendering, Round-End Extinction/Catastrophic banners + Round History table, Game-Over Detailed Credit Cash-Out + `🏛💥` Destroyed Colonies + `💰 EARNED` panels, and the `🏛 COL` column in Hall of Fame.
- **All 8 Exo-World Unique Mechanics Live:** Gas Giant 4-band counter-rotating jet-streams reading `worldType.bandColors`; `jovian_ribbon` E/W ammonia jet shear (C99 WASM) + lightning-synthesized food blooms; `neptunian_veil` 3 orbit-twisted 3D Storm Vortex Columns + 120 falling Diamond Rain particles; `chromatic_giant` live Magnetic Resonance Coherence (D WASM) & crackling plasma arcs; `lava_shelf` `invertDanger: true` Igniform thermophilic curve (`-30%` burn / `+45%` freeze via Rust WASM) + pulsing magma fissure corridors; `dustlands` 5 glowing Subsurface Blowhole Vents vs exposed-rock penalty; `archipelago` tidal flood/drain island breathing (WAT WASM) + low-tide rim tide-pools; `shard_world` dynamic tidal fracture surges; `cryo_ocean` sub-glacial thermal rift currents; plus live `#world-phenomenon-display` telemetry inside `#solar-display`.
- **Infrastructure Polish, 3D Colony Integrity, Shop Repair & Zero Dead `CONFIG`:** Wired Zig WASM `fluid_flux_x1000` into live channel water scale/glow/speed & pump RPM; added 3D Colony Integrity Ring (`hpRing`) + C99 WASM-priced `🔧 REPAIR` button inside `SHOP [B]`; restored `surfaceVoxelWorld()` / `_gridToWorld()`; wired all 10 previously-dead `CONFIG` keys (`0/28` dead keys enforced by `tools/audit_tidal.mjs`).
- **5-Language Polyglot WASM + UE5 C99 Expansion:** Added 6 additive exports (`tidal_jet_stream_x1000`, `tidal_repair_cost`, `zig_fluid_flux_x1000`, `rust_world_hazard_mul_x100`, `wat_archipelago_flood_x1000`, `d_mag_coherence_x1000`), byte-synced C99 into `ue5/Source/TidalGenesis/Private/tidal_kernel.c` & `TidalKernel.h` (`386` parity assertions, `0` drift).

---

## v4.00 — 2026-11-27 — 5-Language Polyglot WASM, 6 Polyasset Formats, Calm 38-Track Soundtrack & Full Modernization

**Magnitude:** `140` (`0.01 × 140 = +1.40`, advancing `v2.60 → v4.00`). Fixed 180° longitude offset (`gridToLonLat`), inverted `DIFFICULTY_SAFE_SHRINK`, canonical solar thermodynamics, Keplerian Syzygy + 8s Forecast, 9 Genesis Evolution Traits, Round 5 Ascension, 12 Achievements, Field Codex `[C]`, Seed Replay, Paginated Hall of Fame, Mobile Swipe, 5-Language WASM (`261` parity assertions), 6 Polyasset formats, 38-track calm Soundtrack, 10-page Title Deck + Line Count Splash, 4 Keep-Forever ZIPs + Win64 Portable EXE + `promo/v4.00/`.

---

## v2.60 — 2026-07-22 — FLAGSHIP: Continents Land, Dams Shelter, Backlash Bites, Tidal Mastery, UE5 Remaster Spine

**Magnitude:** foundational pass (+0.12). Closes handoff §4.1 and §4.5 —
the last two high-impact outstanding items — and completes the
"infrastructure is gameplay" arc: every tool now has a survival role.
Adds the dual-path kernel + a full UE5 flagship module (Meaty/Spiracle
class) under `ue5/`.

### Continents rendered AND physical (handoff §4.1 + §4.4)
New `continents.js` (`ContinentSystem`). For every `hasContinents` world:
- Deterministic `rng()` placement (seed-replay friendly): spread
  longitudes, latitudes within the playable ±40° band, footprint radius
  0.22–0.38 rad.
- **Visual:** the long-unused `continent-obstacle-crystal.webp` /
  `continent-obstacle-rock.webp` billboards, layered (additive philosophy)
  over procedural style meshes — crystal spires (`crystal_shards`), mesa
  slabs (`mesa_terrain`), basalt ridges (`lava_flows`), rocky domes
  (`rocky_islands`). Sprites breathe with a gentle pulse.
- **Gameplay:** critters inside a footprint are slowed to a kernel-rated
  45% speed and rim-repulsed — their flee vectors genuinely bend around
  obstacles. `fleeSpeedMultiplier` stops being a lie.
- **Infrastructure carves passage:** any CHANNEL or GATE influencer
  within the kernel passage radius (0.11 rad) of a critter neutralises
  the obstacle — the corridor you build through a continent is the way
  your critters survive it. Structure influence is applied *before* the
  slow so carved corridors carry critters through at full pull.

### Dam tide-shelter
Dams stop being movement-only. `_damShelterMul()`: critters hugging a
dam (tight 0.10-rad field) take kernel-rated ×0.65 burn/freeze death
chance, blending to no protection at the field edge. Dams don't help
against radiation — altitude is not a tide problem. Now every tool has
a survival role: channels route, gates accelerate, pumps bounce to
colonies, colonies shelter, dams break the tide.

### Backlash feedback (handoff §4.5)
`voxelGrid.flashBreak()`: the doomed voxel flashes red for 350ms, the
`#warning-flash` edge flashes, and a new two-thud `playVoxelBreak()`
crack fires (audibly the opposite of the placement click) before
removal. The strength trade-off is finally legible.

### TIDAL MASTERY ★★★ (kernel dual-path)
New `tidal-kernel.js` (`window.TIDAL_KERNEL`) + C twin
`tools/wasm/tidal_kernel.c` — mastery stars, shelter/passage/backlash
constants, world/moon/tool counts. Game-over screen now leads with a
star rating: ★★★ ≥90% avg over 3+ rounds (or ≥75% over 5+),
★★ ≥70% over 2+ rounds or 1500+ credits earned, ★ otherwise.

### UE5 flagship module (Meaty/Spiracle class)
`ue5/` — module **TidalGenesis** (UE 5.8, C99 kernel in-module):
SoA `UTidalCritterSwarmComponent`, GameMode/State/PC/Pawn,
`UTidalRaidSubsystem` (kernel surface), Platform + Bling subsystems,
DataTable row types + `datatables/*.csv` (8 worlds, 6 moons, 5 tool
strengths, achievements), `STEAM_PLAY_REMASTER.md`. Built to L3 via
`tools/ubt_build.ps1` — receipt `ue5/BUILD_RECEIPT_L3.txt`.

### Files touched
- NEW `continents.js`, `tidal-kernel.js`, `tools/wasm/tidal_kernel.c`,
  `ue5/**` (flagship module)
- `critterSystem.js`: `setContinents`, obstacle application in `update`,
  `_hasPassageNear`, `_damShelterMul` (wired into burn/freeze death)
- `voxelGrid.js`: `flashBreak`
- `tideSystem.js`: backlash path uses `flashBreak`
- `audioSystem.js`: `playVoxelBreak`
- `main.js`: `ContinentSystem` construction + wiring + safeUpdate
- `roundManager.js`: mastery stars on game-over
- `index.html`: kernel script tag
- `version.js`: v2.60

---

## v2.48 — 2026-05-17 — Help Overlay, Onboarding Tips, Tool Accents, Audio Fix

**Magnitude:** ~6 change clusters, +0.04. Pre-deadline polish pass focused
on first-time-player friendliness and one real audio bug.

### Bug fix: silent upgrade fanfare
`audioSystem.playUpgrade()` was scheduling notes using
`window.Tone ? window.Tone.now() : 0`. But the project imports Tone as
an ES module — it was never assigned to `window`. The fallback `0` is
in the past, so Tone silently dropped the notes. Now uses the imported
`Tone.now()` directly. Upgrade purchases ping with their 3-note rising
trill as designed.

### In-game ❓ HELP button
A new yellow help button sits at the right end of the tool bar. Click it
or press <kbd>H</kbd> to open a quick-reference overlay covering all 6
tools plus the shop and session-end rules. Closes via the button, H key,
ESC, or click outside. Doesn't pause the game — players can keep glancing
at it during a round if they need to.

The reference text is condensed (one short paragraph per tool) so it
loads instantly and fits on one screen. Each tool's card uses the
tool's signature color border so the visual match between the toolbar
button and the help card is obvious.

### Tool button color accents
Each `.tool-btn` now has a `data-accent` attribute and a CSS rule that
tints the bottom border with the tool's signature color:

- Channel: cyan-blue
- Dam: warm tan
- Pump: orange
- Gate: violet
- Remove: red
- Colony: teal

Active state still uses the bright cyan-green highlight. Inactive
buttons are now glanceable by color instead of having to read every
label.

### First-round onboarding tips
Three sequential `_flashMsg` tips fire ONLY on round 1 of a fresh
session, guarded by per-tip flags:

1. **At 8s with no placements:** "💡 Click the surface to place
   channels — they guide critters away from danger"
2. **At 25s with placements but no colony:** "💡 Press 6 then click
   to plant a colony — they earn credits & shelter critters"
3. **At 45s with a colony:** "💡 Open 🏪 SHOP (top right) to spend
   credits on upgrades"

Each tip fires at most once. Returning players who place fast see no
tips at all (the flags require time AND specific state).

Flags reset to `false` on session start so a player who fails out and
restarts gets the tips again. A player who completes the round with
all three tips fired sees no tips in round 2+.

### Colony icon updated
Tool bar colony icon changed from 🦎 to 🏛 to match the in-game splash
and shop. The 🦎 was a leftover from when colonies were "outposts"
rather than "hatcheries."

### Files touched
- `index.html`: tool bar restructured with `data-accent` attributes;
  new help button; new help overlay HTML; new CSS for per-tool
  accent borders + help button hover
- `main.js`: H/ESC keybinding; help button click handler; close
  button click handler; click-outside-to-close on the overlay
- `roundManager.js`: three onboarding tip flags + check in update
  loop; flag reset on session start
- `audioSystem.js`: `playUpgrade` uses imported `Tone.now()` (bug fix)
- `version.js`: bumped to v2.48
- `export-metadata.json`: metadata refresh

### What the player will feel
- First time on the page: tips guide them through place → colony →
  shop without reading any docs
- Mid-round confusion: tap ❓ for an instant reference card, no
  pause needed
- Scanning the toolbar: each tool's color hints at its role even
  before reading the label
- Buying an upgrade: actually hears the satisfying triple-note fanfare
  (was silent in v2.36/v2.44)

---

## v2.44 — 2026-05-17 — Session Affinity, Credit Cash-out, Bastioned Tier, Splash Refresh

**Magnitude:** ~15 change clusters spanning critter behavior, scoring,
high scores, visuals, audio, and splash content. +0.10. Closes most
explicitly-deferred items from the v2.06–v2.36 roadmap and adds a
permanent version stamp.

### Session engineering affinity
Critters now grow more responsive to networks as the player places
pieces across the session. Mechanically:

- New `_sessionPlacements` counter on CritterSystem
- New `notePlacement()` API called by VoxelGrid on every
  channel/gate/pump registration
- New `_sessionAffinity()` returns `1.0 + min(0.6, count × 0.04)`
  — saturates at +60% after ~15 placements
- Applied to channel pull AND swim, gate pull AND kick magnitude,
  pump bounce AND first-entry impulse
- Counter resets on session start (not on round start)

The narrative: "the more the player commits to engineering, the more
the critters trust it." A first-round player who's placed 2 channels
gets baseline behavior; a fifth-round player who's built a coherent
network across multiple rounds sees critters genuinely racing into
their infrastructure.

### Forced-ending clarity
The user noted the failed-round transition wasn't clearly framed as a
session end. Both extinction and <30%-survival banners now include a
subline explicitly stating "Session terminated. Unspent credits will
cash out on the next screen." The round-end title reads
"ROUND N FAILED — SESSION ENDS" instead of just "FAILED". The colony
bonus and overpop penalty get their own rows in the breakdown.

### Credits cash out as score
At game over, every remaining unspent credit converts to 2 points of
score, added to `totalScore` BEFORE the high-score submission. Rate
calibrated so 500 unspent credits ≈ one PERFECT round bonus
(1000 pts). The cash-out is displayed as its own purple panel in the
game-over breakdown showing both the credits-converted and total
earned.

`_totalCreditsEarned` is a separate cumulative tracker (never
decreases when spent), distinct from `this.credits` (current
spendable balance). Both reset on session start.

### Credits column in high scores
`highScores.submit()` now accepts a `creditsEarned` parameter
(defaults to 0 for backwards-compat with old saved entries). The
leaderboard layout grew from 9 to 10 columns; new `💰CRED` column
sits between COL and SCORE. Game-over passes `_totalCreditsEarned`
to submit.

### Tier 3 BASTIONED colony
Previously deferred in v2.26 as "scoped out". Now wired:

- Cost: 400 credits
- Shelter mul: 0.05 (95% protection inside)
- Hardness divisor: 4.2 (vs 2.5 for FORTIFIED) — survives almost
  anywhere
- Visual: floating golden crown (torus + 6 jewel tetrahedra) above
  the dome, plus a translucent amber plasma halo pulsing around
  the pad base
- Crown reuses the existing `spinRing` rotation handler for the
  slow rotational shimmer

The hardness divisor table in `_updateColonyDamage` was retuned to
`[1.0, 1.5, 2.5, 4.2]` from the linear `(1 + tier × 1.2)` so the
shop's stated multipliers match what the simulation actually does.

### flowConfidence actually used
Networks have always computed a flowConfidence value (1.5 when
colony-seeking, less otherwise) but it was never read. Wired now:

- VoxelGrid pushes `inf.networkConfidence` onto each member's
  influencer entry, both at network construction AND on every
  3-second flow re-eval (not just direction flips)
- CritterSystem captures `alignConf` alongside `alignDir`/`alignAxis`
  when picking the nearest channel/gate
- The downstream swim magnitude is now `c.speed × 1.2 × alignAmt × alignConf`
  — colony-seeking networks swim 50% faster

So a network with a colony at one end now reads as visibly more
urgent — critters bee-line toward safety rather than drifting.

### Destroyed colonies surfaced
VoxelGrid has been tallying `_totalDestroyed` since v2.26 but
never displayed it. Game-over breakdown now shows an orange panel
"🏛💥 N colon(y/ies) destroyed this run by extreme environmental
damage" when the count is > 0.

### playUpgrade audio
Called by `_upgradeColony` and `_upgradeNetwork` but didn't exist.
Now plays a three-note rising trill (E5 → A5 → C6) via the fanfare
synth — a tiny fanfare for purchases.

### Centralized version module
New `version.js` exports `GAME_VERSION = 'v2.44'`. Imported by both
`titleScreen.js` (lobby pre-game) and `roundManager.js` (in-game
splash) so the version is single-source-of-truth and visible to
the player. Per the user's request: "find an appropriate spot on
the title screen going forward from here on, to always put the
version number."

- TitleScreen: under the copyright cascade, faint cyan Orbitron
  text, low opacity so it doesn't distract
- In-game splash title page: bottom right of the body, same
  styling for consistency

### In-game splash content refresh
The `SPLASH_PAGES` array in roundManager.js had v1.x-era stale text
(referenced "switchable gate barriers" which don't exist anymore,
missed all of: morale/panic, networks, economy, gate kicks, pump
bounces, mid-round shop, forgiving scoring curve, session-end rules).

Three pages rewritten:

- **Title:** new mission/AI/networks/economy/session-end card layout
- **Controls:** Tools section corrected — Pump is "bounce critters
  to colonies" not "force flow", Gate is "velocity kick downstream"
  not "switchable barrier", Colony is "hatchery & shelter zone"
  not "plant outpost"
- **Scoring:** old POOR/EXTINCTION rows replaced with STEADY/ROUGH
  reflecting the v2.26 forgiving curve; new dedicated Colony Bonus
  and Session-End Rules cards

### Files touched
- `critterSystem.js`: session affinity (counter, API, mul function),
  applied to channel/gate/pump influences; flowConfidence captured as
  `alignConf` and used in swim; tier-3 shelter mul in `TIER_MULS`
- `voxelGrid.js`: `notePlacement()` call on network registrations;
  `networkConfidence` pushed to influencers on build AND on re-eval;
  tier-3 colony mesh visuals (crown + jewels + halo); hardness
  divisor table in colony damage
- `roundManager.js`: cash-out in `_triggerGameOver`;
  `_totalCreditsEarned` tracker; reset block on session start
  includes new vars; game-over breakdown includes EARNED stat,
  cash-out panel, destroyed-colonies panel, colony-bonus row,
  session-end sublines; tier-3 in TIER_NAMES/COSTS/COLORS/BENEFITS
  arrays; `_upgradeColony` rewritten with proper tier-3 handling and
  HARDNESS_BUMP table; in-game splash pages rewritten;
  GAME_VERSION imported and stamped on title page
- `audioSystem.js`: new `playUpgrade()` method
- `highScoreSystem.js`: `creditsEarned` parameter on submit;
  leaderboard layout expanded to 10 columns with 💰CRED
- `titleScreen.js`: GAME_VERSION imported and stamped beneath the
  copyright cascade
- `version.js` (NEW): single source of truth for `GAME_VERSION`
- `export-metadata.json`: version + description bumped

### What the player will feel
- Place a couple of channels in round 1, see critters drift toward them
- By round 4 with 10+ pieces placed, see critters race aggressively
  into the network — the colony feels like it has muscle memory
- Hit a rough patch and slip below 30%, see a clear "SESSION ENDS"
  message that explains the unspent-credit cash-out before it happens
- Save up 200+ credits late in a run, see the +400 pts cash-out
  ticker after game over
- Spend 400 credits to BASTION a colony in genuinely hostile terrain
  and watch it tank damage that would have destroyed an unfortified one
- Upgrade purchases now have a satisfying triple-note fanfare
- Title screen always shows version `v2.44` so it's obvious which
  build you're playing

---

## v2.36 — 2026-05-17 — Network Tier Upgrades + Gate Kick + Pump Colony-Bounce

**Magnitude:** ~12 change clusters across two systems. +0.10 bump. Reframes
gates as their own mechanic (they had no real one) and makes the network's
upgrade tiers visibly transformative.

### The user's brief
"Emphasize that the higher quality the colonies and the tiers of channels
and pumps that the critters really like to slurp right into the channels
and go along the pumps and the pumps more effectively bounce the critters
straight to the colonies for safety, the more that is expended upgrading
the channel network. And a clearer conception of what gates do (and
invent that please if it didnt exist)."

### Network tier upgrades (parallel to colony tiers)
Each connected channel/gate/pump network now has a `tier` ∈ {0, 1, 2}.
Cost scales with network size:
- **IMPROVED (tier 1):** 30 cr × cells
- **PREMIUM (tier 2):** 90 cr × cells

A 5-cell network costs 150 cr to upgrade to IMPROVED, 450 cr to PREMIUM.
You can upgrade incrementally — IMPROVED first, then PREMIUM later.

Tier is preserved across structural changes (adding a cell to a tier-2
network keeps it tier-2; splitting a tier-1 network leaves both halves
at tier-1; merging two upgraded networks takes the higher tier).

### Channel tier scaling
The structure-influence math now reads `inf.networkTier` and applies a
multiplier:
- Tier 0 → 1.0×
- Tier 1 → 1.5×
- Tier 2 → 2.2×

Applied to both the attraction pull (how hard channels suck critters in)
AND the downstream swim speed (how fast they ride through). Premium-tier
channels are genuinely irresistible — a critter walking near one gets
slurped right in.

### Gates: invented mechanic
Previously gates were "weaker channels" — no distinct purpose. Now they're
**velocity boosters**:

- When a critter NEWLY enters gate radius (with proximity > 0.4), the
  gate applies a one-shot impulse along the network's flow direction
- Impulse magnitude: `0.18 × (1 + tier × 1.4)` — at tier 2, the impulse
  is ~3.7× baseline
- Critter is then debounced via `c._lastGateKey` so staying in the same
  gate doesn't repeatedly kick. Re-entering after ~0.35s or entering a
  different gate triggers a fresh kick
- A tier-2 gate hurls critters multiple cells in a single frame —
  visibly dramatic

This makes a channel-with-gates network into a "go go GO" pipeline:
critter slurps into channel → drifts to a gate → KICK downstream →
drifts to next gate → KICK → arrives at the colony at the end.

### Pumps: colony-bounce
Previously pumps amplified motion along the network's principal axis.
Now they **find the nearest colony anywhere on the planet** and bounce
critters toward it:

- Each frame, pre-compute the critter's nearest colony (one pass over
  influencers, ~5 colonies typical — cheap)
- The pump branch uses the colony's direction vector (normalized) as
  the push direction, NOT just the network axis
- Strength: `0.6 × proximity × pumpTier` where pumpTier is `[1.0, 1.6, 2.5]`
- Newly entering a pump radius adds a one-shot impulse — same idea as
  gates but pointed at the colony

So pumps work as colony-seekers: drop a pump near a danger band, and any
critter passing through gets thrown toward the nearest hatchery for safety.
At tier 2 this is forceful enough to throw critters several cells through
the air.

### Network colony-seek (flow direction override)
Already done in the prior unfinished work, integrating now: `_computeFlowDir`
in voxelGrid now checks every network member for nearby colonies (within
~2 cells / 12°). If found, the flow direction snaps to point TOWARD that
colony, overriding the temperature-gradient default. Network is flagged
`seeksColonyKey = true` (visible in shop UI as "→ seeks colony" vs the
default "→ flees danger").

So channel-to-colony funnels do exactly what they look like they should:
critters slurp into the channel from anywhere along its length, ride it
downstream in the colony's direction, get gate-kicked when they pass
gates, and pump-bounced when they pass pumps, arriving at the colony fast.

### Visual tier feedback
`_applyStructureTierVisuals(cellKey, tier)` adds per-cell decorations:

**Tier 1 (Improved):**
- Channels and gates get a gold emissive torus trim around their base
- Pumps get a gold collar around their lower body

**Tier 2 (Premium):**
- Channels get a magenta pulsing crest torus above the trough
- Gates get a magenta pulsing apex sphere
- Pumps get a counter-rotating second torus (animated by new
  `spinRingReverse` userData flag)

Network overlay (the glowing line + chevrons) also shifts color by tier:
- Tier 0: cyan
- Tier 1: gold
- Tier 2: magenta

Chevrons grow ~25% per tier and line opacity bumps. From across the
planet you can tell whether a network is upgraded.

### Shop UI: 🌊 FLOW NETWORKS section
A new section appears in the mid-round shop below colonies. Each network
shows:
- Tier name + color (BASIC / IMPROVED / PREMIUM)
- Cell count
- Flow direction tag (→ seeks colony / → flees danger)
- Tier benefits summary
- Upgrade button with cost

Shop now displays even when no colonies exist (so you can see your
networks listed for context) — though you need a colony to earn credits
to upgrade them.

### Title screen documentation
Added a "🌊 Flow Networks" card explaining the upgrade tiers and the new
gate/pump mechanics.

### Files touched
- `voxelGrid.js`:
  - `_buildNetworkComponentFromSet` takes `inheritedTier` parameter
  - `_rebuildNetworkAt` captures max tier from contributing networks
  - `_buildNetworkComponent` passes through inherited tier on stranded
    fragments
  - New `upgradeNetwork(networkId, newTier)` API
  - New `_applyStructureTierVisuals(cellKey, tier)`
  - `_buildOverlay` uses tier-colored line + chevron
  - `update()` animates `spinRingReverse` handler (counter-rotating ring)
  - Influencer registration includes `_cellKey` for debouncing
- `critterSystem.js`:
  - `_computeStructureInfluence` pre-computes nearest colony per critter
  - Channel branch uses `inf.networkTier` for pull and swim scaling
  - Gate branch redesigned with one-shot impulse + debounce + lingering
    boost timer
  - Pump branch redesigned with colony-bounce + first-entry impulse
- `roundManager.js`:
  - New `_buildNetworkShopSection()` builder
  - New `_upgradeNetwork(networkId)` handler
  - Shop event wiring for `.shop-net-upgrade-btn`
- `titleScreen.js`:
  - New "🌊 Flow Networks" card on scoring page

### What the player will feel
- Place a channel near a critter cluster and they get pulled in
  noticeably; upgrade to PREMIUM and they're sucked in irresistibly
- Add a gate to a channel and watch critters get yanked downstream
  when they cross it — visibly faster than the steady drift
- Drop a pump near a colony and watch critters get hurled toward
  the hatchery, even ones that weren't part of the network
- Build a channel-to-colony funnel: critters auto-stream toward the
  colony, accelerated by gates, slingshotted by pumps. A premium
  network feels like a working pipeline
- The shop's NETWORKS section gives a strategic spending option —
  do you upgrade the colony's protection, or the funnels that
  bring critters to it?

---

## v2.26 — 2026-05-17 — Economy, Shelters, Forgiving Scoring, Visible Tides, Heat Mirage

**Magnitude:** the largest single delivery so far. ~15 change clusters across
scoring, economy, gameplay, shaders, and visuals. The version bumps +0.20 to
reflect that this is more than a refinement pass — it adds three new
gameplay systems (economy, shelters, environmental colony damage) while
rebalancing fundamental scoring and introducing GPU shader work.

### 1. Forgiving scoring curve
The previous curve gave near-zero or negative scores from 50% down. New
curve has a positive floor between 30%-100%:

| Survival | Base | Notes |
|---|---|---|
| 100% | 1000 | PERFECT (unchanged) |
| 95% | 700 | GREAT |
| 85% | 350 | GOOD |
| 75% | **200** | (was 120) |
| 60% | **100** | (was 20) |
| 50% | **60** | (was 5) |
| 40% | **30** | new floor |
| 30% | **10** | still positive at the boundary |
| <30% | negative | failed round, session ends |

Plus a **colony bonus: +50 per surviving colony × (1 + 0.5 × tier)**. A
fortified colony alive at round end is worth +100. The user's design
brief: "small positives even when poor", "rebalance scoring AND slow the
on-screen tick."

### 2. Smoothed alive-bar
`_displayAlivePct` lerps from the true value asymmetrically:
- **Drop rate:** 0.55/sec — slow visual decay
- **Rise rate:** 4.0/sec — snaps up immediately when babies are born

True numeric text (`X / Y`) still reflects the real count. Only the bar
graph smooths, so the player has time to perceive losses without being
visually slapped to zero.

### 3. Credits + mid-round shop
Each alive colony produces ~2 credits/sec (+0.6/sec per tier). Persists
across rounds within a session, resets at title.

A **🏪 SHOP** button appears in the credits HUD when any colony is
placed. Clicking it pauses the round (via `critterSys.paused = true`)
and shows an overlay listing every placed colony with upgrade buttons:

- **Tier 1 — SHIELDED (50 cr):** +25% critter shelter, +85% hardness,
  4 metallic armor plates appear at the colony corners
- **Tier 2 — FORTIFIED (150 cr):** +50% critter shelter, +120% hardness,
  translucent purple dome + 4 cone spires

Clicking RESUME or the backdrop unpauses the round.

### 4. Colony shelter protection
New `_colonyShelterMul(critter)` in CritterSystem. Each frame, when a
critter is in the death-roll branch, this returns a multiplier ∈
[0.15, 1.0] reducing death chance for critters within any colony's
~9° shelter field. Proximity-blended (full protection at center,
fading to no protection at the edge).

- Tier 0: 0.60 (40% protection)
- Tier 1: 0.35 (65% protection)
- Tier 2: 0.15 (85% protection)

This is the "they're somewhat safe but could still be unlucky" behavior
the user described — critters orbit the colony in relative safety but
aren't immortal.

### 5. Colony environmental damage
`voxelGrid._updateColonyDamage(dt, time)` runs every frame:
- Samples the colony's local temperature
- If outside [0.30, 0.70] safe range, accumulates damage proportional to
  `depth² × DAMAGE_RATE × worldHarshness × (1 / (1 + tier×1.2))`
- Otherwise regenerates at REGEN_RATE
- When `hp ≤ 0`, the colony is destroyed via `_spawnColonyDestructionFx`

The quadratic depth scaling means moderately bad spots barely hurt, but
the planet's apex extremes (top ~5% on BRUTAL, ~1% on EASY) can destroy
even unupgraded colonies. Fortified colonies survive nearly anywhere
short of the hottest/coldest cells.

### 6. Visual fortification
`voxelGrid._upgradeColonyMesh(key, tier)` adds visible structures:
- **Tier 1:** four metallic blue armor plates (`MeshStandardMaterial`,
  emissive blue) at the corners of the pad
- **Tier 2:** translucent purple hemisphere dome covering the colony +
  four magenta cone spires at the corners

The player can see at a glance which colonies they've invested in. A
fortified colony reads as a clear defensive asset.

### 7. Leaderboard tracks colonies-survived
`highScores.submit(...)` now accepts `coloniesAlive`. Leaderboard
displays an `🏛N` column between RND and SCORE. Old entries without the
field show `🏛0` defensively.

### 8. Tidal bulge magnitude doubled
The user explicitly said: "we want the fluids on the surface to appear to
be bulging out more obviously due to the orbital positions of the moons,
since the game jam main theme was TIDES. but we want this to be fully
consistent in bulge pattern with correct physics for the moon paths just
exaggerated so a human could see the bulge magnitudes."

`moons.js` `_applyTidalBulge` bumped `maxBulge` from `0.062 × radius` to
`0.12 × radius`. The P₂ Legendre prolate-spheroid math is unchanged —
the bulge stays in the physically correct two-lobed prolate shape. The
bulge ring + trough ring opacities also bumped (0.15→0.22, 0.08→0.12)
for better readability of the visualization.

### 9. Liquid vertex-shader undulation
The liquid mesh's MeshStandardMaterial gets an `onBeforeCompile` patch
that injects:
```glsl
uniform float uTime;
// in vertex shader, after #include <begin_vertex>:
float wave1 = sin(position.x * 1.6 + uTime * 0.8) * 0.5;
float wave2 = sin(position.y * 2.1 + uTime * 1.1 + 1.7) * 0.5;
float wave3 = sin(position.z * 1.3 - uTime * 0.6 + 3.4) * 0.5;
float swell = (wave1 + wave2 + wave3) * 0.30;
transformed += normalize(position) * swell;
```

Three orthogonal sine waves displace the surface outward along its normal.
The waves are continuous and visible from any angle.
`planet.update()` ticks `uTime`.

### 10. Heat mirage fragment shader
Applied to surface (ice cap) material on hot worlds (`lava_shelf`,
gas giants, `plasma` category). `onBeforeCompile` replaces the
`<map_fragment>` chunk with a version that offsets the UV lookup by
multi-frequency sines of `uMirageTime`. Result: the surface texture
visibly shimmers like air over hot asphalt. Subtle (UV offset is
±~0.012) but unmistakable on the hot worlds.

### 11. Title screen scoring page rewrite
Now documents the new forgiving curve (with STEADY/ROUGH tiers replacing
POOR), the colony economy, and the credits/shop mechanics. Adds a
prominent purple "💰 Colony Economy" card explaining how hatcheries
work.

### 12. Smoothed gameplay state transitions
- Credits HUD hides on round end and game over
- Credits reset to 0 on session start (from title)
- `_lastDisplayedCredits` resets so the first frame after start
  forces a HUD refresh
- Shop state correctly resumes critterSys on close

### Files touched (10 files, 5 of them substantively)
- `roundManager.js` — credits state, HUD builder, shop overlay builder,
  upgrade handler, scoring rebalance, smoothed alive-bar lerp, hide-HUD
  hooks, colony bonus in score, voxelGrid setter
- `voxelGrid.js` — colony state Map, colony damage update, destruction
  FX, mesh upgrade visuals, `_temperatureAt` helper
- `critterSystem.js` — `_colonyShelterMul` helper, applied to both
  radiation and burn/freeze death rolls
- `planet.js` — liquid `onBeforeCompile` undulation, surface
  `onBeforeCompile` mirage on hot worlds, uniform ticks in update
- `moons.js` — bulge magnitude bump, ring opacity bumps
- `highScoreSystem.js` — `coloniesAlive` field, leaderboard column
- `titleScreen.js` — scoring page rewrite
- `main.js` — `roundManager.setVoxelGrid(voxelGrid)` post-construction wire

### Performance considerations
- Shader patches use the existing standard-material pipeline; no new
  draw calls, no full-shader replacement. Cost is a handful of extra
  shader instructions per fragment/vertex on the liquid + surface.
- Colony damage check is O(colonies) per frame — typically 1-5 colonies,
  trivial.
- Shelter check is O(colonies) per critter per death roll — also
  trivial since both are small.

### What the player will feel
- Mid-round, they can build credits, hit SHOP, upgrade their colonies
  with visible armor/dome — the strategic layer the game was missing
- Even rough rounds don't feel like a failure — small positives keep
  momentum
- The bar drops at a watchable pace; no more frame-perfect ugly slams
- Tides are *visibly* deforming the planet — the jam's theme is now
  graphically obvious from any camera angle
- Lava worlds shimmer like Vulcan and gas giants look properly turbulent
- The leaderboard now records strategic depth: how many colonies you
  kept alive across the run

### Known deferrals (intentionally not in this version)
- **Tier 3 BASTIONED** upgrade was scoped out — the two tiers shipping
  here cover the design intent. Tier 3 would extend the same pattern.
- **Per-critter-type credit rates** were scoped to a uniform 2 cr/sec.
  Adding diversity (gas critters more lucrative, etc.) is a future
  refinement.

---

## v2.06 — 2026-05-17 — Flow Networks: Bend-Aware Channels + Inferred Network AI

**Magnitude:** foundational system addition — placed structures now form
connected networks with inferred intent. ~10 change clusters. The version
crosses to 2.x because this is a substantive overhaul of how placed
structures behave.

### What it does
When the player places multiple channels (and gates and pumps) adjacent to
each other, the game now recognizes them as a single connected network.
Three things happen:

1. **Channel meshes shape-shift to match the network topology.** A channel
   with no neighbors is a closed bowl. With east+west neighbors it becomes
   a straight east-west piece with no walls on the east/west sides.
   With east+north neighbors it becomes an L-bend. With three neighbors
   it becomes a T-junction. With four it's an open intersection.
2. **A glowing overlay line connects every member of each network.**
   Cyan line segments trace between adjacent member cells with chevron
   arrows that animate along them in the network's flow direction. The
   player sees their disconnected placements forge into a coherent
   system — exactly what the user asked for ("graphical overlaying to
   hint that this is what the player built").
3. **The game infers an intelligent flow direction for each network.**
   At construction time and every 3 seconds thereafter, the system
   samples the temperature gradient at the network's center along its
   principal axis and picks the sign that steers critters AWAY from
   the current burn/freeze danger. Critters in the network follow
   THAT direction (not their personal wander direction) so well-placed
   infrastructure genuinely tends toward higher survival.

### The "AI in favor of the player" — what it actually is
Not a true planner. A simple analytical heuristic:

- Each network has a principal axis (lon or lat, whichever its members
  extend further along) — `_inferPrincipalAxis()`
- At a representative point on the network, compute temperature with the
  same formula `_critterTemp` uses
- Compare temperature 0.05 radians east vs west (or north vs south)
- Pick the direction that LANDS CLOSER to 0.5 (the midband, safest)
- Cache the sign as `network.flowDir` ∈ {+1, -1}
- Every 3 seconds (tides are slow), re-evaluate. If the sign flips,
  rebuild the overlay chevrons and update each member cell's influencer
  flow direction

This is the "interpret it favorably" promised — the player's network is
*automatically* steered the right way, so a player who builds a sensible
straight channel near the dawn terminator doesn't have to think about
which east/west they want.

### Implementation
Four-step flow inside `setVoxel()`:

1. **Snapshot pre-state** — record which 4 neighbor cells are
   network-eligible (channel/gate/pump) BEFORE the change
2. **Apply the change** — flip the data array, build the new mesh via
   `_buildAndRegisterMesh` (which now sets an explicit east/up/north
   basis so the bend walls land in the right places)
3. **Recompute affected network(s)** via `_rebuildNetworkAt`. Handles
   merging (placement joining two components) and splitting (removal
   stranding part of a network)
4. **Re-render neighbor meshes** — their bend role may have changed when
   this cell became (or stopped being) their neighbor

The mesh basis switch from `lookAt()/rotateX(π/2)` to explicit
`makeBasis(east, out, north)` is a quiet but important fix — it makes
child mesh local +X reliably "east" and local +Z reliably "north" at
every point on the sphere. The previous lookAt-based orientation worked
visually but had unstable local-X-vs-Z mapping, which would have made
the bend pieces look slightly wrong at random latitudes.

### Performance
Network recomputation is BFS over network-eligible neighbors and only
runs when relevant voxels are placed or removed (not every frame).
Players typically place 5-15 structures per round; the graph is tiny.
Flow direction re-evaluation runs every 3 seconds, once per network —
negligible cost. The chevron animation in `update()` iterates all
overlay children but that's also a small set.

### Files touched
- `voxelGrid.js` (big — most of the change is here)
  - Constructor adds `_nodeNetwork`, `_networks`, `_networkOverlay`,
    `_overlayMeshes` state
  - New helpers: `_isNetworkType`, `_key`, `_neighborCells`,
    `_neighborMask`, `_walkNetwork`, `_inferPrincipalAxis`,
    `_computeFlowDir`, `_rebuildNetworkAt`, `_buildNetworkComponent`,
    `_buildNetworkComponentFromSet`, `_buildOverlay`, `_teardownOverlay`
  - `setVoxel` rewritten with neighbor snapshot + network rebuild +
    neighbor re-render loop
  - `_buildAndRegisterMesh` factored out with explicit basis matrix
  - `_addChannelEffect` accepts neighbor mask, builds straight/bend/T/X
    wall configurations + flow indicator + axis-aware arrows
  - Channel base geo squared (1.05×0.18×1.05) for symmetric bends
  - `update()` animates chevron slides along network edges in flow
    direction, ticks periodic flow re-evaluation
- `critterSystem.js`
  - `_computeStructureInfluence` uses `inf.networkFlowDir/Axis` when
    available, falling back to critter wanderDir for orphan structures
  - Gates and pumps now contribute to network flow alignment
  - New `alignAxis` variable tracks lon-vs-lat principal axis

### What the player will notice
- Place two channels east-west: they connect, the walls between them
  vanish, the U-trough becomes a continuous corridor with flow arrows
  along its length
- Place a channel north of an existing one: the original gets an open
  side on its north edge; the new one has open south; they're visibly
  connected by a glowing cyan line with a moving chevron
- An L-shaped placement looks like a proper pipe bend, not two cubes
  awkwardly sharing a face
- The chevrons all point the same direction along a network — the
  direction the game has decided is the safe flow
- Watch a network long enough during a round: as the tide carries the
  burn zone past, the network's chevrons reverse direction (every
  ~3s the flow re-evaluates)
- Critters that wander into a network follow its flow direction, not
  their own — they get carried away from danger by infrastructure
  the player built

### Safety / balance
- The 3-second re-evaluation interval means networks can't continuously
  thrash directions — they pick a direction and commit
- Network flow only kicks in within the existing structure-influence
  radius (~6°), so distant infrastructure doesn't teleport critters
- Frozen-panic critters still respect their `structMul = 0.35` damper —
  even a perfect network can't auto-save them
- Channels still break under backlash at high strength (v1.50 mechanic)
- The system biases toward player success but doesn't TRIVIALIZE — the
  player has to actually place the network in a useful place

---

## v1.96 — 2026-05-17 — Tool Shapes + Critter Steering by Structures

**Magnitude:** foundational pass — visual identity for every placed tool +
genuine AI response to structures. ~10 change clusters.

### Problem
Placed structures used to ALL be the same 0.92³ cube with minor decorative
attachments — a player couldn't tell at a glance whether they'd placed a
dam or a channel because the silhouettes were identical. AND critters did
not actually respond to any structure beyond a one-shot push at placement
time. Place a channel, then the critter would happily wander right through
or past it; the channel did nothing as a persistent piece of infrastructure.

### Part 1 — Each tool now has its own silhouette

`_getGeo(type)` now returns a unique geometry per type rather than the
shared cube:

- **DAM** — `BoxGeometry(VS×0.22, VS×1.05, VS×1.05)` — tall thin slab
  walling off the longitude direction. Wide on the latitude axis so it
  reads as a literal wall. Tops with a dark capstone and amber hazard
  strips on both sides.
- **CHANNEL** — `BoxGeometry(VS×1.05, VS×0.18, VS×0.85)` — shallow floor
  base; U-trough walls (`BoxGeometry(VS×1.05, VS×0.35, VS×0.10)`) on
  both lat-facing edges; flowing water cube in the middle that slides
  in the X direction so flow is visible; two cyan ConeGeometry arrows
  pointing along the flow axis.
- **GATE** — `BoxGeometry(VS×1.0, VS×0.15, VS×0.7)` — low platform; two
  vertical purple posts on the X edges; pulsing magenta energy bar
  spanning between them; the existing v1.50 purple glow sphere preserved
  as the centerpiece.
- **PUMP** — `CylinderGeometry(0.42, 0.5, 0.92, 8)` — frustum cylindrical
  body that points outward from the planet (the cylinder's Y axis is
  the planet-outward axis after the standard `lookAt(0)/rotateX(π/2)`
  orientation). Spinning horizontal ring rotor around the mast; emissive
  cap on top.
- **COLONY** — `BoxGeometry(VS×0.95, VS×0.35, VS×0.95)` — short wide pad;
  critter sprite billboard, colony icon decal, and cyan glow ring all
  preserved from v1.57 but now sit ON TOP of the pad instead of below.

### Part 2 — Influencer registry on CritterSystem

New API:
```js
critterSystem.registerInfluencer(key, {lon, lat, type, strength})
critterSystem.unregisterInfluencer(key)
critterSystem.clearInfluencers()
```

`VoxelGrid.setVoxel()` now calls these on every placement and removal,
keyed by `${gx},${gy},${gz}`. The `lon, lat` are derived from grid
coords with the same formula as `surfaceVoxelWorld()`.

VoxelGrid gets the CritterSystem reference via a late-bound setter
(`voxelGrid.setCritterSystem(critterSystem)` in `main.js`) so circular
construction-order is avoided.

### Part 3 — Per-frame steering

`_computeStructureInfluence(c, dt)` is called once per critter per frame
inside the existing update() loop. It iterates the influencer map and
applies these forces:

- **CHANNEL** (radius ≈ 6°) — strong attraction pulling the critter
  toward the channel center, PLUS axis-alignment that boosts the
  critter's longitudinal motion in its existing wander direction. The
  effect is "snap into the channel and swim downstream." Critters keep
  their own chosen east/west sign — channels don't force one direction.
- **GATE** (radius ≈ 6°) — same attraction as channel but ~half strength;
  the "soft persuader."
- **DAM** (radius ≈ 4.5°) — lateral repulsion only. Push in the
  longitude direction AWAY from the dam, weak tangential nudge along
  the dam's length. Result: critter slides along the dam instead of
  bouncing off it or magically teleporting through.
- **COLONY** (radius ≈ 8°, wider than the others) — mild attraction.
  Critters wander toward the homestead naturally.
- **PUMP** (radius ≈ 6°) — directional amplification of the critter's
  current wander direction.

### Susceptibility — the design lever
The pull magnitudes are scaled by `susceptibility = 1.0 + (1 - morale) × 1.5`.
At morale=1.0 (calm), pulls are at baseline. At morale=0 (full panic),
pulls are 2.5× as strong. **A panicked critter is more easily steered
into safety by player infrastructure.** This is the "designers knew how
to entice them" lever — the panicked colony is more responsive to good
placement, so the player's intervention DOES rescue runs that would
otherwise extinct.

**Frozen-panic critters** are heavily resistant to influence
(`structMul = 0.35`). They CAN be pulled out of frozen state by very
close infrastructure, but it takes effort — preserves the design intent
that frozen-panic is genuinely lethal if untreated.

### Mitigations against trivial solutions
Three safeguards keep the game from being solved by spamming channels:

- Limited attraction radius (~6°) means one channel can't cover the
  whole equator
- High-strength tools have backlash (existing v1.50 mechanic) — they
  break after placement
- Frozen-panic resistance means once a critter is truly broken, only
  very close infrastructure rescues them

### Visual feedback animation fix
- The pump's spinning ring is now laid horizontal at construction time
  and animates with `rotation.z += dt × 4` only (one axis), so it spins
  cleanly around the pump's vertical mast instead of tumbling on two axes
- Channel flow water now slides along the channel's X axis in addition
  to bobbing — visible flow direction at a glance

### Files touched
- `voxelGrid.js`:
  - `setCritterSystem(cs)` setter (late wire from main.js)
  - `_getGeo(type)` switch with five distinct geometries
  - `setVoxel(...)` now register/unregister influencers and routes to
    new per-type decorators
  - New `_addDamEffect` (capstone + hazard strips)
  - Channel decorator: U-trough walls + flow + arrows
  - Gate decorator: posts + energy bar + preserved glow
  - Pump decorator: rotor + emissive cap
  - Colony decorator: pad-top positioning (icon/glow above the box, not below)
  - `update()` animation tweaked for spinRing and flow direction
- `critterSystem.js`:
  - `_influencers` Map on construction
  - `registerInfluencer/unregisterInfluencer/clearInfluencers` API
  - `_computeStructureInfluence(c, dt)` per-frame force computation
  - Movement loop calls structure influence with `structMul` for
    frozen-panic dampening
- `main.js`:
  - `voxelGrid.setCritterSystem(critterSystem)` post-construction wire
  - `divertCritters` now also fires for dam placement (was excluded)

### What the player will notice
- Each placed tool looks distinctly like what it is — fence, trough,
  gate, pump, pad — no more shapeless cube confusion
- Critters genuinely flow through channels you place
- Critters slide along dams instead of magically ignoring them
- Panicked critters near a channel snap into it and survive — rewarding
  good placement
- A channel placed on the safe-band edge can save an entire panicking
  cluster
- Far-off channels do nothing — placement near the actual critters matters

---

## v1.88 — 2026-05-17 — Survival Denominator Fix + Panic Lethality

**Magnitude:** scoring bug fix + difficulty tuning, two files. ~4 change clusters.

### The "fake win" bug

User caught this: the in-game HUD was showing "50 / 22" when a colony of 22
spawned 28 babies. The denominator was the *starting* count, not the
*peak* count, so once babies were born the survival fraction inflated past
100% and every round trivially scored PERFECT regardless of how many
critters actually died.

`getTotalCount()` returned `this.totalStartCount` — set once at round
start and never updated. Babies pushed `this.critters` but didn't touch
the denominator.

### The fix

Added `this.peakCount`, incremented every time a baby is born. Every
critter that ever existed in the round counts toward it. `getTotalCount()`
now returns `peakCount` instead of `startCount`.

Now: a colony that booms 22 → 50 and ends with 30 alive shows "30 / 50" =
60% survival, which correctly reflects mismanagement. A colony that
keeps all babies alive shows "50 / 50" = 100% = real PERFECT.

`getStartCount()` added as a separate getter for the original starting
count, in case any future feature wants the pre-boom number specifically.

### Knock-on effects (all positive)

- The score grade thresholds (PERFECT ≥95%, GREAT 85-95%, etc.) now have
  the meaning the design originally intended. PERFECT requires actually
  saving every critter that lives, including all the babies.
- The "failed round if <30% survival" rule from v1.78 now triggers more
  often, since the % is no longer inflated. This is what the user wanted.
- The in-game alive-bar visualization now correctly drops when babies
  are born — players see their fraction immediately shrink as the boom
  hits, signalling the increased difficulty live on screen.

### Panic lethality

User: "panicking critters should die more...quite a bit more often."

Two changes to the death-roll code in critterSystem update:

1. **Morale multiplier on death chance.** `moraleMult = 1.0 + (1.0 - morale) * 3.0`.
   At morale=1.0 (calm), the multiplier is 1.0 — same rate as before. At
   morale=0.0 (full panic), the multiplier is 4.0 — quadruple lethality.
   Applied to both burn/freeze deaths and radiation deaths.

2. **Frozen-panic surcharge.** Critters in freezePanic state (literally not
   moving while in danger) get an additional ×1.5 on top of the morale
   multiplier. Combined, a frozen-panic critter on a hostile world like
   chromatic_giant (worldDeathMult 2.0) at full panic faces
   1.0 × 0.042 × 2.0 × 4.0 × 1.5 = 12× the base rate. Appropriately savage.

3. **Base rate bumped 0.028 → 0.042.** The v1.78 base was too forgiving —
   most panic deaths weren't dying, they were just wandering through
   danger and out the other side. 50% higher base lethality means panic
   has real teeth.

Combined effect: a calm critter briefly in mild danger has the same
modest survival odds as before (good). A panicked critter deep in danger
or a frozen-panic critter dies fast (the design intent).

### World-specific exotic deaths
Already supported via `worldType.deathRateMultiplier` (1.0 chronos to
2.0 chromatic giant) and the gas-giant-specific death messages from
v1.57. The new morale multiplier composes with these — chromatic giant +
full panic + frozen = 12× base rate, with messages like "💥 Crushed by
pressure!" on gas worlds. Players will notice the exotic worlds bite
harder when their colony loses composure.

### Files touched
- `critterSystem.js`:
  - `startRound()` initializes `peakCount = startCount`
  - Baby spawn increments `peakCount`
  - `getTotalCount()` returns peakCount
  - New `getStartCount()` returns the original startCount
  - Death roll uses morale and freezePanic multipliers
  - Base death rate 0.028 → 0.042
- `titleScreen.js`:
  - Scoring guide page text updated to explain the denominator
    semantics — every baby joins both the colony AND the "must
    survive" tally

### What the player will notice
- Survival fractions display sensibly (alive ≤ peak)
- A boom isn't a free win anymore — the babies have to actually live
- Panicked critters drop visibly faster than calm ones in the same band
- Frozen-panic critters die almost certainly if not rescued quickly
- Hostile worlds (lava_shelf 1.6×, chromatic_giant 2.0×) feel meaningfully
  more lethal when the colony is in panic territory

---

## v1.84 — 2026-05-17 — Total-War-Style Morale Contagion

**Magnitude:** AI redesign — replaces v1.78's per-critter fixed panic with a
dynamic morale system. ~6 change clusters.

### Why the redesign
v1.78 gave each critter a fixed panic profile at spawn — they were stupid
*by birth*. That produced the right death rate on idle play but felt
arbitrary; even at the START of a round with no danger anywhere, individual
critters were already wired to be panicky.

The user wanted a Total-War-peasant feel: a cohesive colony resists panic
well, individual stress propagates outward visibly, and once a few break
the contagion accelerates faster than recovery can save them. Skillful
play that keeps everyone in the safe zone results in colony-wide calm.
Neglect produces visible expanding panic ripples.

### The new model
Each critter has a `morale ∈ [0, 1]` and a per-spawn `bravery ∈ [0.6, 1.2]`.

- **morale = 1.0** → near-perfect smart fleeing (reactionDelay ~0.05s,
  wrongWay <2%, freeze <1%). This is the calm baseline.
- **morale ≈ 0.5** → wavering (reactionDelay ~0.5s, wrongWay ~10%, freeze ~5%)
- **morale = 0.0** → full v1.78-style panic (the previous numbers, now
  reserved for actually-broken critters)

The mapping uses `panicT = (1 - morale)^1.5` — a soft shoulder at high
morale keeps the colony smart until things really start going wrong,
then the dropoff accelerates.

### Morale dynamics — three forces

**1. Personal stress (decay).** While in temperature or radiation danger,
morale falls at ~0.18/s, scaled by depth-in-danger and inverse bravery.
A critter alone in danger falls 1.0 → ~0.3 over ~4 seconds — generous
forgiveness window for the player to intervene.

**2. Neighbor contagion (the ripple).** Each critter's morale is pulled
toward the LOWEST morale of any neighbor within ~14° lat/lon proximity.
Lowest, not average — a single screaming peasant scatters the line, just
like Total War unit cohesion. Pull strength scales with how many panicked
neighbors are around, capped so a lone panicker can't overwhelm a calm
crowd but a panic cluster can. Brave critters resist.

**3. Witness shock.** When a critter dies, every alive critter within
~16° proximity takes an immediate ~0.25 morale hit (reduced by distance
and bravery). This is the cascade trigger: the first death drops nearby
critters into wavering territory, which then spreads via contagion.

### Recovery — slower than fall (the asymmetric forgiveness)

Recovery rate is 0.12/s — about 2/3 the fall rate — but ONLY when the
critter is personally safe AND no neighbors with morale below 0.6 are
nearby. This means:

- A lone safe critter recovers from low morale on its own (~7s from 0.3 to 1.0)
- A safe critter near panicking neighbors does NOT recover — it absorbs
  their panic via contagion
- The whole colony has to be roughly calm for any one critter to settle

This is exactly what makes skilled play stable: keep everyone safe and
the colony heals together. Lose just one cluster and the contagion can
overpower local recovery.

### Implementation cost
O(N²) per frame for the contagion pass, but N is capped at 80 critters
(BASE_CRITTERS hard cap), so worst case ~6400 ops/frame. Negligible
compared to the Three.js rendering work.

### Visual feedback
Players need to SEE the ripples. Two effects on low-morale critters:

- **Tremor** — small high-frequency vertical jitter added to the
  natural bob motion, amplitude proportional to (1 - morale).
- **Distress glow** — between morale 0.5 and 0.0, the critter's glow
  pulses faster and tints amber-orange (lerped from the critter's own
  color toward `#ff9933`). Players see a literal panic ripple expanding
  outward from a stress point even before the critters enter flee state.

### Baby inheritance
Babies spawned from food eating inherit `parent.morale * 0.85` (clamped
to min 0.2). Without this, a wave of fresh max-morale babies could
accidentally heal a panicking colony via contagion-by-calmness — which
would be a hilarious but unwanted bug.

### Files touched
- `critterSystem.js`:
  - Spawn now includes `morale: 1.0`, `bravery` (per-critter constant),
    `_phaseOffset` for tremor
  - `_spawnPanicProfile` now stores _max_ values to be scaled by morale
    rather than fixed values
  - NEW `_deriveBehaviorFromMorale(c)` — converts morale → behavior every
    frame; this is the heart of the dynamic system
  - `_rollPanicCommitment` now uses morale-derived chances
  - NEW `_updateMorale(dt, safeMin, safeMax)` — the contagion pass, runs
    once per frame before the per-critter state loop
  - `_killCritter` now applies witness-shock to all alive critters within
    ~16° proximity
  - State machine in `update()` derives `c.reactionDelay` from morale
    each tick
  - `_animateCritter` adds tremor to bob + distress glow for low morale
  - Baby spawning inherits dampened parent morale

### Tuning hooks
All the magic numbers are clearly named constants at the top of
`_updateMorale`:
- `STRESS_FALL_RATE` (0.18) — how fast personal danger drains morale
- `NEIGHBOR_PULL_RATE` (0.42) — how fast panic spreads
- `RECOVERY_RATE` (0.12) — how fast morale heals when safe
- `CONTAGION_RADIUS2` (0.06) — neighbor detection radius squared
- `WITNESS_RADIUS2` / `WITNESS_SHOCK` in `_killCritter` (0.08 / 0.25)

If after play-testing it feels wrong, raise RECOVERY_RATE to make play
more forgiving, raise NEIGHBOR_PULL_RATE to make cascades scarier.

### What v1.84 does NOT change
The "failed round" rules from v1.78 (extinction OR <30% survival ends
session) are unchanged. Difficulty levels (EASY/NORMAL/HARD/BRUTAL) still
scale via the same `_maxReactionDelay` / `_maxWrongWay` / `_maxFreezeChance`
multipliers — those just now represent the panic-zone maximum rather
than fixed behavior.

---

## v1.78 — 2026-05-17 — Panicky Critters + Failed Round Definition

**Magnitude:** core gameplay change — AI difficulty + new fail state. ~7 change clusters.

### Problem
Before this version, the critter AI was *too competent on idle*. A player
who placed no tools at all would still see most of their colony survive
because each critter dutifully fled the moment temperature crossed the
safe band, in the correct direction. The player's tools (channels, dams,
pumps, gates) were a nice-to-have, not a must-have. The game-jam
constraint (harder as you get stronger) was muted because idle play
wasn't dangerous enough to differentiate strategies.

Also: there was no defined "failed round." A 0% survival round just rolled
into the next one as if nothing had happened. The grade table showed
"FAILED <50%" but the consequence was a negative score, not a session end.

### Part 1 — Per-critter panic profiles

Each critter, at spawn time, gets a "personality" via `_spawnPanicProfile`:

- **reactionDelay** (0.35–1.45s × difficulty factor): how many seconds in
  danger before flee state activates. Until then, the critter keeps doing
  whatever it was doing (wandering, eating) regardless of impending death.
- **wrongWayChance** (10–35% × factor): when a panic commitment fires, the
  chance it picks the **suicidal** longitudinal direction. Latitude flee
  stays correct so radiation escape isn't outright suicide.
- **freezeChance** (5–18% × factor): chance the critter panic-freezes in
  place instead of fleeing, refusing to move at all (with tiny visual
  shiver). The most lethal panic mode.
- **panicCommitMin / panicCommitMax** (1.5–3.5s): once a wrongWay or freeze
  is committed to, it sticks for this many seconds before re-rolling. Long
  commitments mean a panic-frozen critter is probably dead.

The difficulty factor:
- EASY    → 0.70 (still very panicky, but survivable with active play)
- NORMAL  → 0.85
- HARD    → 1.00
- BRUTAL  → 1.15

### Part 2 — State machine rewrite

- `dangerTimer` tracks accumulated time in danger; flee state activates
  only when `dangerTimer >= reactionDelay`
- Returning to safe resets `dangerTimer` and **drops any panic commitment**
  (so the critter recovers cleanly when the player saves it)
- Each transition into a flee state triggers `_rollPanicCommitment()`
- `panicDuration` ticks down each frame; when it expires while still in
  danger, a fresh roll happens — gives a chance to escape bad behavior
  or persist in it

### Part 3 — Failed round definition

A round is "failed" if **either**:

- **Extinction** — every critter dies before the timer runs out (round
  ends immediately at the moment of last death)
- **Catastrophic loss** — at round-end, survival is under 30%

Either condition routes the player to the **game-over screen** rather than
advancing to the next round. Game-over flow then handles high-score entry
(if the cumulative total score qualifies for the leaderboard) and
leaderboard reveal exactly as before.

### Part 4 — Visual treatment for failed rounds

- Extinction event: distinctive crimson banner at top of round-end screen
  with "☠ EXTINCTION EVENT — ALL [CRITTERS] LOST"
- Catastrophic loss: less alarming but still red banner "💀 CATASTROPHIC
  LOSS — UNDER 30% SURVIVED"
- Round title changes from "ROUND N COMPLETE" to "ROUND N FAILED"
- Subtitle changes from "X% survived" to "Session ended"
- Button changes from "ROUND N+1 →" to "☠ SESSION OVER" or "💀 SESSION OVER"
- Button border + glow are red instead of green

### Part 5 — Documentation in splash pages

Updated the scoring guide on both the persistent title screen
(`titleScreen.js`) and the pre-round splash (`roundManager.js`) to:

- Show two distinct failure modes in the score row grid (FAILED at <30%
  and EXTINCTION at 0%), both labelled "SESSION OVER" instead of the old
  "Negative score!" since the negative-score effect is now the smaller
  consequence
- Added a red-tinted explainer card to the title screen scoring page:
  "⚠ Failed Round Rules — A round ends the entire session immediately
  if all critters die (extinction) OR fewer than 30% survive. Even on
  EASY, idle play wipes ~2/3 of the colony — engage your tools."

### Files touched
- `critterSystem.js` — added `_spawnPanicProfile`, `_rollPanicCommitment`,
  expanded critter object with panic state fields, rewrote state machine
  + movement to use reaction delay / commitment / wrong-way / freeze
- `roundManager.js` — `_endRound(reason)` signature, extinction detection
  in `update()`, failed-round routing via `_lastRoundFailed` flag, banner
  HTML in breakdown, updated scoring-splash text
- `titleScreen.js` — updated scoring page with two failure modes + rules card

### What the player will notice
- A critter wandering near a tide edge sometimes doesn't react in time
  and dies as the tide sweeps over it
- A critter occasionally bolts directly INTO the burn zone instead of
  away from it ("oh no")
- A critter freezes statue-still in a lethal band, even when its neighbors
  are fleeing
- Whole rounds end mid-timer with "EXTINCTION EVENT" when neglected
- Reaching round 3-4 on BRUTAL is a real achievement

### Tuning hooks
If the panic ends up too punishing or too lenient, the single tunable is
the formula in `_spawnPanicProfile`:
`const factor = 0.70 + Math.max(0, shrink) * 3.75;`
Increase the 0.70 base to make ALL difficulties less panicky; increase
the 3.75 multiplier to widen the gap between EASY and BRUTAL.

---

## v1.71 — 2026-05-17 — High Score Leaderboard: Farthest Round Column

**Magnitude:** single-file display tweak. 1 change cluster.

### The addition
The leaderboard now shows a **RND** column displaying how far each player
advanced in their run. The `rounds` field was already being recorded into
every high-score entry by `submit()`; we were just throwing the value away
at display time. Now it's surfaced as `R{n}` (e.g. `R3` for a player who
made it to round 3) in a violet-tinted column between WORLD and SCORE.

The natural read order of a row is now:

> rank → initials → world → **farthest round** → score → avg survival % → difficulty → date

### What this means for scoring legibility
Two players can now have similar scores via very different routes:
someone who barely cleared one BRUTAL round with 99% survival vs.
someone who powered through 5 NORMAL rounds. The new column makes that
distinction visible at a glance.

### Compatibility
Old high-score entries without a `rounds` value (none should exist —
`submit()` has always required it — but defensive belt-and-suspenders):
`?` is shown if the field is missing or null. No data migration needed.

### Files touched
- `highScoreSystem.js` — `buildLeaderboardHTML()` grid template expanded
  from 7 to 8 columns, header gains "RND" between WORLD and SCORE,
  row gains a `R{rounds}` cell. Container `max-width` bumped 580→620
  to give the extra column room.

---

## v1.70 — 2026-05-17 — Persistent Title Screen + Rotary Initials + 20 High Scores

**Magnitude:** cross-cutting feature add, new module + redesigned widget + flow change. ~6 change clusters.

### Persistent title screen (new flow)
Previously: load → lobby (mission parameters) → game. The lobby came up
immediately, which the user reported felt jarring — straight into
configuration with no front door.

Now: load → **persistent title screen** → lobby → game. The title screen
stays up until the user explicitly clicks **BEGIN MISSION ▶** (or hits
Enter). It's not a timed splash and doesn't auto-advance.

### Four cycling pages on the title screen
Press **X** or click the **▶** / **◀** buttons (or arrow keys) to cycle:

1. **TITLE** — game name, copyright cascade, tagline, brief lore
2. **🎮 CONTROLS** — full keyboard / mouse / touch reference, now
   leading with **Left-drag** since that's the primary orbit control as
   of v1.64 (also kept Right-drag as alt)
3. **📊 SCORING GUIDE** — survival % → grade → multiplier mapping,
   round multiplier explanation, overpopulation penalty explainer
4. **🏆 HALL OF FAME** — scrollable leaderboard showing all stored
   high scores

Dot indicators show position in the cycle. Pages wrap on both ends.

### Animated copyright cascade
Beneath the title on every page:

> **© 2026 Douglas P. Stoothoff**

Implemented per-letter: each character gets its own `<span>` with a
staggered `animation-delay` so the bobbing wave appears to ripple
left-to-right across the line. Two simultaneous animations:

- `tg-copyright-wave` (2.4s) — vertical translateY ±5px
- `tg-copyright-hue` (6s, linear) — color cycles through
  cyan → violet → magenta → gold → seafoam → back to cyan

Each letter is at a different point in both cycles, giving the
characteristic Stoothoff cascading-wave-of-colors look. The keyframes
are injected once into `<head>` and named `tg-copyright-*` to avoid
collision with any future styles.

### Rotary arcade initials entry (rewritten)
The high-score initials prompt was previously a keyboard-only typing
widget. Rewritten to the **classic 1980s arcade barrel-scroll style**:

- Three slot barrels, each showing the current letter centered + dim
  preview of previous letter above + dim preview of next letter below
- ▲ / ▼ buttons per barrel for scrolling (or ↑ / ↓ keys when focused)
- ← / → arrow keys to move between slots
- Click any barrel to focus it
- Direct A-Z typing also still works for modern players
- Enter on last slot confirms; Enter on earlier slots advances to next slot
- Each letter change has a brief scale-flash for tactile feedback

This is the Asteroids-1979 / Defender / Galaga vibe — pressing fire to
roll your letters, then advancing to the next. The visual barrel reads
as a literal mechanical wheel without the implementation needing to
animate continuous rotation (which is more effort than payoff at this
size).

### High score table: 12 → 20 entries
`highScoreSystem.js` `MAX_ENTRIES` bumped from 12 to 20. Both the
title-screen leaderboard and the in-game post-round leaderboard now
have `max-height: 50-54vh; overflow-y: auto` so a full 20-row table
scrolls inside its container on any viewport.

Existing high-score data on disk in `localStorage` is forward-compatible:
old saves with up to 12 entries simply have room to grow.

### Files touched
- **NEW** `titleScreen.js` — standalone module, ~280 lines, owns the
  pre-lobby experience entirely. No imports from `roundManager.js` to
  keep architectural cleanliness (does share visual style language).
- `main.js` — import `TitleScreen`, chain `title.show()` before lobby
- `highScoreSystem.js` — `MAX_ENTRIES: 12 → 20`; full `promptInitials()`
  rewrite for rotary style; new CSS animations (`ri-flash`) injected once
- `roundManager.js` — splash text updated "12 runs" → "20 runs"; in-game
  leaderboard area gets `max-height: 50vh; overflow-y: auto`

### What stayed the same
- Lobby (`lobbyScreen.js`) is unchanged — it's still where players pick
  world, solar type, difficulty
- RoundManager's pre-round splash (the one shown after lobby with
  world-specific lore) is also unchanged — it serves a different
  purpose from the new title screen
- `STORAGE_KEY` is `tidal_genesis_scores_v2` still — no migration needed
- All v1.64 left-drag controls, v1.61 audio resilience, v1.57 asset
  hookups still in place

---

## v1.64 — 2026-05-17 — Left-Button Drag-to-Orbit + Cursor States

**Magnitude:** core-UX feature add, two files. ~3 change clusters.

### The feature
Standard left-mouse-button drag now orbits the camera around the planet —
the convention users expect from every 3D viewer (Blender, Maya, Google
Earth, web GIS, three.js examples, etc.). Previously only right-button
drag did this, which is an unusual default that nobody discovered without
reading the help panel.

### Click vs. drag disambiguation
Adding left-drag could not break the existing left-click-to-place-voxel
behavior. The implementation tracks cumulative `|dx| + |dy|` movement
during the press; on mouseup:

- Left button + total movement < 5 px → treated as a **click**, places a voxel
- Left button + total movement ≥ 5 px → treated as a **drag**, no placement
- Right button → orbit-only, never places (preserving prior behavior)
- Middle button → reserved (wheel handles zoom)

The 5 px threshold tolerates trackpad jitter and accidental finger noise
without being so permissive that intentional small drags get misread as
clicks. (Most desktop OSes use 4-8 px for the same purpose internally.)

### Cursor states for discoverability
Three states on `renderer.domElement.style.cursor`:
- `grab` — default, hovering over the canvas
- `grabbing` — during an active drag
- (toolbar buttons keep their normal `pointer` cursor via their own CSS)

This is the visual cue that tells users without reading the help panel
that the canvas is interactive.

### Press-state cleanup edge cases handled
- `mouseup` listener is on `document` (not the canvas), so releasing
  outside the canvas still cleans up properly
- `window.blur` also clears the press state, in case the cursor leaves
  the window mid-drag and user releases in another app

### Files touched
- `main.js` — replaced the input section in `setupInput()`. Now also
  passes mousedown through `e.preventDefault()` so the browser doesn't
  start a text-selection drag while orbiting. Removed the standalone
  `click` listener since mouseup-with-low-movement now handles
  placement intent directly.
- `index.html` — help panel updated:
  - `Left-drag Orbit` (new, listed first as primary)
  - `Right-drag Orbit (alt)` (kept for muscle memory)

### What stayed the same
- Right-button drag → orbit (preserved as alternate)
- Mouse wheel → zoom (unchanged)
- Q/E A/D keys → orbit (unchanged)
- Touch: 1-finger drag = orbit, tap = place, 2-finger pinch = zoom (unchanged)
- Audio first-gesture trigger (left clicks still bubble `click` to document)
- All toolbar / lobby / mobile-strength buttons (DOM overlays, unaffected)

---

## v1.61 — 2026-05-17 — Critical Audio RangeError Fix + Render Loop Resilience

**Magnitude:** critical bugfix + cross-cutting defensive refactor. ~4 change clusters.

### The bug (root cause)
After v1.57 the user reported the game reached the first round but planet and
moons stopped rotating. Console showed an infinite stream of:

> `Uncaught RangeError: Value must be within [0, 0], got: 1e-7`
> `at i.exponentialRampToValueAtTime (Param.ts:326:8)`
> `at AudioSystem.update (audioSystem.js:150:32)`
> `at animate (main.js:111:11)`

**Diagnosis.** Line 150 was `this._tideFilter.frequency.rampTo(...)`. But the
constructor (line 48) connects `_tideLfo` to `_tideFilter.frequency` as a
signal modulator. Tone.js policy: when a Param has a connected modulator
signal, its own settable range is clamped to `[0, 0]` because the Param's
value is now controlled by the modulator audio rate, not by host code.
Calling `rampTo()` on a clamped Param throws `RangeError`. Because the throw
happened inside `audio.update()` which was called *before* `renderer.render()`
in the animate loop, the renderer never ran — planet rotation and moon orbits
were updating their model state correctly but nothing was being drawn.

That's why the symptom was "moons/planet don't move": they did, you just
couldn't see them.

### The fix (3 layers)

**Layer 1 — Fix the actual bug.** Removed the offending
`_tideFilter.frequency.rampTo(260 + tideDelta * 700, 1.2)` call. Replaced
it with `_tideLfo.frequency.rampTo(0.07 + tideDelta * 0.25, 1.2)`. The
gameplay-audio coupling intent (tide extremity → audible filter sweep
intensity) is preserved: instead of widening the filter range, tide
extremity now speeds up the LFO so the filter sweeps faster. Same payoff,
correct API usage. The LFO's own `frequency` Param is NOT modulated by
anything, so it's a free target.

**Layer 2 — `safeUpdate` wrapper in the animate loop.** In `main.js`,
every per-frame system call is now wrapped in a `safeUpdate(name, fn)`
helper that try/catches the call and logs the first failure once per
system name (with a `Set` to suppress repeats). The renderer call itself
is also wrapped. This guarantees that ANY future single-system throw,
in any update method, in any third-party library, cannot freeze the
renderer. Failed systems quietly no-op subsequent frames.

This is the most architecturally significant change: it converts the
fail-fast loop into a fail-soft one. The tradeoff is that a broken
system silently stops updating; the warning in the console makes that
detectable. For an arcade-style jam game where the worst outcome is a
frozen canvas, fail-soft is the right call.

**Layer 3 — Audio init resilience.** `AudioSystem.start()` now wraps
`_buildNodes()` in its own try/catch. If construction of any Tone node
throws (e.g. on a browser with patchy WebAudio support), the `_started`
flag is rolled back so `update()` bails on its first check rather than
hitting undefined nodes. Same fail-soft principle.

### Files touched
- `audioSystem.js` — removed broken ramp, added LFO-frequency ramp as
  replacement, added try/catch around `_buildNodes()` invocation
- `main.js` — `safeUpdate` helper added; every system update and the
  renderer call now wrapped

### Verification
- All 14 JS files parse clean with `node --check`
- Static audit: the only Param with a connected modulator in the entire
  audio graph is `_tideFilter.frequency` (now no longer ramped). All
  other `rampTo` call sites target Params that have no signal modulators.
- `volume.rampTo(-Infinity, …)` is the standard Tone idiom for fading
  to silence (Tone internally handles the linear conversion); left
  unchanged.

### What v1.61 does NOT change
No gameplay tuning. No new features. No asset hookups beyond v1.57's set.
This is a stability release. Continent rendering, seed replay, backlash
flash etc. are still deferred for a future version.

---

## v1.57 — 2026-05-17 — Itch.io Asset Hookup & External-Reference Removal

**Magnitude:** foundational pre-submission pass. ~7 distinct change clusters.

### External dependency cleanup (so the zip can be dropped into itch.io as-is)
- Removed all 4 `https://storage.googleapis.com/rosebud_staticfiles/*` script
  tags from `index.html` (ChatManager, ImageGenerator, ProgressLogger, OGP).
  None were referenced anywhere in game code; they were Rosebud-runtime telemetry.
- Replaced the Rosebud-branded loading splash with a Tidal Genesis branded one:
  hex SVG insignia, "⬡ TIDAL GENESIS ⬡" title, subtitle "VOXEL PLANET SURVIVAL",
  animated sweep bar. Same fade-out timing logic preserved. New element id
  `tg-loading-splash`.
- Deleted the now-orphaned `__rosebud/` directory (just held the icon PNG).
- Updated `export-metadata.json`: dropped `rosebudBuiltInSplash` block,
  bumped version + revision label.
- The `rosie/controls/` directory is retained (handoff notes mention it as
  the camera controller documentation) but those JS files are not loaded by
  `index.html` and `main.js` implements its own orbit camera. No active code
  reads from `rosie/`.

### Asset utilization — wired up everything the handoff §5 inventory called for
The handoff explicitly named generated assets that were sitting unused. Every
single one is now hooked up.

- **Per-world surface textures (was: all 8 worlds → ice).** `worldTypes.js`
  now points each world at its matching `assets/planet-surface-*.webp`:
  - `cryo_ocean` → ice
  - `shard_world` → crystal
  - `archipelago` → rocky
  - `lava_shelf` → lava
  - `dustlands` → rocky
  - `jovian_ribbon` → gas
  - `neptunian_veil` → neptune
  - `chromatic_giant` → plasma
- **Per-world critter sprites.** Added `critterSprite` field per world type;
  `critterSystem.js` reads it via `(worldType && worldType.critterSprite) ||
  'assets/critter-sprite.webp'`. Aquatic critter goes to ice worlds, rocky
  critter to rocky worlds, lava critter to lava shelf, gas-balloon critter to
  all three gas giants. Fallback to original generic sprite is preserved.
- **Moon texture.** `moons.js` `MoonSystem` constructor now accepts a `worldType`
  argument and lazily creates one shared `THREE.TextureLoader().load(
  'assets/moon-texture.webp')` instance, applied to every moon material as
  `map:`. Moon's existing color tint still shows through the texture's roughness.
- **Lobby background.** `lobbyScreen.js` overlay background CSS now layers
  `linear-gradient(rgba(0,0,15,0.82), rgba(0,0,15,0.92)),
  url('assets/lobby-background.webp') center/cover no-repeat, #000010`.
  Readable contrast preserved by the darkening gradient.
- **Food source sprite.** `critterSystem.js` `_buildFoodMesh()` now adds an
  additive `THREE.Sprite` of `food-source-sprite.webp` tinted by the food's
  color, layered over the procedural bloom/crystal mesh. Texture cached at
  class level (`CritterSystem._foodSpriteTex`) so it loads once per session.
- **Colony icon.** `voxelGrid.js` `_addColonyEffect()` now renders the
  `voxel-colony-icon.webp` as a flat ground plane beneath the existing critter
  billboard, with the soft glow ring underneath that. Both the icon and the
  ring pulse.

### Gas Giant UI Text Swap (handoff §4.2 — fully implemented)
- `populateSessionHUD()` in `main.js` now reads `worldType.isGasGiant` and sets
  the `#tide-bar-label` text dynamically:
  - gas giants → `◁ LOW PRESSURE · ALTITUDE BAND · HIGH PRESSURE ▷`
  - other worlds → `◁ FREEZE ZONE · TIDE LEVEL · BURN ZONE ▷` (unchanged)
- `critterSystem.js` `_killCritter()` death messages now pick between two
  message tables based on `worldType.isGasGiant`:
  - gas → `💥 Crushed by pressure!` / `🫧 Imploded — low pressure!`
  - other → `🔥 Scorched!` / `❄ Frozen solid!`
  - `☢ IRRADIATED!` stays the same for both
- Audio SFX labels intentionally left as `burn`/`freeze` since they're internal
  identifiers, not visible to the player.

### Architecture additions (small, threaded through)
- `VoxelGrid` constructor now accepts an optional `worldType`. `main.js`
  passes it through.
- `MoonSystem` constructor now accepts an optional `worldType` (currently
  used only to give the system access to per-world configuration in the
  future; the moon texture itself is universal). `main.js` passes it through.
- `CritterSystem` already had `worldType`; now actively reads `critterSprite`
  and `isGasGiant` from it.

### Test infrastructure (delivered alongside the zip, not inside it)
- A headless Playwright smoke test (`smoke.js` in dev workspace, NOT shipped)
  served the game over a self-hosted HTTP server and verified:
  - Splash hides itself after load (confirmed)
  - HUD title element exists with correct text
  - Tide bar label element exists and gets populated
  - `body` font-family resolves to `Orbitron, sans-serif`
  - 5 unique button elements rendered in the lobby overlay
- The sandbox blocks `esm.sh` and `fonts.googleapis.com` so full module
  bootstrapping couldn't be verified end-to-end in CI. Both load fine in any
  normal browser, including itch.io's iframe.

### What is intentionally NOT in this version
Per the user's direction (treat the game as 90% done, refine the 10%, don't
remove or rewrite systems): the following handoff §4 items are deferred.
Each is self-contained and can be tackled when prioritized.

- §4.1 Continent / Obstacle Rendering — geometry rendering for `hasContinents`
  worlds. Largest deferred item. Sprites for crystal-spire and rocky-mesa
  continents are already in `assets/` waiting.
- §4.3 Seed replay / deterministic sessions — the `SESSION_SEED` is shown
  copyable in the HUD but the lobby has no seed-input field yet.
- §4.4 Continent-aware critter pathfinding — depends on §4.1.
- §4.5 Tool backlash visual feedback — channel/pump/gate red-flash before
  removal when backlash chance triggers; the `#warning-flash` DOM element
  already exists.
- §4.6 Leaderboard pagination — top 12 entries currently render all at once.
- §4.7 Mobile tool selection — no swipe gesture; toolbar can be partially
  obscured by strength +/- buttons on small phones.

### File-level diff summary
- `index.html` — script tag removal, splash redesign, splash JS id update
- `worldTypes.js` — 8 surfaceTexture swaps + 8 critterSprite inserts
- `critterSystem.js` — per-world sprite load, food sprite billboard, gas-aware death msgs
- `voxelGrid.js` — accepts worldType param; colony billboard uses per-world sprite + colony icon
- `moons.js` — accepts worldType param; shared moon-texture instance applied
- `lobbyScreen.js` — background image wired
- `main.js` — passes worldType to MoonSystem & VoxelGrid; tide-bar label dynamic
- `export-metadata.json` — version + revision label updated
- `__rosebud/` — deleted

---

## v1.50 — 2026-05-16 — Initial Rosebud Export

Baseline export from Rosebud.AI with `_HANDOFF_NOTES.md` and final asset
generation. Contained Rosebud splash branding, 4 Rosebud telemetry script
tags, and an asset inventory that was generated but not fully wired into the
code. See `_HANDOFF_NOTES.md` for the full snapshot of state at this point.
