#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "TidalRaidSubsystem.generated.h"

/** Kernel surface — every rule the web build reads from tidal-kernel.js. */
UCLASS()
class TIDALGENESIS_API UTidalRaidSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 MasteryStars(int32 AvgSurvivalPct, int32 Rounds, int32 CreditsEarned) const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 DamShelterX100() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 ContinentSpeedX100() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 PassageRadiusX1000() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 ContinentRepulseX100() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 WorldCount() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 MoonCount() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 StrengthLevels() const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 BacklashX100(int32 Strength) const;
	UFUNCTION(BlueprintCallable, Category="Tidal") int32 ContinentCountForWorld(int32 WorldIndex) const;
};
