#pragma once
extern "C" {
/* v2.60 ABI (preserved verbatim) */
unsigned int tidal_mastery_stars(unsigned int avg_survival_pct, unsigned int rounds, unsigned int credits_earned);
unsigned int tidal_dam_shelter_x100(void);
unsigned int tidal_continent_speed_x100(void);
unsigned int tidal_passage_radius_x1000(void);
unsigned int tidal_continent_repulse_x100(void);
unsigned int tidal_world_count(void);
unsigned int tidal_moon_count(void);
unsigned int tidal_strength_levels(void);
unsigned int tidal_backlash_x100(unsigned int strength);
unsigned int tidal_continent_count(unsigned int world_index);

/* v4.00 Additive Kernel Exports (Solar, Safe-Band, Syzygy, Genesis Scoring) */
unsigned int tidal_solar_temp_x1000(int dot_x1000, unsigned int burn_intensity_x100, unsigned int surge_x100);
unsigned int tidal_safe_min_x1000(unsigned int base_min_x1000, unsigned int tide_x1000, int diff_shrink_x1000);
unsigned int tidal_safe_max_x1000(unsigned int base_max_x1000, unsigned int tide_x1000, int diff_shrink_x1000);
unsigned int tidal_syzygy_amp_x100(unsigned int aligned_moons, unsigned int total_moons);
int tidal_round_score(unsigned int alive, unsigned int peak, unsigned int round_num,
                      unsigned int overpop_bonus, unsigned int colony_bonus, unsigned int syzygy_bonus);

/* v4.50 Additive Kernel Exports (Gas Giant Jet Streams & Colony Hull Repair) */
int tidal_jet_stream_x1000(int lat_mrad, unsigned int tide_x1000);
unsigned int tidal_repair_cost(unsigned int missing_hp, unsigned int tier);
}
