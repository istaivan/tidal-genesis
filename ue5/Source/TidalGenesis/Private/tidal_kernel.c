/* tidal_kernel.c — Tidal Genesis dual-path v4.00
 * C99 canonical kernel (compiled to WASM + synced byte-identically into
 * ue5/Source/TidalGenesis/Private/tidal_kernel.c).
 * Preserves all 10 v2.60 ABI exports untouched and adds v4.00 solar/tide/syzygy/scoring math. */

unsigned int tidal_mastery_stars(unsigned int avg_survival_pct,
                                 unsigned int rounds,
                                 unsigned int credits_earned) {
    if ((avg_survival_pct >= 90u && rounds >= 3u) ||
        (avg_survival_pct >= 75u && rounds >= 5u)) return 3u;
    if ((avg_survival_pct >= 70u && rounds >= 2u) || credits_earned >= 1500u) return 2u;
    return 1u;
}
unsigned int tidal_dam_shelter_x100(void) { return 65u; }
unsigned int tidal_continent_speed_x100(void) { return 45u; }
unsigned int tidal_passage_radius_x1000(void) { return 110u; }
unsigned int tidal_continent_repulse_x100(void) { return 90u; }
unsigned int tidal_world_count(void) { return 8u; }
unsigned int tidal_moon_count(void) { return 6u; }
unsigned int tidal_strength_levels(void) { return 5u; }
unsigned int tidal_backlash_x100(unsigned int strength) {
    static const unsigned int table[5] = { 0u, 0u, 10u, 30u, 70u };
    return table[strength < 5u ? strength : 4u];
}
unsigned int tidal_continent_count(unsigned int world_index) {
    static const unsigned int table[8] = { 0u, 3u, 5u, 4u, 6u, 0u, 0u, 0u };
    return table[world_index < 8u ? world_index : 0u];
}

/* ── v4.00 Additive Kernel Exports (Solar, Safe-Band, Syzygy, Genesis Scoring) ── */

/* Compute effective temperature [0..1000] from sun dot [-1000..1000],
 * solar burn_intensity_x100 (e.g. 55=Red Dwarf, 100=Yellow, 220=Red Giant, 300=Blue Hypergiant),
 * and pulsar/flare surge_x100 (0..100). */
unsigned int tidal_solar_temp_x1000(int dot_x1000,
                                    unsigned int burn_intensity_x100,
                                    unsigned int surge_x100) {
    int d = dot_x1000;
    if (d < -1000) d = -1000;
    if (d >  1000) d =  1000;
    /* Base linear t in [0..1000] */
    int t = (d + 1000) / 2;
    /* Solar bias: stars hotter than 100 shift effective heat upward (wider burn zone);
     * cooler stars (<100, e.g. Red Dwarf 55) shift downward (wider freeze zone). */
    int bi = (int)burn_intensity_x100;
    if (bi < 40) bi = 40;
    if (bi > 350) bi = 350;
    int shift = ((bi - 100) * 65) / 100;
    int flare = ((int)surge_x100 * (t > 400 ? (t - 400) : 0)) / 1000;
    int res = t + shift + flare;
    if (res < 0) res = 0;
    if (res > 1000) res = 1000;
    return (unsigned int)res;
}

/* Safe band lower bound [0..1000].
 * diff_shrink_x1000: SIGNED! Negative on EASY (-70 => WIDER safe zone),
 * Positive on HARD (+45) and BRUTAL (+95 => NARROWER safe zone). */
unsigned int tidal_safe_min_x1000(unsigned int base_min_x1000,
                                  unsigned int tide_x1000,
                                  int diff_shrink_x1000) {
    int delta = ((int)tide_x1000 - 500) * 22 / 100;
    int v = (int)base_min_x1000 - delta + diff_shrink_x1000;
    if (v < 80)  v = 80;
    if (v > 470) v = 470;
    return (unsigned int)v;
}

/* Safe band upper bound [0..1000]. */
unsigned int tidal_safe_max_x1000(unsigned int base_max_x1000,
                                  unsigned int tide_x1000,
                                  int diff_shrink_x1000) {
    int delta = ((int)tide_x1000 - 500) * 18 / 100;
    int v = (int)base_max_x1000 + delta - diff_shrink_x1000;
    if (v < 530) v = 530;
    if (v > 920) v = 920;
    return (unsigned int)v;
}

