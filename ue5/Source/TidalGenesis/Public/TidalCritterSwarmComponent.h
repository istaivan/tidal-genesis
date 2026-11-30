#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "TidalCritterSwarmComponent.generated.h"

/** Infrastructure piece codes mirrored from the web VOXEL enum. */
UENUM(BlueprintType)
enum class ETidalInfraType : uint8
{
	None    = 0,
	Channel = 2,
	Dam     = 3,
	Pump    = 4,
	Gate    = 5,
	Colony  = 6,
};

USTRUCT(BlueprintType)
struct FTidalInfraPiece
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) ETidalInfraType Type = ETidalInfraType::Channel;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Lon = 0.f;   // radians
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Lat = 0.f;   // radians
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Tier = 0;
};

USTRUCT(BlueprintType)
struct FTidalContinent
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Lon = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Lat = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Radius = 0.3f;   // lon/lat rad
};

/**
 * Structure-of-arrays critter swarm on a sphere — the UE mirror of
 * critterSystem.js. Critters live in lon/lat space; tide temperature is
 * the sun-dot; infrastructure pieces alter flee vectors and death chance
 * through the SAME kernel constants the web build reads (dual-path).
 * Far-from-camera critters tick at reduced rates (SoA-friendly LOD).
 */
UCLASS(ClassGroup=(Tidal), meta=(BlueprintSpawnableComponent))
class TIDALGENESIS_API UTidalCritterSwarmComponent : public UActorComponent
{
	GENERATED_BODY()
public:
	UTidalCritterSwarmComponent();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	int32 MaxCritters = 128;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float PlanetRadius = 1800.f;   // UE units

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float SafeMin = 0.32f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float SafeMax = 0.68f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	FVector SunDirection = FVector(1.f, 0.2f, 0.f);

	/** Player-built infrastructure — the survival levers. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	TArray<FTidalInfraPiece> Infrastructure;

	/** Continent obstacle footprints (kernel-counted per world). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	TArray<FTidalContinent> Continents;

	UFUNCTION(BlueprintCallable, Category="Swarm") void ResetSwarm(int32 Count);
	UFUNCTION(BlueprintCallable, Category="Swarm") void TickSwarm(float DeltaTime, FVector CameraLocation, float TideLevel);
	UFUNCTION(BlueprintCallable, Category="Swarm") int32 GetAliveCount() const { return AliveCount; }
	UFUNCTION(BlueprintCallable, Category="Swarm") int32 GetLostCount() const { return LostCount; }
	UFUNCTION(BlueprintCallable, Category="Swarm") FVector GetCritterWorldPos(int32 Index) const;
	UFUNCTION(BlueprintCallable, Category="Swarm") float SurvivalPct() const;

protected:
	virtual void BeginPlay() override;

	float TempAt(float Lon, float Lat) const;
	bool HasPassageNear(float Lon, float Lat) const;
	float DamShelterMul(float Lon, float Lat) const;

	// SoA buffers
	TArray<float> LonArr;
	TArray<float> LatArr;
	TArray<float> Morale;
	TArray<float> WanderDir;
	TArray<uint8> Alive;
	int32 AliveCount = 0;
	int32 LostCount = 0;
	int32 StartCount = 0;
	int32 TickPhase = 0;
};
