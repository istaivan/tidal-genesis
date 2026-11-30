#pragma once
#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "TidalDataRows.generated.h"

USTRUCT(BlueprintType)
struct FTidalWorldRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName WorldId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Category;           // ice / rocky / gas
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText CritterName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float DeathRateMult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float FleeSpeedMult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 ContinentCount = 0;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName ContinentStyle;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) uint8 bGasGiant : 1;
};

USTRUCT(BlueprintType)
struct FTidalMoonRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 MoonIndex = 0;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float OrbitRadius = 5.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float OrbitSpeed = 0.7f;   // rad/s
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Mass = 0.4f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Size = 0.4f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FColor Color = FColor::White;
};

USTRUCT(BlueprintType)
struct FTidalToolStrengthRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Strength = 1;        // 1..5
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float FlowRate = 0.02f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Instability = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 BacklashX100 = 0;    // kernel parity
};

USTRUCT(BlueprintType)
struct FTidalAchievementRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName AchievementId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Title;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Description;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Threshold = 0;
};
