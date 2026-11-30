#include "TidalPlatformSubsystem.h"
bool UTidalPlatformSubsystem::UnlockAchievement(FName AchievementId)
{
	// Steam/Play stub — wire OnlineSubsystem at ship
	UE_LOG(LogTemp, Log, TEXT("Tidal ach unlock: %s backend=%d"), *AchievementId.ToString(), (int32)Backend);
	return true;
}
void UTidalPlatformSubsystem::SaveRun(int32 TotalScore, int32 Rounds, int32 AvgSurvivalPct, int32 Stars)
{
	UE_LOG(LogTemp, Log, TEXT("Tidal save score=%d rounds=%d avg=%d%% stars=%d"),
		TotalScore, Rounds, AvgSurvivalPct, Stars);
}
