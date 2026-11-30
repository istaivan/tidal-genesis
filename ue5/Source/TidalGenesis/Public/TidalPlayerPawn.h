#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "TidalPlayerPawn.generated.h"
class UCameraComponent;
class USpringArmComponent;
class UTidalCritterSwarmComponent;

/** Orbit-camera pawn — the web build's orbit controls translated to a
 *  spring-arm rig around the planet, carrying the critter swarm. */
UCLASS()
class TIDALGENESIS_API ATidalPlayerPawn : public APawn
{
	GENERATED_BODY()
public:
	ATidalPlayerPawn();
	virtual void Tick(float DeltaTime) override;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USpringArmComponent> SpringArm;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UCameraComponent> Camera;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UTidalCritterSwarmComponent> Swarm;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Tidal") float OrbitSpeed = 60.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Tidal") float TideLevel = 0.5f;
protected:
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	void OrbitYaw(float V);
	void OrbitPitch(float V);
	FVector2D OrbitInput;
};
