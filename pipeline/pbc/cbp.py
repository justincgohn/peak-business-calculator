"""County Business Patterns reader: Census Data API calls and row parsing.

One call per (year, code, level). Level is "county" or "us". Responses are
cached by `f"{year}-{var}-{code}-{level}.json"`, where var is the year's NAICS
variable. The optional API key goes in the URL only, never in the cache name.
"""

from __future__ import annotations

import json

from pbc import config, http

LEVELS = ("county", "us")


class DataError(Exception):
    """The API returned something the build cannot use."""


def url(year: int, code: str, level: str) -> str:
    if level not in LEVELS:
        raise ValueError(f"unknown level {level!r}")
    geo = "county:*" if level == "county" else "us:*"
    u = (
        f"{config.API_BASE}/{year}/cbp?get=ESTAB&for={geo}"
        f"&{config.variable(year)}={code}"
    )
    key = config.api_key()
    if key:
        u += f"&key={key}"
    return u


def _columns(rows: list[list[str]], needed: tuple[str, ...]) -> dict[str, int]:
    if not rows:
        raise DataError("response has no header row")
    header = rows[0]
    try:
        return {name: header.index(name) for name in needed}
    except ValueError as err:
        raise DataError(f"header {header} is missing a column: {err}") from None


def _estab(text: str) -> int:
    try:
        return int(text.strip())
    except ValueError:
        raise DataError(f"ESTAB is not an integer: {text!r}") from None


def parse_county(rows: list[list[str]]) -> dict[str, int]:
    """FIPS to ESTAB. County code 999 is skipped, except in DC (state 11),
    which is its own only county: 11999 is read as 11001. A duplicate FIPS
    fails."""
    col = _columns(rows, ("ESTAB", "state", "county"))
    out: dict[str, int] = {}
    for row in rows[1:]:
        state = row[col["state"]].strip()
        county = row[col["county"]].strip()
        if state == "11" and county == "999":
            county = "001"  # DC is filed as 999 from 1998 to 2003
        if county == "999":
            continue
        fips = state + county
        if len(fips) != 5 or not fips.isdigit():
            raise DataError(f"bad county code {fips!r}")
        if fips in out:
            raise DataError(f"duplicate county row {fips}")
        out[fips] = _estab(row[col["ESTAB"]])
    return out


def parse_us(rows: list[list[str]]) -> int:
    """The single U.S. row's ESTAB."""
    col = _columns(rows, ("ESTAB", "us"))
    body = rows[1:]
    # The us column reads "1" in recent years and "00" in early ones.
    if len(body) != 1:
        raise DataError(f"expected one U.S. row, got {len(body)}")
    return _estab(body[0][col["ESTAB"]])


def cache_key(year: int, code: str, level: str) -> str:
    return f"{year}-{config.variable(year)}-{code}-{level}.json"


def _migrate_old_key(year: int, code: str, level: str) -> None:
    """One-time rename of a file cached under the old key, which had no NAICS
    variable. The variable is fixed by the year, so the rename is exact."""
    raw = config.CACHE_DIR / "raw"
    old = raw / f"{year}-{code}-{level}.json"
    new = raw / cache_key(year, code, level)
    if old.is_file() and not new.exists():
        old.rename(new)


def _load(year: int, code: str, level: str) -> list[list[str]] | None:
    """Fetch with cache. None means an empty body (no matching rows)."""
    _migrate_old_key(year, code, level)
    path = http.fetch_to_file(url(year, code, level), cache_key(year, code, level))
    raw = path.read_bytes().strip()
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        raise DataError(f"{year} {code} {level}: response is not JSON") from None


def county_counts(year: int, code: str) -> dict[str, int]:
    rows = _load(year, code, "county")
    return {} if rows is None else parse_county(rows)


def us_count(year: int, code: str) -> int:
    rows = _load(year, code, "us")
    if rows is None:
        raise DataError(f"{year} {code}: empty U.S. response")
    return parse_us(rows)
