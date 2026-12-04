# WattClimb

Effort-based and attribute-filtered cycling climb discovery that matches local climbs to a rider's physiological profile and structured workout targets.

## Language

**Rider Profile**:
A cyclist's physiological and equipment baseline (rider weight, rider height, bike and gear weight, FTP, preferred road surface, minimum comfortable cadence, unit preference, climbing posture, and Gearing Setup) required to unlock effort-based climb recommendations.
_Avoid_: Account, user profile, athlete settings

**Gearing Setup**:
A bike's drivetrain and tire configuration (lowest available chainring-to-cassette gear ratio and wheel circumference) used to determine whether a rider can hold their minimum comfortable cadence on steep gradients.
_Avoid_: Bike specs, drivetrain preset, transmission

**Climb**:
A continuous, predominantly uphill road section (brief flat stretches and minor dips small relative to the climb permitted) characterized by its route geometry, elevation profile, and surface type.
_Avoid_: Hill, route, track

**Target Effort**:
A single structured workout prescription defined by target power (watts) and target duration (minutes).
_Avoid_: Workout plan, ride goal

**Effort Window**:
The contiguous section of a Climb (either the full Climb or a partial section starting from the base or partway up) used to complete a Target Effort while staying above the rider's minimum comfortable cadence and permitting only minor Climb-internal dips.
_Avoid_: Sub-segment, slice, partial climb

**Match Score**:
A 0–100 workout-fit score indicating how cleanly a rider can execute a Target Effort on a Climb's Effort Window given their Rider Profile (power, weight, Gearing Setup, minimum cadence), gradient steadiness, and surface data confidence.
_Avoid_: Difficulty score, rating, rank