/* Syzygy tidal amplification x100: 100 baseline, up to 175 when multiple moons align with sun. */
unsigned int tidal_syzygy_amp_x100(unsigned int aligned_moons, unsigned int total_moons) {
    if (total_moons == 0u) return 100u;
    if (aligned_moons <= 1u) return 100u;
    unsigned int amp = 100u + (aligned_moons - 1u) * 24u;
    if (aligned_moons >= total_moons && total_moons >= 3u) amp += 15u;
    return amp > 185u ? 185u : amp;
}

/* Canonical forgiving round score with colony + syzygy bonuses (single authority). */
int tidal_round_score(unsigned int alive,
                      unsigned int peak,
                      unsigned int round_num,
                      unsigned int overpop_bonus,
                      unsigned int colony_bonus,
                      unsigned int syzygy_bonus) {
    if (peak == 0u) return 0;
    unsigned int pct_x100 = (alive * 10000u) / peak; /* 0..10000 => 0.00..100.00% */
    int base = 0;
    if      (pct_x100 >= 10000u) base = 1000;
    else if (pct_x100 >= 9500u)  base = 700 + (int)((pct_x100 - 9500u) * 300u / 500u);
    else if (pct_x100 >= 8500u)  base = 350 + (int)((pct_x100 - 8500u) * 350u / 1000u);
    else if (pct_x100 >= 7500u)  base = 200 + (int)((pct_x100 - 7500u) * 150u / 1000u);
    else if (pct_x100 >= 6000u)  base = 100 + (int)((pct_x100 - 6000u) * 100u / 1500u);
    else if (pct_x100 >= 5000u)  base = 60  + (int)((pct_x100 - 5000u) * 40u / 1000u);
    else if (pct_x100 >= 4000u)  base = 30  + (int)((pct_x100 - 4000u) * 30u / 1000u);
    else if (pct_x100 >= 3000u)  base = 10  + (int)((pct_x100 - 3000u) * 20u / 1000u);
    else                         base = -((int)((3000u - pct_x100) * 250u / 10000u));
    int rmult_x100 = 100 + (int)((round_num > 0u ? (round_num - 1u) : 0u) * 25u);
    int scaled = (base * rmult_x100) / 100;
    return scaled - (int)(overpop_bonus * 8u) + (int)colony_bonus + (int)syzygy_bonus;
}

/* ── v4.50 Additive Kernel Exports (Gas Giant Jet Streams & Colony Hull Repair) ── */

/* Alternating East/West latitude jet-stream velocity x1000 (-1500..+1500)
 * from latitude in milliradians (-1571..+1571) and tide [0..1000].
 * Bands alternate every ~350 mrad (~20 deg) across Jovian/Neptunian/Chromatic worlds. */
int tidal_jet_stream_x1000(int lat_mrad, unsigned int tide_x1000) {
    int clamped = lat_mrad;
    if (clamped < -1571) clamped = -1571;
    if (clamped >  1571) clamped =  1571;
    int abs_lat = clamped < 0 ? -clamped : clamped;
    int band = abs_lat / 350; /* 0..4 */
    int sign = (band & 1) ? -1 : 1;
    /* Strongest in mid-latitudes (band 1..2), scaled by tidal shear away from 500 */
    int shear = (int)tide_x1000 - 500;
    if (shear < 0) shear = -shear;
    int base = (band == 0) ? 420 : (band == 1) ? 760 : (band == 2) ? 640 : 320;
    int speed = base + (shear * 800) / 500;
    if (speed > 1500) speed = 1500;
    return sign * speed;
}

/* Canonical colony hull repair credit cost (minimum 10 credits when damaged). */
unsigned int tidal_repair_cost(unsigned int missing_hp, unsigned int tier) {
    if (missing_hp == 0u) return 0u;
    unsigned int t = tier > 3u ? 3u : tier;
    unsigned int mult = 45u + t * 15u; /* 45%, 60%, 75%, 90% per HP point scaled /100 */
    unsigned int cost = (missing_hp * mult + 99u) / 100u;
    return cost < 10u ? 10u : cost;
}
