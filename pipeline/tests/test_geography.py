import pytest

from pbc import config, geography


def test_county_set_has_special_ids():
    s = geography.county_set()
    assert "09110" in s and "02063" in s and "42029" in s
    assert all(len(i) == 5 for i in s)


def test_recodes():
    assert geography.resolve("12025", 1998) == "12086"
    assert geography.resolve("46113", 2010) == "46102"
    assert geography.resolve("02270", 2012) == "02158"


def test_legacy_dropped_then_fails():
    assert geography.resolve("51515", 2016) is None
    with pytest.raises(geography.UnknownCounty):
        geography.resolve("51515", 2017)


def test_unknown_fails():
    with pytest.raises(geography.UnknownCounty):
        geography.resolve("99999", 2000)


def test_known_county_returns_itself():
    assert geography.resolve("42029", 2005) == "42029"


def test_names():
    assert geography.names()["42029"][1] == "PA"


def test_late_first_year():
    seen = {y: {"08014"} for y in range(2003, 2024)}
    first = geography.first_years(seen)
    assert first["08014"] == 2003
    assert "08014" not in geography.not_available(first)


def test_short_series_not_available():
    first = {"09110": 2022, "02063": 2020, "42029": 1998}
    assert geography.not_available(first) == {
        "09110": "connecticut",
        "02063": "short_series",
    }


def test_connecticut_wins_over_short_series():
    assert geography.not_available({"09110": 2022})["09110"] == "connecticut"


def test_never_seen_starts_1998():
    first = geography.first_years({2000: {"42029"}})
    assert first["42029"] == 2000
    assert first["48301"] == 1998
    assert set(first) == set(geography.county_set())
