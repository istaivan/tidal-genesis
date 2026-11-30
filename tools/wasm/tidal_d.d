// tools/wasm/tidal_d.d — D (-betterC) WASM kernel for Tidal Genesis v4.00
// Real jobs: Keplerian orbital distance & inverse-square tidal pull,
// bathymetric thermal-vent bloom productivity, and colony credit yield rate.

module tidal_d;

extern (C):

// Keplerian ellipse radius x1000: r = a * (1 - e * cos(E))
uint d_kepler_radius_x1000(uint a_x1000, uint e_x1000, int cosE_x1000) {
    int c = cosE_x1000;
    if (c < -1000) c = -1000;
    if (c >  1000) c =  1000;
    int factor = 1000 - (cast(int)e_x1000 * c) / 1000;
    if (factor < 200) factor = 200;
    return cast(uint)((cast(long)a_x1000 * cast(long)factor) / 1000L);
}

// Inverse-square moon tidal weight x1000: (mass_x1000 * 85000) / (dist_x1000^2 / 1000)
uint d_moon_tidal_pull_x1000(uint mass_x1000, uint dist_x1000) {
    if (dist_x1000 < 5000u) dist_x1000 = 5000u;
    ulong num = cast(ulong)mass_x1000 * 85_000_000UL;
    ulong den = cast(ulong)dist_x1000 * cast(ulong)dist_x1000;
    if (den == 0UL) return 0u;
    ulong res = num / den;
    return res > 10000u ? 10000u : cast(uint)res;
}

// Colony credit yield per second x100: base 200 + tier * 65 + bathymetry_vent_bonus
uint d_colony_yield_x100(uint tier, uint vent_x1000, uint world_mult_x100) {
    uint t = tier > 3u ? 3u : tier;
    uint base = 200u + t * 65u;
    uint ventBonus = (vent_x1000 > 600u) ? ((vent_x1000 - 600u) / 10u) : 0u;
    uint wm = world_mult_x100 < 80u ? 80u : world_mult_x100;
    return ((base + ventBonus) * wm) / 100u;
}

// Bathymetric flow current boost x1000 from .geo scalar value
uint d_bathymetry_boost_x1000(uint geo_x1000) {
    uint g = geo_x1000 > 1000u ? 1000u : geo_x1000;
    return 850u + (g * 350u) / 1000u;
}

// v4.50: Chromatic Giant magnetic resonance coherence x1000 [250..1000]
// Drops sharply when tidal velocity spikes, syzygy surges, or solar flares hit!
uint d_mag_coherence_x1000(uint vel_abs_x1000, uint syzygy_amp_x100, uint flare_x100) {
    uint v = vel_abs_x1000 > 500u ? 500u : vel_abs_x1000;
    uint s = syzygy_amp_x100 > 100u ? (syzygy_amp_x100 - 100u) : 0u;
    uint f = flare_x100 > 100u ? 100u : flare_x100;
    uint drop = v + s * 3u + f * 3u;
    if (drop >= 750u) return 250u;
    return 1000u - drop;
}
