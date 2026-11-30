# Tidal Genesis — Batch Note v2.60 FLAGSHIP (2026-07-22)

Belt pass (Claude Code, continuing Grok Build's handoff). Prior ship: v2.48
(Micro Jam 058 submission line). User directive: Meaty/Spiracle-class UE5
treatment + "make it more logical about getting these creatures to survive
by putting the infrastructure pieces in gameplay."

## Web (live/) — infrastructure is now gameplay, everywhere

| Change | Detail |
|---|---|
| **Continents (handoff §4.1+§4.4)** | New `continents.js` — deterministic rng() placement, obstacle billboards + style meshes (crystal/mesa/lava/rocky). Critters inside a footprint are kernel-slowed (45%) and rim-repulsed. **A channel/gate within 0.11 rad carves passage** — the obstacle yields to player engineering. |
| **Dam tide-shelter** | Critters hugging a dam take ×0.65 burn/freeze death chance (kernel). Every tool now has a survival role: channels route, gates kick, pumps bounce to colonies, colonies shelter, dams break the tide, continents make routing matter. |
| **Backlash feedback (§4.5)** | `flashBreak()`: red mesh flash + `#warning-flash` + two-thud `playVoxelBreak()` before removal. |
| **TIDAL MASTERY ★★★** | Kernel-rated on game-over: ★★★ ≥90% avg / 3+ rounds (or ≥75% / 5+); ★★ ≥70% / 2+ or 1500+ credits. |
| **Kernel dual-path** | `live/tidal-kernel.js` ↔ `tools/wasm/tidal_kernel.c` ↔ UE `tidal_kernel.c` — mastery, shelter, passage, backlash, world/moon/tool counts. |

## UE5 (ue5/) — FLAGSHIP module `TidalGenesis` (UE 5.8, L3)

- `UTidalCritterSwarmComponent` — SoA lon/lat swarm; tide temp = sun-dot;
  continent slow + carve-passage + dam shelter read the SAME kernel; camera-
  distance LOD tick.
- `ATidalGameMode/GameState/PlayerController/PlayerPawn` — orbit-camera pawn
  carrying the swarm; session state incl. MasteryStars.
- `UTidalRaidSubsystem` (full kernel surface), `UTidalPlatformSubsystem`
  (Steam/Play stubs), `UTidalBlingSubsystem` (14-cue Niagara/GameplayCue catalog).
- `TidalDataRows.h` + `datatables/`: TidalWorlds (8), TidalMoons (6),
  TidalToolStrengths (5), TidalAchievements (8).
- `STEAM_PLAY_REMASTER.md` — spine doc + ship checklist.
- **L3 receipt:** `UnrealEditor-TidalGenesis.dll` built 2026-07-22 (UE 5.8),
  `ue5/BUILD_RECEIPT_L3.txt`. (One UHT fix en route: `ETidalInfraType`
  needed a 0 entry.)

## Zips
- `tidal_genesis-v2_60-itch.zip` (live/)
- `tidal_genesis-v2_60_FULL.zip` (live + tools + ue5 + receipt + this note)

## Deferred (honest)
- Seed replay input (§4.3) — seed visible/copyable, entry field still absent
- Leaderboard pagination (§4.6), mobile tool swipe (§4.7)
- UE: DataTable asset import, Niagara systems for the Bling catalog,
  Enhanced Input mapping contexts, L4 editor Play
