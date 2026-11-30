#include "TidalCritterSwarmComponent.h"
#include "TidalKernel.h"

UTidalCritterSwarmComponent::UTidalCritterSwarmComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
}

void UTidalCritterSwarmComponent::BeginPlay()
{
	Super::BeginPlay();
	ResetSwarm(MaxCritters / 2);
}

void UTidalCritterSwarmComponent::ResetSwarm(int32 Count)
{
	const int32 N = FMath::Clamp(Count, 0, MaxCritters);
	LonArr.SetNum(MaxCritters);
	LatArr.SetNum(MaxCritters);
	Morale.SetNum(MaxCritters);
	WanderDir.SetNum(MaxCritters);
	Alive.SetNum(MaxCritters);
	for (int32 i = 0; i < MaxCritters; ++i)
	{
		Alive[i] = (i < N) ? 1 : 0;
		LonArr[i] = (float)i / FMath::Max(1, N) * 2.f * PI;
		LatArr[i] = FMath::FRandRange(-0.3f, 0.3f);
		Morale[i] = 1.f;
		WanderDir[i] = (i & 1) ? 1.f : -1.f;
	}
	AliveCount = N;
	LostCount = 0;
	StartCount = N;
}

float UTidalCritterSwarmComponent::TempAt(float Lon, float Lat) const
{
	const FVector P(FMath::Cos(Lat) * FMath::Cos(Lon), FMath::Sin(Lat),
		FMath::Cos(Lat) * FMath::Sin(Lon));
	const float Dot = FVector::DotProduct(P, SunDirection.GetSafeNormal());
	return Dot * 0.5f + 0.5f;
}

bool UTidalCritterSwarmComponent::HasPassageNear(float Lon, float Lat) const
{
	const float PR = (float)tidal_passage_radius_x1000() / 1000.f;
	const float PR2 = PR * PR;
	for (const FTidalInfraPiece& Inf : Infrastructure)
	{
		if (Inf.Type != ETidalInfraType::Channel && Inf.Type != ETidalInfraType::Gate) continue;
		float DLon = Inf.Lon - Lon;
		if (DLon >  PI) DLon -= 2.f * PI;
		if (DLon < -PI) DLon += 2.f * PI;
		const float DLat = Inf.Lat - Lat;
		if (DLon * DLon + DLat * DLat < PR2) return true;
	}
	return false;
}

float UTidalCritterSwarmComponent::DamShelterMul(float Lon, float Lat) const
{
	const float BaseMul = (float)tidal_dam_shelter_x100() / 100.f;
	const float ShelterR2 = 0.010f;
	float Best = 1.f;
	for (const FTidalInfraPiece& Inf : Infrastructure)
	{
		if (Inf.Type != ETidalInfraType::Dam) continue;
		float DLon = Inf.Lon - Lon;
		if (DLon >  PI) DLon -= 2.f * PI;
		if (DLon < -PI) DLon += 2.f * PI;
		const float DLat = Inf.Lat - Lat;
		const float D2 = DLon * DLon + DLat * DLat;
		if (D2 < ShelterR2)
		{
			const float Proximity = 1.f - (D2 / ShelterR2);
			const float EffMul = BaseMul + (1.f - BaseMul) * (1.f - Proximity);
			if (EffMul < Best) Best = EffMul;
		}
	}
	return Best;
}

