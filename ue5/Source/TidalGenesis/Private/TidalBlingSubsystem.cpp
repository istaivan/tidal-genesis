#include "TidalBlingSubsystem.h"
TArray<FName> UTidalBlingSubsystem::GetCueCatalog() const
{
	return {
		FName("GameplayCue.Tidal.Tide.SurgeBand"),
		FName("GameplayCue.Tidal.Backlash.Crack"),
		FName("GameplayCue.Tidal.Critter.Burn"),
		FName("GameplayCue.Tidal.Critter.Freeze"),
		FName("GameplayCue.Tidal.Critter.Irradiated"),
		FName("GameplayCue.Tidal.Colony.TierUp"),
		FName("GameplayCue.Tidal.Mastery.Stars"),
		FName("Niagara.Tidal.MoonWake"),
		FName("Niagara.Tidal.ChannelFlow"),
		FName("Niagara.Tidal.PumpBounce"),
		FName("Niagara.Tidal.GateKick"),
		FName("Niagara.Tidal.DamSpray"),
		FName("Niagara.Tidal.VanAllenAurora"),
		FName("Niagara.Tidal.ContinentDust"),
	};
}
void UTidalBlingSubsystem::PlayCue(FName CueName, FVector Location)
{
	UE_LOG(LogTemp, Verbose, TEXT("TidalBling %s @ %s"), *CueName.ToString(), *Location.ToCompactString());
}
