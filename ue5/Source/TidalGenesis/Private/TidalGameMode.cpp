#include "TidalGameMode.h"
#include "TidalGameState.h"
#include "TidalPlayerController.h"
#include "TidalPlayerPawn.h"
ATidalGameMode::ATidalGameMode()
{
	GameStateClass = ATidalGameState::StaticClass();
	PlayerControllerClass = ATidalPlayerController::StaticClass();
	DefaultPawnClass = ATidalPlayerPawn::StaticClass();
}