void UTidalCritterSwarmComponent::TickSwarm(float DeltaTime, FVector CameraLocation, float TideLevel)
{
	const float SlowMul = (float)tidal_continent_speed_x100() / 100.f;
	const float Repulse = (float)tidal_continent_repulse_x100() / 100.f;
	const float SafeMinNow = SafeMin - (TideLevel - 0.5f) * 0.22f;
	const float SafeMaxNow = SafeMax + (TideLevel - 0.5f) * 0.18f;
	const float FleeSpeed = 0.65f;
	++TickPhase;

	for (int32 i = 0; i < MaxCritters; ++i)
	{
		if (!Alive[i]) continue;

		// SoA LOD: far critters (relative to camera) tick every other frame
		const FVector WP = GetCritterWorldPos(i);
		const float D2 = FVector::DistSquared(WP, CameraLocation);
		const float FarD2 = PlanetRadius * PlanetRadius * 9.f;
		if (D2 > FarD2 && ((i + TickPhase) & 1)) continue;

		const float Temp = TempAt(LonArr[i], LatArr[i]);
		float DLon = 0.f, DLat = 0.f;

		if (Temp > SafeMaxNow + 0.08f)
		{
			DLon -= FleeSpeed * DeltaTime * (1.f + (Temp - SafeMaxNow) * 4.f);
		}
		else if (Temp < SafeMinNow - 0.08f)
		{
			DLon += FleeSpeed * DeltaTime * (1.f + (SafeMinNow - Temp) * 4.f);
		}
		else
		{
			DLon += WanderDir[i] * 0.22f * DeltaTime;
			if (FMath::FRand() < 0.003f) WanderDir[i] *= -1.f;
		}

		// Continent obstacles — infrastructure carves passage (kernel rules)
		for (const FTidalContinent& C : Continents)
		{
			float CLon = LonArr[i] - C.Lon;
			if (CLon >  PI) CLon -= 2.f * PI;
			if (CLon < -PI) CLon += 2.f * PI;
			const float CLat = LatArr[i] - C.Lat;
			const float D = FMath::Sqrt(CLon * CLon + CLat * CLat);
			if (D >= C.Radius) continue;
			if (HasPassageNear(LonArr[i], LatArr[i]))
			{
				DLon *= 0.9f; DLat *= 0.9f;
			}
			else
			{
				const float Depth = 1.f - D / C.Radius;
				const float Norm = (D > 1e-5f) ? 1.f / D : 0.f;
				const float Mul = SlowMul + (1.f - SlowMul) * (1.f - Depth) * 0.5f;
				DLon = DLon * Mul + CLon * Norm * Repulse * (1.f - Depth * 0.6f) * DeltaTime;
				DLat = DLat * Mul + CLat * Norm * Repulse * (1.f - Depth * 0.6f) * DeltaTime;
			}
			break;
		}

		LonArr[i] = FMath::Fmod(LonArr[i] + DLon + 2.f * PI, 2.f * PI);
		LatArr[i] = FMath::Clamp(LatArr[i] + DLat, -PI * 0.45f, PI * 0.45f);

		// Burn/freeze death, dam-sheltered (kernel dual-path)
		if (Temp < SafeMinNow || Temp > SafeMaxNow)
		{
			const float Depth = (Temp > SafeMaxNow) ? (Temp - SafeMaxNow) / 0.25f
			                                        : (SafeMinNow - Temp) / 0.25f;
			Morale[i] = FMath::Max(0.f, Morale[i] - 0.18f * DeltaTime);
			const float MoraleMult = 1.f + (1.f - Morale[i]) * 3.f;
			const float DamMul = DamShelterMul(LonArr[i], LatArr[i]);
			const float DeathChance = Depth * Depth * 0.042f * DeltaTime * MoraleMult * DamMul;
			if (FMath::FRand() < DeathChance)
			{
				Alive[i] = 0;
				--AliveCount;
				++LostCount;
				continue;
			}
		}
		else
		{
			Morale[i] = FMath::Min(1.f, Morale[i] + 0.12f * DeltaTime);
		}
	}
}

FVector UTidalCritterSwarmComponent::GetCritterWorldPos(int32 Index) const
{
	if (!LonArr.IsValidIndex(Index)) return FVector::ZeroVector;
	const float Lon = LonArr[Index], Lat = LatArr[Index];
	return FVector(
		PlanetRadius * FMath::Cos(Lat) * FMath::Cos(Lon),
		PlanetRadius * FMath::Cos(Lat) * FMath::Sin(Lon),
		PlanetRadius * FMath::Sin(Lat));
}

float UTidalCritterSwarmComponent::SurvivalPct() const
{
	if (StartCount <= 0) return 100.f;
	return 100.f * (float)AliveCount / (float)StartCount;
}
