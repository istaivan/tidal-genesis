# TIDAL GENESIS — Development Reflections

> A working notebook for design observations, game-jam alignment notes, and
> architectural decisions made during the post-Rosebud refinement phase
> (Claude, Anthropic). Companion to `CHANGELOG.md` (which logs *what* changed
> per version) and `_HANDOFF_NOTES.md` (the original Rosebud→Claude transfer).

---

## 1. Game Jam Alignment — Micro Jam 058 "TIDES"

### Primary prompt: TIDES
The game's central mechanic is literal: moon orbits produce tidal forces that
distort the safe temperature band on the planet surface (or pressure band on
gas giants). This is implemented in `tideSystem.js` — the normalized tide
"temperature" sweeps between `FREEZE_THRESHOLD: 0.25` and `BURN_THRESHOLD:
0.75`, with the playable safe band shrinking and shifting as moons cross.

This isn't a metaphorical use of "tides." Moon mass × orbital geometry
literally drives the danger zones. Players see moons orbit, watch the bulge
ring shift on the surface, and predict where their critters need to flee.
This is the strongest possible reading of the prompt — a designer judging
the jam should not be able to remove the moons and have the game still work.

### Secondary constraint: "It gets harder as you get stronger"

This is the bit that requires the cleverest engineering, and where the
critter-multiplication mechanic does its heavy lifting. The constraint is
implemented along **two reinforcing axes**:

**Axis A — Tool strength inversely correlated with control:**
- `config.js` defines `STRENGTH_FLOW_RATES: [0.02, 0.06, 0.14, 0.28, 0.5]`
  — power 1 is anaemic but precise, power 5 is overwhelming but chaotic.
- `STRENGTH_INSTABILITY: [0, 0.01, 0.04, 0.12, 0.35]` — high strength
  introduces random perturbation per tick.
- `STRENGTH_BACKLASH: [0, 0, 0.1, 0.3, 0.7]` — high strength gives a
  chance per use that the placed voxel breaks afterward.

Already implemented and shipping.

