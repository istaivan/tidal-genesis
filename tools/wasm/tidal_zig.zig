// tools/wasm/tidal_zig.zig — Zig WASM kernel for Tidal Genesis v4.00
// Real jobs: Flow-network hydraulic pull/swim scaling, colony environmental hardness,
// Legendre P2 prolate tidal bulge math, and morale cascade severity.

export fn zig_network_pull_x1000(tier: u32, placements: u32, morale_x1000: u32) u32 {
    const tier_mul: u32 = switch (if (tier > 2) 2 else tier) {
        0 => 1000,
        1 => 1500,
        else => 2200,
    };
    const aff_bonus: u32 = if (placements * 40 > 600) 600 else placements * 40;
    const affinity: u32 = 1000 + aff_bonus;
    const clamped_m: u32 = if (morale_x1000 > 1000) 1000 else morale_x1000;
    const suscept: u32 = 1000 + ((1000 - clamped_m) * 1500) / 1000;
    // Product scaled back to x1000
    const step1: u64 = (@as(u64, tier_mul) * @as(u64, affinity)) / 1000;
    return @intCast((step1 * @as(u64, suscept)) / 1000);
}

export fn zig_colony_hardness_div_x100(tier: u32) u32 {
    return switch (if (tier > 3) 3 else tier) {
        0 => 100,
        1 => 150,
        2 => 250,
        else => 420,
    };
}

export fn zig_legendre_p2_x1000(cos_theta_x1000: i32) i32 {
    const c: i32 = if (cos_theta_x1000 < -1000) -1000 else if (cos_theta_x1000 > 1000) 1000 else cos_theta_x1000;
    const c2: i32 = @divTrunc(c * c, 1000);
    return @divTrunc(3 * c2 - 1000, 2);
}

export fn zig_morale_lethality_x100(morale_x1000: u32, is_frozen: u32) u32 {
    const m: u32 = if (morale_x1000 > 1000) 1000 else morale_x1000;
    const base_mul: u32 = 100 + ((1000 - m) * 300) / 1000;
    return if (is_frozen != 0) (base_mul * 150) / 100 else base_mul;
}

// v4.50: Live channel fluid flux pressure x1000 [150..1450]
export fn zig_fluid_flux_x1000(tide_x1000: u32, bathy_x1000: u32, res_x1000: u32, net_tier: u32) u32 {
    const td: u32 = if (tide_x1000 > 1000) 1000 else tide_x1000;
    const bt: u32 = if (bathy_x1000 > 1000) 1000 else bathy_x1000;
    const rs: u32 = if (res_x1000 > 2500) 2500 else if (res_x1000 < 500) 500 else res_x1000;
    const tier_boost: u32 = switch (if (net_tier > 2) 2 else net_tier) {
        0 => 100,
        1 => 122,
        else => 145,
    };
    const base: u32 = (td * 650) / 1000 + (bt * rs) / 2800;
    const scaled: u32 = (base * tier_boost) / 100;
    if (scaled < 150) return 150;
    if (scaled > 1450) return 1450;
    return scaled;
}
