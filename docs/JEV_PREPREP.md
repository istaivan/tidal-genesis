# JEV PREPREP — Tidal Genesis Micro Jam 058 May 2026

*2026-09-19 18:47 · 21 files, 9,910 lines under the web root · model claude-sonnet-5 · cap $5.00 a sweep · ZERO spent (this is analysis)*

A slice is one function, one bounded question, one JSON answer, one additive file with a deterministic
twin. Ranked by how decision-shaped the code is (branches, listed options, rolls). The PROMPT under each
is the form polyjev will put to Jev at sweep time; STATE and OPTIONS are filled from the running game then.

## The slices

### 1. `decide:critterSystem._deriveBehaviorFromMorale` — score 2.5 · worst $0.0130

- **where:** `live/critterSystem.js` line 239, `_deriveBehaviorFromMorale` · 0 branches, 0 listed options, 0 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~596 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js
  _deriveBehaviorFromMorale(c) {
    // Map morale [0,1] → panic intensity [0,1] using a curve that's flat
    // near morale=1 (calm regime) and steepens as morale falls (cascade).
    // panicT = (1 - morale)^1.5 gives a soft shoulder at high morale.
    const panicT = Math.pow(1 - c.morale, 1.5);
    // Baseline floor — even at morale=1 there's a sliver of imperfection
    // so brave critters don't look mechanical. Timid critters (low bravery)
    // have a higher floor.
    const floor = 0.06 * (1.5 - Math.min(1.4, c.bravery));
    const t = Math.max(floor, panicT);
    return {
      reactionDelay: t * (c._maxReactionDelay || 1.0),
      wrongWay:      t * (c._maxWrongWay || 0.2),
      freeze:        t * (c._maxFreezeChance || 0.1),
    };
  }
```

</details>

### 2. `decide:sessionSeed.pickSolarType` — score 2.5 · worst $0.0118

- **where:** `live/sessionSeed.js` line 171, `pickSolarType` · 0 branches, 0 listed options, 0 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~370 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js
export function pickSolarType(r) {
  return SOLAR_TYPES[Math.floor(r() * SOLAR_TYPES.length)];
}
```

</details>

## Learnings for polyjev (recursive — read back before the next game)

- 2 candidate places across 21 files: decide 2
- worst case per question at claude-sonnet-5: $0.0118–$0.0130; a $5 sweep buys 385+ questions of the dearest shape
