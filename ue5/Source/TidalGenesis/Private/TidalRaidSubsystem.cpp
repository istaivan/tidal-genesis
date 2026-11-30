#include "TidalRaidSubsystem.h"
#include "TidalKernel.h"
int32 UTidalRaidSubsystem::MasteryStars(int32 AvgSurvivalPct, int32 Rounds, int32 CreditsEarned) const {
	return (int32)tidal_mastery_stars((unsigned)FMath::Max(0,AvgSurvivalPct),
		(unsigned)FMath::Max(0,Rounds),(unsigned)FMath::Max(0,CreditsEarned)); }
int32 UTidalRaidSubsystem::DamShelterX100() const { return (int32)tidal_dam_shelter_x100(); }
int32 UTidalRaidSubsystem::ContinentSpeedX100() const { return (int32)tidal_continent_speed_x100(); }
int32 UTidalRaidSubsystem::PassageRadiusX1000() const { return (int32)tidal_passage_radius_x1000(); }
int32 UTidalRaidSubsystem::ContinentRepulseX100() const { return (int32)tidal_continent_repulse_x100(); }
int32 UTidalRaidSubsystem::WorldCount() const { return (int32)tidal_world_count(); }
int32 UTidalRaidSubsystem::MoonCount() const { return (int32)tidal_moon_count(); }
int32 UTidalRaidSubsystem::StrengthLevels() const { return (int32)tidal_strength_levels(); }
int32 UTidalRaidSubsystem::BacklashX100(int32 Strength) const {
	return (int32)tidal_backlash_x100((unsigned)FMath::Max(0,Strength)); }
int32 UTidalRaidSubsystem::ContinentCountForWorld(int32 WorldIndex) const {
	return (int32)tidal_continent_count((unsigned)FMath::Max(0,WorldIndex)); }
