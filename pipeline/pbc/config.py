"""Paths, identity, sources, business types and thresholds."""

from __future__ import annotations

import os
from pathlib import Path
from typing import NamedTuple

CACHE_DIR = Path.home() / "Library" / "Caches" / "peak-business-calculator"

# <repo root>/site/data, found from this file, not the working directory.
SITE_DATA = Path(__file__).resolve().parents[2] / "site" / "data"

USER_AGENT = "CRE-data-research-script research@example.org"

API_BASE = "https://api.census.gov/data"

YEARS = tuple(range(1998, 2024))

# NAICS variable name by first year it applies from, in order.
_VARIABLES = (
    (1998, "NAICS1997"),
    (2003, "NAICS2002"),
    (2008, "NAICS2007"),
    (2012, "NAICS2012"),
    (2017, "NAICS2017"),
)


def variable(year: int) -> str:
    """The API's NAICS variable for a data year."""
    name = None
    for first, var in _VARIABLES:
        if year >= first:
            name = var
    if name is None or year not in YEARS:
        raise ValueError(f"no NAICS variable for {year}")
    return name


def api_key() -> str | None:
    """The optional Census API key. Read from the environment only."""
    return os.environ.get("CENSUS_API_KEY") or None


class TypeDef(NamedTuple):
    slug: str
    label: str
    # Each span is (from_year, to_year, codes). Codes in a span are added.
    spans: tuple[tuple[int, int, tuple[str, ...]], ...]


def _one(code: str) -> tuple[tuple[int, int, tuple[str, ...]], ...]:
    return ((1998, 2023, (code,)),)


TYPES: tuple[TypeDef, ...] = (
    TypeDef("bank-branches", "Bank and credit union branches", _one("5221")),
    TypeDef(
        "restaurants",
        "Restaurants",
        ((1998, 2011, ("7221", "7222")), (2012, 2023, ("7225",))),
    ),
    TypeDef("gas-stations", "Gas stations", _one("4471")),
    TypeDef("pharmacies", "Pharmacies", _one("446110")),
    TypeDef("clothing-stores", "Clothing stores", _one("4481")),
    TypeDef("sporting-goods-stores", "Sporting goods stores", _one("451110")),
    TypeDef("book-stores", "Book stores", _one("451211")),
    TypeDef(
        "video-rental-stores",
        "Video rental stores",
        ((1998, 2016, ("532230",)), (2017, 2023, ("532282",))),
    ),
    TypeDef("newspaper-publishers", "Newspaper publishers", _one("511110")),
    TypeDef("law-offices", "Law offices", _one("541110")),
    TypeDef(
        "real-estate-brokerages", "Real estate agent and broker offices", _one("531210")
    ),
    TypeDef("appraisal-offices", "Real estate appraisal offices", _one("531320")),
    TypeDef("personal-care", "Hair, nail and personal care shops", _one("8121")),
)


def codes_for(slug: str, year: int) -> tuple[str, ...]:
    """The NAICS codes that make up a business type in a year."""
    for t in TYPES:
        if t.slug == slug:
            for first, last, codes in t.spans:
                if first <= year <= last:
                    return codes
            raise ValueError(f"{slug} has no codes for {year}")
    raise KeyError(slug)


# From this year a county with no row has fewer than 3 establishments.
FIRST_SUPPRESSED = 2017

# Class cuts, first set (decision 0001). Fall in percent; peak year.
DECLINE_CUTS = (0, 10, 25, 50)
YEAR_CUTS = (1998, 2005, 2011, 2017)

TOO_FEW = 10  # a peak under this is too few to call
LIST_FLOOR = 25  # ranked lists use a peak at or above this
MIN_YEARS = 10  # a county needs this many years in the series

# Territory rows appear in some years; the map covers states and DC only.
EXCLUDED_STATES = ("60", "66", "69", "72", "78")

# Codes that changed name or number. Rows landing on one code are summed.
RECODES = {"12025": "12086", "02270": "02158", "46113": "46102"}

# Connecticut planning regions: no peak can be shown, only two years of data.
CONNECTICUT = frozenset(f"091{n}0" for n in range(1, 10))

# Old county codes that are dropped: code -> (name, last year it appears).
# The first full build reports any more; they are added here.
LEGACY: dict[str, tuple[str, int]] = {
    "09001": ("Fairfield County, CT", 2021),
    "09003": ("Hartford County, CT", 2021),
    "09005": ("Litchfield County, CT", 2021),
    "09007": ("Middlesex County, CT", 2021),
    "09009": ("New Haven County, CT", 2021),
    "09011": ("New London County, CT", 2021),
    "09013": ("Tolland County, CT", 2021),
    "09015": ("Windham County, CT", 2021),
    "51560": ("Clifton Forge city, VA", 2001),
    "51515": ("Bedford city, VA", 2016),
    "02201": ("Prince of Wales-Outer Ketchikan Census Area, AK", 2011),
    "02232": ("Skagway-Hoonah-Angoon Census Area, AK", 2011),
    "02280": ("Wrangell-Petersburg Census Area, AK", 2011),
    "02261": ("Valdez-Cordova Census Area, AK", 2021),
}
