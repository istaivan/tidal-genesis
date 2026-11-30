# Tidal Genesis — Steam / Play Remaster Spine (v2.60 FLAGSHIP)

UE 5.8 module **TidalGenesis** — Meaty/Spiracle-class remaster skeleton.
Web ship of record stays `live/` (buildless Three.js + Tone.js); this module
is the platform spine that carries the same kernel rules to Steam/Google Play.

## What's here

| Piece | File | Role |
|---|---|---|
| Kernel (C99, in-module) | `Source/TidalGenesis/Private/tidal_kernel.c` | Dual-path twin of `live/tidal-kernel.js` — mastery, shelter, passage, backlash |
| Kernel surface | `UTidalRaidSubsystem` | BlueprintCallable wrapper over every kernel export |
| SoA swarm | `UTidalCritterSwarmComponent` | Critters in lon/lat SoA buffers; tide temp, flee, continent slow + carve-passage, dam shelter, camera-distance LOD |
| Framework | `ATidalGameMode` / `ATidalGameState` / `ATidalPlayerController` / `ATidalPlayerPawn` | Orbit-camera pawn carrying the swarm; session state (score, rounds, credits, mastery) |
| Platform | `UTidalPlatformSubsystem` | Achievements + save-run stubs (wire OnlineSubsystem at ship) |
| Bling | `UTidalBlingSubsystem` | Niagara / GameplayCue name catalog (tide surge, backlash crack, moon wake, aurora…) |
| DataTables | `datatables/*.csv` + `TidalDataRows.h` | 8 worlds, 6 moons, 5 tool strengths, 8 achievements |

## Infrastructure-is-gameplay parity

The v2.60 web rules and this module read identical kernel constants:
- Continent footprints slow critters to `tidal_continent_speed_x100()`% and rim-repulse
- A CHANNEL/GATE within `tidal_passage_radius_x1000()` carves passage (obstacle yields)
- DAM lee-side shelter multiplies burn/freeze death by `tidal_dam_shelter_x100()`%
- `tidal_mastery_stars(avgPct, rounds, credits)` is the single mastery authority

## Build

```
powershell -ExecutionPolicy Bypass -File tools\ubt_build.ps1 `
    -ProjectRoot "<game>\ue5" -Module TidalGenesis -Engine 5.8
```

Receipt: `ue5/BUILD_RECEIPT_L3.txt` + `Binaries/Win64/UnrealEditor-TidalGenesis.dll`.
L4 = open in editor, drop `ATidalGameMode` into a map, Play.

## Ship checklist (later)
- Import `datatables/*.csv` against the row structs
- Niagara systems for the Bling catalog names
- Enhanced Input mapping context for OrbitYaw/OrbitPitch + tool hotkeys 1–6
- OnlineSubsystem (Steam) achievements against `TidalAchievements.csv`
