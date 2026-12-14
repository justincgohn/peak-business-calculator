"""Checks on the built files in site/data."""

import json

import pytest

from pbc import config, geography, measure

DATA = config.SITE_DATA


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def meta():
    return load("meta.json")


@pytest.fixture(scope="module")
def national():
    return load("national.json")


def county_value(slug, fips, year):
    rec = load(f"types/{slug}.json")["counties"][fips]
    return rec["c"][year - rec["f"]]


def test_chester_book_stores():
    assert county_value("book-stores", "42029", 1998) == 14
    assert county_value("book-stores", "42029", 2023) == 10


def test_maricopa_bank_branches():
    assert county_value("bank-branches", "04013", 2009) == 1377
    assert county_value("bank-branches", "04013", 2023) == 989


def test_harris_restaurants():
    assert county_value("restaurants", "48201", 2011) == 6147
    assert county_value("restaurants", "48201", 2012) == 6357


def test_los_angeles_video_rental():
    assert county_value("video-rental-stores", "06037", 2016) == 49
    assert county_value("video-rental-stores", "06037", 2017) == 43


def test_us_book_stores(national):
    nat = national["types"]["book-stores"]
    assert nat[0] == 12151
    assert nat[-1] == 5629


def test_national_shape(national):
    assert national["years"] == list(config.YEARS)
    assert len(national["types"]) == 13
    for slug, counts in national["types"].items():
        assert len(counts) == 26 and all(n > 0 for n in counts), slug


def test_every_county_in_every_type_or_not_available(meta):
    expected = geography.county_set() - set(meta["not_available"])
    for t in config.TYPES:
        got = set(load(f"types/{t.slug}.json")["counties"])
        assert got == expected, t.slug
    assert set(meta["not_available"]) <= geography.county_set()


def test_stored_classes_match_measure():
    for t in config.TYPES:
        for fips, rec in load(f"types/{t.slug}.json")["counties"].items():
            assert len(rec["c"]) == 2023 - rec["f"] + 1
            d = measure.derive(rec["f"], rec["c"])
            few = d["too_few"]
            assert rec["k"] == measure.decline_class(d["fall"], too_few=few), (t.slug, fips)
            assert rec["ky"] == measure.year_class(d["peak_year"], too_few=few), (t.slug, fips)


def test_special_counties(meta):
    assert meta["not_available"]["09110"] == "connecticut"
    assert meta["not_available"]["02063"] == "short_series"
    book = load("types/book-stores.json")["counties"]
    assert book["08014"]["f"] == 2002  # the data shows 2002, not the 2003 first assumed
    loving = book["48301"]  # Loving County TX: nothing counted
    assert loving["f"] == 1998
    assert all(v in (0, None) for v in loving["c"])
    assert loving["k"] is None and loving["ky"] is None
    assert book["15005"]["f"] == 2013  # Kalawao County HI: late first year


def test_dc_starts_in_1998():
    for t in config.TYPES:
        rec = load(f"types/{t.slug}.json")["counties"]["11001"]
        assert rec["f"] == 1998, t.slug
    assert county_value("book-stores", "11001", 1998) == 57
