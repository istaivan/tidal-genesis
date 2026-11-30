#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "TidalPlatformSubsystem.generated.h"
UENUM(BlueprintType)
enum class ETidalBackend : uint8 { None, Steam, GooglePlay };
UCLASS()
class TIDALGENESIS_API UTidalPlatformSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite) ETidalBackend Backend = ETidalBackend::None;
	UFUNCTION(BlueprintCallable, Category="Tidal|Platform") void SetBackend(ETidalBackend InBackend) { Backend = InBackend; }
	UFUNCTION(BlueprintCallable, Category="Tidal|Platform") bool UnlockAchievement(FName AchievementId);
	UFUNCTION(BlueprintCallable, Category="Tidal|Platform") void SaveRun(int32 TotalScore, int32 Rounds, int32 AvgSurvivalPct, int32 Stars);
};
