"""Quantized 25 m elevation profile statistics shared by builders and validators."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ProfileStats:
    """Derived Climb geometry/elevation statistics from a quantized 25 m profile."""

    length_m: int
    gain_m: float
    loss_m: float
    max_elev_m: float
    avg_grade: float
    steepest_100m_grade: float
    steepest_1km_grade: float


def _max_rolling_grade(
    elevs_m: list[float], window_segs: int, step_m: int
) -> float:
    n = len(elevs_m) - 1
    win = min(window_segs, n)
    return max(
        (elevs_m[i + win] - elevs_m[i]) / (win * step_m)
        for i in range(n - win + 1)
    )


def compute_profile_stats(
    step_m: int, start_elev_cm: int, deltas_cm: list[int]
) -> ProfileStats:
    """Compute length, gain/loss, max elevation, and rolling grades from deltas."""
    if step_m <= 0:
        raise ValueError(f"step_m must be positive: {step_m}")
    if not deltas_cm:
        raise ValueError("deltas_cm must be non-empty")

    elev_m = start_elev_cm / 100.0
    elevs_m: list[float] = [elev_m]
    gain_m = 0.0
    loss_m = 0.0

    for d_cm in deltas_cm:
        d_m = d_cm / 100.0
        if d_m > 0:
            gain_m += d_m
        elif d_m < 0:
            loss_m += -d_m
        elev_m += d_m
        elevs_m.append(elev_m)

    length_m = len(deltas_cm) * step_m
    avg_grade = (elevs_m[-1] - elevs_m[0]) / length_m

    return ProfileStats(
        length_m=length_m,
        gain_m=gain_m,
        loss_m=loss_m,
        max_elev_m=max(elevs_m),
        avg_grade=avg_grade,
        steepest_100m_grade=_max_rolling_grade(elevs_m, 4, step_m),
        steepest_1km_grade=_max_rolling_grade(elevs_m, 40, step_m),
    )
