import json
from pathlib import Path

import pytest

from pbc import config, measure

CASES_FILE = Path(__file__).resolve().parents[2] / "shared" / "measure-cases.json"
CASES = json.loads(CASES_FILE.read_text())["cases"]


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_shared_case(case):
    e = case["expected"]
    d = measure.derive(case["first"], case["c"])
    assert d["peak_year"] == e["peak_year"]
    assert d["peak"] == e["peak"]
    assert d["latest"] == e["latest"]
    assert d["at_least"] == e["at_least"]
    assert d["too_few"] == e["too_few"]
    for key in ("fall", "change_first"):
        if e[key] is None:
            assert d[key] is None
        else:
            assert d[key] == pytest.approx(e[key], abs=0.005)
    assert measure.decline_class(d["fall"], d["too_few"]) == e["k"]
    assert measure.year_class(d["peak_year"], d["too_few"]) == e["ky"]


def test_cases_are_self_describing():
    names = [c["name"] for c in CASES]
    assert len(names) == len(set(names))
    for c in CASES:
        assert c["why"]
        assert c["first"] + len(c["c"]) == config.YEARS[-1] + 1


def test_series_zero_before_2017_null_after():
    s = measure.series(2015, {2015: 4, 2017: 3})
    assert s == [4, 0, 3, None, None, None, None, None, None]


def test_series_length_and_suppressed_from():
    assert len(measure.series(1998, {1998: 1})) == 26
    assert measure.series(1998, {}, suppressed_from=2000)[2] is None


def test_null_never_peak():
    d = measure.derive(2021, [10, None, 3])
    assert d["peak"] == 10 and d["peak_year"] == 2021
    d = measure.derive(2021, [None, None, 4])
    assert d["peak"] == 4 and d["peak_year"] == 2023


def test_all_null_series():
    d = measure.derive(2021, [None, None, None])
    assert d["peak"] == 0 and d["peak_year"] is None and d["too_few"]
    assert d["fall"] is None


def test_class_uses_config_cuts():
    for i, cut in enumerate(config.DECLINE_CUTS):
        assert measure.decline_class(float(cut)) == i
        assert measure.decline_class(cut + 0.01) == i + 1
    for i, cut in enumerate(config.YEAR_CUTS):
        assert measure.year_class(cut) == i
        assert measure.year_class(cut + 1) == i + 1


def test_class_none_when_too_few_or_missing():
    assert measure.decline_class(None) is None
    assert measure.decline_class(50.0, too_few=True) is None
    assert measure.year_class(None) is None
    assert measure.year_class(2000, too_few=True) is None


def test_fall_has_no_float_noise_at_boundaries():
    for peak in range(10, 400):
        for pct in config.DECLINE_CUTS[1:]:
            if (peak * pct) % 100 == 0:
                latest = peak - peak * pct // 100
                d = measure.derive(2022, [peak, latest])
                assert d["fall"] == pct
