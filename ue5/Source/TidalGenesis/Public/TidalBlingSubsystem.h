#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "TidalBlingSubsystem.generated.h"
UCLASS()
class TIDALGENESIS_API UTidalBlingSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	/** Niagara / GameplayCue name catalog — tides, wells, backlash, mastery */
	UFUNCTION(BlueprintCallable, Category="Tidal|Bling") TArray<FName> GetCueCatalog() const;
	UFUNCTION(BlueprintCallable, Category="Tidal|Bling") void PlayCue(FName CueName, FVector Location);
};