**Axis B — Critter multiplication on rich food (the user's stated design):**
- When critters reach food sources, there's a chance of multiplication
  ("RICH FOOD! +N critters — harder to manage!" message already fires
  from `critterSystem.js` around the food-consumption path).
- More critters = harder to keep aggregate survival % high.
- Scoring (`roundManager.js`) ranks survival %: PERFECT (≥95%) gives the
  largest multiplier; FAILED (<30%) is a heavy penalty.
- So the very thing that *should* feel like winning (your colony booming)
  threatens your score multiplier unless you're playing near-perfectly.

This second axis is the secret sauce that makes the constraint sing rather
than just feeling like an arbitrary difficulty knob. The player has to
*manage* prosperity, not just survive scarcity.

### Why "Crematoria from Chronicles of Riddick" is a good comp
The user invoked the Crematoria thermodynamic survival reading. The game's
day-night terminator with deadly heat one side / lethal cold the other is
the exact same fantasy, plus tides shoving the safe band around. The
analogy holds in spirit and in mechanic.

---

## 2. v1.57 design decisions worth recording

### Asset hookup philosophy: additive, never replacing
The Rosebud-generated assets (`food-source-sprite.webp`,
`voxel-colony-icon.webp`, etc.) were produced alongside the procedural
geometry that already does similar visual jobs. I had two paths:

(a) Strip out the procedural geometry and replace with flat sprites
(b) Keep the procedural geometry and layer sprites *over or beneath* it

I picked (b) everywhere. Reasoning:
- Procedural meshes give the game its depth and parallax — flat sprites
  alone would look more 2D.
- The user explicitly said "interpret additively, not subtractively."
- Sprites layered with additive blending read as a glow or aura, which
  enhances rather than competes with the procedural form.

Result: food now has a soft halo sprite over its procedural petals; colonies
have the colony icon as a ground decal beneath the critter billboard.

### Per-world critter sprites for gas giants
All three gas giants (`jovian_ribbon`, `neptunian_veil`, `chromatic_giant`)
got the same `critter-sprite-gas.webp` rather than three unique ones — the
asset folder only contained one gas-creature sprite. Per the handoff §5
mapping table, this matches Rosebud's original intent: one "amber balloon
creature" sprite serves all gas worlds. If three unique gas creature
sprites were generated later, the field is `critterSprite` per-world and
each can be pointed independently.

### Gas giant text swap kept narrow
Handoff §4.2 listed several relabelings: tide bar, splash text,
death messages, optional audio. I did the tide bar label (`#tide-bar-label`)
dynamically in `populateSessionHUD()`, and swapped the death messages.

I did *not* edit the splash screens in `roundManager.js`, because:
- The splash text in `roundManager.js` already has an `isGas` variable
  (line 23) that conditionally shows the radiation-belt warning text.
- Doing a full prose rewrite of the splash body for gas giants would be a
  text-design pass that risks degrading copy quality without user review.
- The death messages are the player-facing per-event moments; getting those
  right has the highest user-noticeable payoff.

### Test infrastructure stays out of the zip
The Playwright smoke test (`/home/claude/smoke.js`) sits in the workspace,
not in the deliverable. Reason: the zip is what gets dropped into itch.io,
and itch.io doesn't need Node test harnesses. The smoke runner is purely
my development tool. CHANGELOG documents what it tested.

### Why `esm.sh` and Google Fonts stay external
The user picked "keep CDN, smaller zip" before the segment break. itch.io's
HTML5 hosting allows fetching external resources at runtime, and inlining
Three.js + Tone.js + Orbitron would add ~1-2 MB and require build
infrastructure that this buildless project deliberately avoids. The trade
is a brief network dependency at first load; once cached, subsequent loads
are instant.

If a future jam ruling requires fully-offline operation, bundling becomes a
+0.12-ish change: vendor `three.module.js`, `Tone.js`, and the Orbitron
WOFF2 files into the zip, swap the importmap to relative paths, embed the
font @font-face. Documented but not done.

---

## 3. Known gaps before submission (use as a triage list)

Ordered by my read of impact-per-effort. Strong recommendation to tackle the
top 2-3 if there's time before the deadline (7pm tomorrow).

1. **Continent rendering (handoff §4.1).** Right now `hasContinents: true`
   worlds say they have obstacles but the player sees none. The
   `continent-obstacle-crystal.webp` and `continent-obstacle-rock.webp`
   assets are sitting unused. Even a quick implementation (place N billboard
   sprites on the planet surface at deterministic rng-generated lat/lon,
   no pathfinding integration) would massively improve the visual
   distinction between worlds. Estimated effort: ~+0.08 version bump.

2. **Tool backlash visual feedback (handoff §4.5).** When a channel breaks
   from backlash, currently it just vanishes. A red flash before removal
   plus a low-pitched break SFX would make the strength-tradeoff *legible*
   to the player — they'd actually feel the cost of cranking the strength
   up. The `#warning-flash` DOM element exists already. Estimated effort:
   ~+0.04 version bump.

3. **Seed replay input field (handoff §4.3).** The seed shows in the HUD
   already; players can copy it. Adding an "ENTER SEED" input to the lobby
   so they can paste it back closes the loop. Audit of `Math.random()` vs
   `rng()` usage is the time sink here. ~+0.07.

4. **Leaderboard scrollable / paginated (§4.6).** Top 12 entries can
   overflow on phones. Quick CSS fix (scroll container) is +0.02; full
   pagination UI is +0.05.

5. **Mobile tool swipe (§4.7).** Game jam playtest scoring often happens
   on phones. Worth checking if the toolbar is usable on mobile at all
   before deciding the size of this fix.

---

## 4. Versioning convention going forward

User direction: increment ≈ 0.01 × magnitude of changes, scaled larger for
foundational work. Calibration after v1.57:

| Change shape | Increment |
|---|---|
| Single-file tweak, no behavior change | 0.01 |
| Single-feature add, isolated to one or two files | 0.02–0.03 |
| Cross-cutting refactor or multi-file feature | 0.05–0.07 |
| Foundational pass touching most systems | 0.07–0.15 |
| Major architectural shift | 0.20+ |

v1.57 was a foundational pass (asset hookups across 5+ files + cleanup +
test infra), hence +0.07 from baseline.

---

## 5. itch.io submission checklist (still TODO before 7pm tomorrow)

These are user actions, not Claude actions:

- [ ] Drop the v2.48 (or later) zip into itch.io project page
- [ ] Check "play in browser" on the project settings
- [ ] Set viewport dimensions on itch.io to match game canvas
  (`config.js` doesn't pin a fixed resolution — Three.js renders fullscreen,
  so itch.io's "embed in fullscreen" toggle is the easy choice)
- [ ] Verify the page loads with audio context allowed (itch's iframe
  sometimes needs an extra click to enable audio — that's a known itch quirk,
  not a game bug; the game already handles this in `main.js`'s `_audioStarted`
  flag waiting for the first user gesture)
- [ ] Fill in jam submission form with the TIDES prompt + "harder as
  stronger" constraint explanation
- [ ] Screenshots: lobby is a good cover image; an in-game shot of a moon
  causing a tidal bulge near distressed critters is the money shot

Good luck. The universe needs its critters saved.

---

## 6. Post-mortem — the v1.57→v1.61 audio freeze bug

This is worth recording as a reusable lesson, because the failure mode is
genuinely tricky and could recur.

### What happened
A single line in `audioSystem.js` `update()` called `rampTo()` on a Tone.js
Param that had a signal modulator connected to it. Tone clamps such Params
to `[0, 0]` because the Param's value is driven by the audio-rate modulator,
not by host code; calling `rampTo()` (which uses `exponentialRampToValueAtTime`
internally) on a clamped Param throws `RangeError`. The throw happened in the
animate loop before the renderer call, so the game halted visually even though
its state was updating correctly.

### Why this is sneaky
1. The line that fails (`_tideFilter.frequency.rampTo(...)`) is several
   functions away from the line that creates the modulator connection
   (`_tideLfo.connect(_tideFilter.frequency)`). The cause and the symptom
   are spatially separated in the file.
2. The error message references `1e-7`, which makes you think the issue is
   a numerical underflow in your math. It isn't — `1e-7` is just Tone's
   protective floor value, applied AFTER the Param refuses the input. The
   real issue is the Param's range, not your target value.
3. The error stack points only at `audioSystem.js:150` and `main.js:111`,
   both of which look correct in isolation.
4. Symptom presents as "rendering froze" rather than "audio failed," so
   you look at the renderer first.

### Heuristics for future Tone.js work
- If a Tone Param's value is driven by `.connect(otherSource)`, treat it
  as **read-only from host code**. Don't call `.value =`, `.setValueAtTime`,
  or `.rampTo` on it. Modulate the source instead.
- Whenever audio behavior should respond to game state, identify which
  Params are free (no incoming connection) and target those.
- When in doubt, `node.frequency.input.numberOfInputs` > 0 indicates a
  modulator is connected. (Useful for runtime asserts during dev.)

### Heuristics about render-loop robustness
- The pre-fix animate loop assumed every system would never throw. Any
  single throw silently killed the rest of the frame. This is a brittle
  pattern for game loops, especially when third-party libraries (Tone,
  THREE) are involved.
- The new `safeUpdate` pattern (try/catch per system, log-once per name)
  is cheap (a few hundred ns of try/catch overhead per frame) and converts
  hard failures into soft degradation. Strongly recommended for any future
  per-frame additions.

### Why this didn't show up in v1.50
The user reported the bug *in v1.57* but it almost certainly existed in
the original v1.50 Rosebud export — the buggy code is in the original
audioSystem.js, untouched by v1.57. v1.57 may not have changed when audio
starts (still gated on first user gesture), so it likely existed silently
in Rosebud's preview environment too, but Rosebud's preview may have
handled errors differently, or the user simply hadn't started a full round
during testing there. Either way: present from before, fixed now.

