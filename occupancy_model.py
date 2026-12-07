"""Synthetic training data and occupancy predictions for dorm facilities."""

from datetime import date, datetime, timedelta
from functools import lru_cache

import numpy as np
from sklearn.ensemble import RandomForestRegressor

OPENING_HOURS = {
    "Yemekhane": ((7, 12.5), (16, 22)),
    "Kantin": ((0, 1), (7, 24)),
    "Çamaşırhane": ((8, 22),),
}
FACILITY_CODES = {name: code for code, name in enumerate(OPENING_HOURS)}


def base_occupancy(facility: str, hour: float, weekend: bool, exams: bool, popular: bool) -> float:
    if facility == "Yemekhane":
        if hour < 12.5:
            if weekend:
                occupancy = 10 if hour < 11 else 50 if hour < 12 else 95
            else:
                occupancy = 45 if hour < 10 else 65
        elif popular:
            occupancy = 85 if hour < 19 else 40
        else:
            occupancy = 20 if hour < 20 else 95

        return occupancy * 0.8 + 15 if exams else occupancy

    if facility == "Kantin":
        if 12.5 <= hour <= 14 or 19 <= hour <= 20.5:
            return 75
        if hour >= 21 or hour < 1:
            return 90 if exams else 50
        return 30

    if exams:
        return 15
    if weekend:
        return 85 if 10 <= hour <= 20 else 30
    return 80 if hour >= 17 else 25


def features(facility: str, hour: float, weekend: bool, exams: bool, popular: bool) -> list:
    return [FACILITY_CODES[facility], hour, weekend, exams, popular and facility == "Yemekhane"]


def synthetic_data(start: date, end: date, seed: int) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    rows, targets = [], []
    day = start
    while day <= end:
        weekend = day.weekday() >= 5
        exams = day.month in {11, 1, 4} and 10 <= day.day <= 20
        popular = rng.random() < 0.3
        for facility, periods in OPENING_HOURS.items():
            for opening, closing in periods:
                for hour in np.arange(opening, closing, 0.5):
                    rows.append(features(facility, hour, weekend, exams, popular))
                    occupancy = base_occupancy(facility, hour, weekend, exams, popular)
                    targets.append(np.clip(occupancy + rng.integers(-10, 11), 0, 100))
        day += timedelta(days=1)

    return np.asarray(rows), np.asarray(targets)


@lru_cache(maxsize=1)
def trained_model() -> RandomForestRegressor:
    rows, targets = synthetic_data(date(2025, 9, 1), date(2026, 4, 30), seed=42)
    return RandomForestRegressor(n_estimators=100, random_state=42).fit(rows, targets)


def predict(facility: str, slots: list[tuple[float, bool]], exams: bool, popular: bool) -> list[dict]:
    results = [{"is_closed": True, "tahmini_yogunluk": 0} for _ in slots]
    open_positions = [
        index for index, (hour, _) in enumerate(slots)
        if any(start <= hour < end for start, end in OPENING_HOURS[facility])
    ]
    if open_positions:
        rows = [
            features(facility, slots[index][0], slots[index][1], exams, popular)
            for index in open_positions
        ]
        for index, density in zip(open_positions, trained_model().predict(rows)):
            results[index] = {"is_closed": False, "tahmini_yogunluk": round(float(density))}
    return results


def hour_at(instant: datetime) -> float:
    return instant.hour + instant.minute / 60


if __name__ == "__main__":
    from sklearn.metrics import mean_absolute_error

    validation_rows, validation_targets = synthetic_data(
        date(2026, 5, 1), date(2026, 5, 31), seed=43
    )
    error = mean_absolute_error(validation_targets, trained_model().predict(validation_rows))
    print(f"May 2026 synthetic holdout ({len(validation_rows)} rows): MAE {error:.2f} percentage points")
