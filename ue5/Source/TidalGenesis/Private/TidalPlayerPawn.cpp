#include "TidalPlayerPawn.h"
#include "TidalCritterSwarmComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Components/InputComponent.h"

ATidalPlayerPawn::ATidalPlayerPawn()
{
	PrimaryActorTick.bCanEverTick = true;
	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;
	SpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("SpringArm"));
	SpringArm->SetupAttachment(RootComponent);
	SpringArm->TargetArmLength = 4200.f;
	SpringArm->bDoCollisionTest = false;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(SpringArm);
	Swarm = CreateDefaultSubobject<UTidalCritterSwarmComponent>(TEXT("Swarm"));
}

void ATidalPlayerPawn::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	// Orbit the spring arm around the planet centre (root at origin)
	FRotator R = SpringArm->GetRelativeRotation();
	R.Yaw += OrbitInput.X * OrbitSpeed * DeltaTime;
	R.Pitch = FMath::Clamp(R.Pitch + OrbitInput.Y * OrbitSpeed * DeltaTime, -80.f, 80.f);
	SpringArm->SetRelativeRotation(R);
	if (Swarm && Camera)
	{
		Swarm->TickSwarm(DeltaTime, Camera->GetComponentLocation(), TideLevel);
	}
}

void ATidalPlayerPawn::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	PlayerInputComponent->BindAxis("OrbitYaw", this, &ATidalPlayerPawn::OrbitYaw);
	PlayerInputComponent->BindAxis("OrbitPitch", this, &ATidalPlayerPawn::OrbitPitch);
}

void ATidalPlayerPawn::OrbitYaw(float V) { OrbitInput.X = V; }
void ATidalPlayerPawn::OrbitPitch(float V) { OrbitInput.Y = V; }
