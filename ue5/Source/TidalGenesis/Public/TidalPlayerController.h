#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "TidalPlayerController.generated.h"
UCLASS()
class TIDALGENESIS_API ATidalPlayerController : public APlayerController
{
	GENERATED_BODY()
public:
	ATidalPlayerController();
	virtual void SetupInputComponent() override;
};
