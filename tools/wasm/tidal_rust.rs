// tools/wasm/tidal_rust.rs — Rust WASM kernel for Tidal Genesis v4.00
// Real jobs: Deterministic Mulberry32 seed stepping, Van Allen belt radiation curve,
// Genesis Evolution trait bonus compositor, and continent rim-deflection gradient.

#![no_std]

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

#[no_mangle]
pub extern "C" fn rust_seed_step(state: u32) -> u32 {
    let s = state.wrapping_add(0x6D2B_79F5);
    let mut t = (s ^ (s >> 15)).wrapping_mul(1 | s);
    t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
    t ^ (t >> 14)
}

#[no_mangle]
pub extern "C" fn rust_van_allen_rad_x1000(abs_lat_mrad: u32, storm_boost_x100: u32) -> u32 {
    // Threshold = PI * 0.28 = 879.6 mrad => 880 mrad; pole = 1571 mrad
    const THRESH: u32 = 880;
    const POLE: u32 = 1571;
    if abs_lat_mrad <= THRESH {
        return 0;
    }
    let span = POLE - THRESH;
    let clamped = if abs_lat_mrad > POLE { POLE } else { abs_lat_mrad };
    let depth_x1000 = ((clamped - THRESH) * 1000) / span;
    // Approximate depth^1.5 cleanly via integer sqrt(depth^3)
    let d3: u64 = (depth_x1000 as u64) * (depth_x1000 as u64) * (depth_x1000 as u64);
    // isqrt(d3) / sqrt(1000) => isqrt(d3 / 1000)
    let target = d3 / 1000;
    let mut x = if target > 0 { target } else { 0 };
    if x > 0 {
        let mut y = (x + 1) >> 1;
        while y < x {
            x = y;
            y = (x + target / x) >> 1;
        }
    }
    let boost = if storm_boost_x100 < 100 { 100 } else { storm_boost_x100 };
    let boosted = (x as u32).saturating_mul(boost) / 100;
    if boosted > 1000 { 1000 } else { boosted }
}

#[no_mangle]
pub extern "C" fn rust_evolution_shield_x100(trait_mask: u32, is_gas: u32, is_radiation: u32) -> u32 {
    // Bit 0: Thermal Fins (-22% burn/freeze death)
    // Bit 1: Baro-Carapace (-25% pressure death on gas giants)
    // Bit 2: Radiotrophic Sheath (-35% Van Allen radiation death)
    // Bit 5: Symbiotic Shell (-15% all hazards)
    let mut mul: u32 = 100;
    if is_radiation != 0 {
        if (trait_mask & (1 << 2)) != 0 { mul = (mul * 65) / 100; }
    } else if is_gas != 0 {
        if (trait_mask & (1 << 1)) != 0 { mul = (mul * 75) / 100; }
    } else {
        if (trait_mask & (1 << 0)) != 0 { mul = (mul * 78) / 100; }
    }
    if (trait_mask & (1 << 5)) != 0 {
        mul = (mul * 85) / 100;
    }
    if mul < 30 { 30 } else { mul }
}

#[no_mangle]
pub extern "C" fn rust_continent_slow_x1000(dist_mrad: u32, radius_mrad: u32, has_passage: u32) -> u32 {
    if radius_mrad == 0 || dist_mrad >= radius_mrad {
        return 1000;
    }
    if has_passage != 0 {
        return 920; // carved corridor yields obstacle!
    }
    let depth_x1000 = 1000 - (dist_mrad * 1000) / radius_mrad;
    // slowMul = 450 + 550 * (1 - depth) * 0.5
    450 + ((550 * (1000 - depth_x1000)) / 2000)
}

// v4.50: Per-world biological hazard modifier x100 (50..160)
// world_idx: 0=cryo, 1=shard, 2=archipelago, 3=lava_shelf, 4=dustlands, 5=jovian, 6=neptunian, 7=chromatic
// is_burn: 1=heat/high-press, 0=freeze/low-press; near_refuge: 1=in world refuge (pool/blowhole/vortex/rift)
#[no_mangle]
pub extern "C" fn rust_world_hazard_mul_x100(world_idx: u32, is_burn: u32, near_refuge: u32) -> u32 {
    let mut mul: u32 = 100;
    if world_idx == 3 {
        // Lava Shelf Igniforms: thermophilic heat tolerance (-30%), cryogenic freeze vulnerability (+45%)
        mul = if is_burn != 0 { 70 } else { 145 };
    } else if world_idx == 4 {
        // Dustlands Burrowers: blowhole/channel shelter (-35%), bare-rock exposure (+30%)
        mul = if near_refuge != 0 { 65 } else { 130 };
    } else if world_idx == 2 {
        // Archipelago Tideweavers: rim tide-pool shelter (-25%)
        if near_refuge != 0 { mul = 75; }
    } else if world_idx == 6 {
        // Neptunian Veil Vortexans: warm vortex eye shelter (-35%)
        if near_refuge != 0 { mul = 65; }
    } else if world_idx == 0 {
        // Cryo Ocean Glaciels: sub-glacial thermal rift current shelter (-18%)
        if near_refuge != 0 { mul = 82; }
    }
    mul
}
