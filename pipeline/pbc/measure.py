"""The measure: peak, fall from the peak, and the two map classes.

A count series runs from a county's first year to the last year. A value of
None means "fewer than 3" (published from FIRST_SUPPRESSED on). The same rules
are ported to site/js/measure.js and both pass shared/measure-cases.json.
"""

from __future__ import annotations

from . import config

# What a "fewer than 3" count is taken to be when a fall is computed.
NULL_FLOOR = 2


def series(
    first: int,
    by_year: dict[int, int],
    suppressed_from: int = config.FIRST_SUPPRESSED,
) -> list[int | None]:
    """Counts from `first` to the last year. A missing year is 0 before
    `suppressed_from` and None (fewer than 3) from it."""
    out: list[int | None] = []
    for year in range(first, config.YEARS[-1] + 1):
        if year in by_year:
            out.append(by_year[year])
        else:
            out.append(None if year >= suppressed_from else 0)
    return out


def derive(first: int, c: list[int | None]) -> dict:
    """Peak, latest and fall for one series. See the plan, Task 4."""
    peak = 0
    peak_year = None
    for i, v in enumerate(c):
        if v is not None and v > peak:  # strict: a tie keeps the earliest year
            peak, peak_year = v, first + i
    latest = c[-1] if c else None
    latest_floor = NULL_FLOOR if latest is None else latest
    at_least = latest is None
    fall = None
    if peak > 0:
        # Whole-number arithmetic first, so a boundary like 25 stays exactly 25.
        fall = (peak - latest_floor) * 100 / peak
    start = c[0] if c else None
    change_first = None
    if start:
        change_first = (latest_floor - start) * 100 / start
    return {
        "peak_year": peak_year,
        "peak": peak,
        "latest": latest,
        "latest_floor": latest_floor,
        "fall": fall,
        "at_least": at_least,
        "too_few": peak < config.TOO_FEW,
        "change_first": change_first,
    }


def decline_class(fall: float | None, too_few: bool = False) -> int | None:
    """0 to 4 from the fall in percent. Boundary values go to the class nearer 0."""
    if fall is None or too_few:
        return None
    for i, cut in enumerate(config.DECLINE_CUTS):
        if fall <= cut:
            return i
    return len(config.DECLINE_CUTS)


def year_class(year: int | None, too_few: bool = False) -> int | None:
    """0 to 4 from the peak year. Boundary values go to the earlier class."""
    if year is None or too_few:
        return None
    for i, cut in enumerate(config.YEAR_CUTS):
        if year <= cut:
            return i
    return len(config.YEAR_CUTS)
