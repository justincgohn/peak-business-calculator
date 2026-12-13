"""County set, names, recodes, legacy codes and expected gaps."""

import json
from functools import lru_cache
from pathlib import Path

from . import config

NAMES_PATH = Path(__file__).resolve().parent / "county_names.json"
LAST_YEAR = config.YEARS[-1]


class UnknownCounty(ValueError):
    """A county code that is not in the set, the recode list or the legacy list."""


@lru_cache(maxsize=None)
def _county_set(path: str) -> frozenset:
    topo = json.loads(Path(path).read_text(encoding="utf-8"))
    geoms = topo["objects"]["counties"]["geometries"]
    return frozenset(str(g["id"]).zfill(5) for g in geoms)


def county_set(topo_path=config.SITE_DATA / "counties.topo.json") -> frozenset:
    return _county_set(str(topo_path))


@lru_cache(maxsize=1)
def _names() -> dict:
    raw = json.loads(NAMES_PATH.read_text(encoding="utf-8"))
    return {fips: (v[0], v[1]) for fips, v in raw.items()}


def names() -> dict:
    return dict(_names())


def resolve(fips: str, year: int):
    """Recoded FIPS, or None for a legacy code in its years. Unknown codes fail."""
    fips = config.RECODES.get(fips, fips)
    legacy = config.LEGACY.get(fips)
    if legacy is not None:
        name, last = legacy
        if year <= last:
            return None
        raise UnknownCounty(f"Legacy code {fips} ({name}) appears in {year}, after {last}")
    if fips in county_set():
        return fips
    raise UnknownCounty(f"County code {fips} in {year} is not in the county set, the recode list or the legacy list")


def first_years(seen: dict) -> dict:
    """For each county in the set, the first year it is seen (1998 if never)."""
    first = {}
    for year in sorted(seen):
        for fips in seen[year]:
            first.setdefault(fips, year)
    return {f: first.get(f, config.YEARS[0]) for f in sorted(county_set())}


def not_available(first: dict) -> dict:
    """Counties with no usable series: Connecticut regions, or too few years."""
    out = {}
    counties = county_set()
    for fips, year in first.items():
        if fips not in counties:
            continue
        if fips in config.CONNECTICUT:
            out[fips] = "connecticut"
        elif LAST_YEAR - year + 1 < config.MIN_YEARS:
            out[fips] = "short_series"
    return out
