import pytest

from pbc import build, config, geography, measure

FIPS = ("42029", "48201", "06037", "04013")


@pytest.fixture(autouse=True)
def world(monkeypatch):
    monkeypatch.setattr(geography, "county_set", lambda *a, **k: frozenset(FIPS))


def make(county=None, us=None, base=50):
    """Fetchers for a fixture world. county[(year, code)] and us[(year, code)]
    override a default where every county has `base` of every code."""
    county = county or {}
    us = us or {}

    def fc(year, code):
        if (year, code) in county:
            return dict(county[(year, code)])
        return {f: base for f in FIPS}

    def fu(year, code):
        return us.get((year, code), base * 10)

    return fc, fu


def run(fc, fu):
    return build.assemble(fc, fu)


def test_restaurant_sum_before_2012():
    county = {
        (2011, "7221"): {"48201": 2586, **{f: 5 for f in FIPS if f != "48201"}},
        (2011, "7222"): {"48201": 3561, **{f: 5 for f in FIPS if f != "48201"}},
        (2012, "7225"): {"48201": 6357, **{f: 5 for f in FIPS if f != "48201"}},
    }
    us = {(2011, "7221"): 3000, (2011, "7222"): 4000, (2012, "7225"): 7000}
    meta, nat, types, _ = run(*make(county, us))
    c = types["restaurants"]["counties"]["48201"]["c"]
    assert c[2011 - 1998] == 6147
    assert c[2012 - 1998] == 6357


def test_video_switch_2017():
    county = {
        (2016, "532230"): {"06037": 49, "42029": 3, "48201": 3, "04013": 3},
        (2017, "532282"): {"06037": 43},
    }
    meta, nat, types, _ = run(*make(county))
    c = types["video-rental-stores"]["counties"]["06037"]["c"]
    assert c[2016 - 1998] == 49
    assert c[2017 - 1998] == 43
    # a county with no row from 2017 is "fewer than 3"
    assert types["video-rental-stores"]["counties"]["42029"]["c"][2017 - 1998] is None
    # before 2017 a county with no row is 0
    county = {(2005, "532230"): {"06037": 4}}
    _, _, types, _ = run(*make(county))
    assert types["video-rental-stores"]["counties"]["42029"]["c"][2005 - 1998] == 0


def test_national_from_us_row_not_sum():
    us = {(2020, "451211"): 777}
    meta, nat, types, summary = run(*make(us=us))
    assert nat["types"]["book-stores"][2020 - 1998] == 777
    assert summary["book-stores"]["gaps"][2020] == (777, 200)
    assert nat["years"] == list(config.YEARS)


def test_national_zero_fails():
    with pytest.raises(build.BuildError):
        run(*make(us={(2005, "5221"): 0}))


def test_unknown_code_fails_build():
    county = {(2000, "5221"): {"99999": 3, **{f: 5 for f in FIPS}}}
    with pytest.raises(geography.UnknownCounty):
        run(*make(county))


def test_legacy_code_is_dropped():
    county = {(2000, "5221"): {"09001": 3, **{f: 5 for f in FIPS}}}
    _, _, types, _ = run(*make(county))
    assert "09001" not in types["bank-branches"]["counties"]


def test_classes_stored_match_measure():
    # 4 counties: peak 14 falling to 10, tiny (peak 4), steady, rising
    def series(vals):
        return {y: v for y, v in zip(config.YEARS, vals)}

    book = {
        "42029": series([14] * 5 + [10] * 21),
        "48201": series([4] * 26),
        "06037": series([20] * 26),
        "04013": series(list(range(10, 36))),
    }
    county = {}
    for y in config.YEARS:
        county[(y, "451211")] = {f: book[f][y] for f in FIPS}
    meta, nat, types, _ = run(*make(county))
    counties = types["book-stores"]["counties"]
    for fips, rec in counties.items():
        d = measure.derive(rec["f"], rec["c"])
        assert rec["k"] == measure.decline_class(d["fall"], too_few=d["too_few"])
        assert rec["ky"] == measure.year_class(d["peak_year"], too_few=d["too_few"])
    assert counties["48201"]["k"] is None and counties["48201"]["ky"] is None
    assert counties["42029"]["k"] == 3 and counties["42029"]["ky"] == 0
    assert counties["04013"]["k"] == 0


def test_county_sum_above_us_fails():
    with pytest.raises(build.BuildError):
        run(*make(us={(2005, "5221"): 100}))


def test_county_sum_of_zero_fails():
    with pytest.raises(build.BuildError):
        run(*make({(2020, "451211"): {}}))


def test_county_sum_equal_to_us_passes():
    run(*make(us={(2005, "5221"): 200}))
