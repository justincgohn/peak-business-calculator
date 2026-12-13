import pytest

from pbc import config

SLUGS = [
    "bank-branches",
    "restaurants",
    "gas-stations",
    "pharmacies",
    "clothing-stores",
    "sporting-goods-stores",
    "book-stores",
    "video-rental-stores",
    "newspaper-publishers",
    "law-offices",
    "real-estate-brokerages",
    "appraisal-offices",
    "personal-care",
]


def test_years():
    assert len(config.YEARS) == 26
    assert config.YEARS[0] == 1998
    assert config.YEARS[-1] == 2023


@pytest.mark.parametrize(
    "year, expected",
    [
        (1998, "NAICS1997"),
        (2002, "NAICS1997"),
        (2003, "NAICS2002"),
        (2007, "NAICS2002"),
        (2008, "NAICS2007"),
        (2011, "NAICS2007"),
        (2012, "NAICS2012"),
        (2016, "NAICS2012"),
        (2017, "NAICS2017"),
        (2023, "NAICS2017"),
    ],
)
def test_variable(year, expected):
    assert config.variable(year) == expected


def test_types():
    assert [t.slug for t in config.TYPES] == SLUGS
    assert config.codes_for("restaurants", 2011) == ("7221", "7222")
    assert config.codes_for("restaurants", 2012) == ("7225",)
    assert config.codes_for("video-rental-stores", 2016) == ("532230",)
    assert config.codes_for("video-rental-stores", 2017) == ("532282",)
    for t in config.TYPES:
        for year in config.YEARS:
            assert config.codes_for(t.slug, year), (t.slug, year)


def test_user_agent_is_generic():
    assert config.USER_AGENT == "CRE-data-research-script research@example.org"


def test_api_key_from_env_only(monkeypatch):
    monkeypatch.setenv("CENSUS_API_KEY", "abc123")
    assert config.api_key() == "abc123"
    monkeypatch.delenv("CENSUS_API_KEY")
    assert config.api_key() is None


def test_constants():
    assert config.FIRST_SUPPRESSED == 2017
    assert config.DECLINE_CUTS == (0, 10, 25, 50)
    assert config.YEAR_CUTS == (1998, 2005, 2011, 2017)
    assert (config.TOO_FEW, config.LIST_FLOOR, config.MIN_YEARS) == (10, 25, 10)
    assert config.API_BASE == "https://api.census.gov/data"


def test_recodes_and_connecticut():
    assert config.RECODES == {"12025": "12086", "02270": "02158", "46113": "46102"}
    assert config.CONNECTICUT == frozenset(f"091{n}0" for n in range(1, 10))
    assert len(config.CONNECTICUT) == 9


def test_legacy():
    assert config.LEGACY["09001"][1] == 2021
    assert config.LEGACY["51560"][1] == 2001
    assert config.LEGACY["51515"][1] == 2016
    assert config.LEGACY["02261"][1] == 2021
    original = {f"090{n:02d}" for n in (1, 3, 5, 7, 9, 11, 13, 15)} | {
        "51560", "51515", "02201", "02232", "02280", "02261"}
    assert original <= set(config.LEGACY)
    for code in ("02201", "02232", "02280"):
        assert config.LEGACY[code][1] == 2011
