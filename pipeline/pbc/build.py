"""Assemble the published data files from County Business Patterns rows.

`assemble` takes two fetchers so tests can run on fixtures:
  fetch_county(year, code) -> {fips: estab}
  fetch_us(year, code) -> int
"""

from __future__ import annotations

import datetime
import json
from pathlib import Path

from . import config, geography, measure


class BuildError(Exception):
    """The data fails a check. The build stops."""


def _needed_codes(year: int) -> list[str]:
    codes: list[str] = []
    for t in config.TYPES:
        for c in config.codes_for(t.slug, year):
            if c not in codes:
                codes.append(c)
    return codes


def _notes() -> list[dict]:
    return [
        {
            "type": "restaurants",
            "year": 2012,
            "note": "From 2012 restaurants are one code (7225). Before, two codes are added.",
        },
        {
            "type": "video-rental-stores",
            "year": 2017,
            "note": "From 2017 video rental is code 532282. Before, it is code 532230.",
        },
    ]


def assemble(fetch_county, fetch_us, today: datetime.date | None = None):
    """Returns (meta, national, types, summary)."""
    today = today or datetime.date.today()
    seen: dict[int, set[str]] = {}
    counts: dict[tuple[str, int], dict[str, int]] = {}  # (code, year) -> fips -> n
    us: dict[tuple[str, int], int] = {}
    for year in config.YEARS:
        seen[year] = set()
        for code in _needed_codes(year):
            rows: dict[str, int] = {}
            for raw_fips, n in fetch_county(year, code).items():
                if raw_fips.startswith(config.EXCLUDED_STATES):
                    continue
                fips = geography.resolve(raw_fips, year)  # unknown codes fail here
                if fips is None:
                    continue  # legacy code in its years
                rows[fips] = rows.get(fips, 0) + n  # recodes sum
                seen[year].add(fips)
            counts[(code, year)] = rows
            us[(code, year)] = fetch_us(year, code)

    first = geography.first_years(seen)
    na = geography.not_available(first)

    national: dict[str, list[int]] = {}
    types: dict[str, dict] = {}
    summary: dict[str, dict] = {}
    for t in config.TYPES:
        nat = []
        gaps = {}
        by_county: dict[str, dict[int, int]] = {}
        for year in config.YEARS:
            codes = config.codes_for(t.slug, year)
            total = sum(us[(c, year)] for c in codes)
            if total <= 0:
                raise BuildError(f"{t.slug} {year}: U.S. count is {total}")
            nat.append(total)
            csum = 0
            for c in codes:
                for fips, n in counts[(c, year)].items():
                    by_county.setdefault(fips, {})
                    by_county[fips][year] = by_county[fips].get(year, 0) + n
                    csum += n
            # From 2017 a "fewer than 3" county has no row, so it adds 0 here.
            if not 0 < csum <= total:
                raise BuildError(
                    f"{t.slug} {year}: county sum {csum} is not between 1 and the U.S. count {total}"
                )
            gaps[year] = (total, csum)
        national[t.slug] = nat

        out = {}
        n_data = n_few = 0
        for fips, f in first.items():
            if fips in na:
                continue
            c = measure.series(f, by_county.get(fips, {}))
            d = measure.derive(f, c)
            few = d["too_few"]
            out[fips] = {
                "f": f,
                "c": c,
                "k": measure.decline_class(d["fall"], too_few=few),
                "ky": measure.year_class(d["peak_year"], too_few=few),
            }
            if few:
                n_few += 1
            else:
                n_data += 1
        types[t.slug] = {"counties": out}
        summary[t.slug] = {
            "gaps": gaps,
            "data": n_data,
            "too_few": n_few,
            "not_available": len(na),
        }

    names = geography.names()
    meta = {
        "generated": today.isoformat(),
        "years": list(config.YEARS),
        "first_suppressed": config.FIRST_SUPPRESSED,
        "types": [
            {
                "slug": t.slug,
                "label": t.label,
                "codes": [
                    {"from": a, "to": b, "naics": list(codes)}
                    for a, b, codes in t.spans
                ],
            }
            for t in config.TYPES
        ],
        "classes": {
            "decline": list(config.DECLINE_CUTS),
            "year": list(config.YEAR_CUTS),
        },
        "too_few": config.TOO_FEW,
        "list_floor": config.LIST_FLOOR,
        "min_years": config.MIN_YEARS,
        "notes": _notes(),
        "not_available": dict(sorted(na.items())),
        "names": {f: list(names[f]) for f in sorted(first) if f in names},
        "data_through": config.YEARS[-1],
        "retrieved": today.isoformat(),
        "sources": {
            "cbp": {
                "publisher": "U.S. Census Bureau",
                "series": "County Business Patterns",
                "url": "https://www.census.gov/programs-surveys/cbp.html",
            },
            "shapes": {
                "publisher": "U.S. Census Bureau",
                "series": "Cartographic boundary file, counties, 2023, 1:20,000,000",
                "url": "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_20m.zip",
            },
        },
    }
    nat_doc = {"years": list(config.YEARS), "types": national}
    return meta, nat_doc, types, summary


def _dump(path: Path, doc) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(doc, separators=(",", ":"), allow_nan=False, ensure_ascii=False)
        + "\n",
        encoding="utf-8",
    )


def write(meta, national, types, out_dir: Path = config.SITE_DATA) -> None:
    _dump(out_dir / "meta.json", meta)
    _dump(out_dir / "national.json", national)
    for slug, doc in types.items():
        _dump(out_dir / "types" / f"{slug}.json", doc)


def format_summary(summary: dict) -> str:
    lines = []
    for slug, s in summary.items():
        lines.append(f"{slug}: counties with data {s['data']}, too few {s['too_few']}, not available {s['not_available']}")
        lines.append("  year  U.S.  county sum  gap")
        for year, (total, csum) in s["gaps"].items():
            lines.append(f"  {year}  {total}  {csum}  {total - csum}")
    return "\n".join(lines)
