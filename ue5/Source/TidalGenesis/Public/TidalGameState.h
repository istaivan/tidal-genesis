#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "TidalGameState.generated.h"
UCLASS()
class TIDALGENESIS_API ATidalGameState : public AGameStateBase
{
	GENERATED_BODY()
public:
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 TotalScore = 0;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 Round = 1;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 Credits = 0;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 CreditsEarned = 0;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 WorldIndex = 0;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 AvgSurvivalPct = 100;
	UPROPERTY(BlueprintReadOnly, Category="Tidal") int32 MasteryStars = 1;
};
