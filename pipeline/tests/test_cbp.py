import json
from pathlib import Path

import pytest

from pbc import cbp, config, http

FIX = Path(__file__).parent / "fixtures" / "api"


def rows(name):
    return json.loads((FIX / name).read_text())


def test_url_has_variable_and_no_key_when_unset(monkeypatch):
    monkeypatch.delenv("CENSUS_API_KEY", raising=False)
    u = cbp.url(1998, "7221", "county")
    assert u == "https://api.census.gov/data/1998/cbp?get=ESTAB&for=county:*&NAICS1997=7221"
    assert "key" not in u
    assert cbp.url(2023, "451211", "us") == (
        "https://api.census.gov/data/2023/cbp?get=ESTAB&for=us:*&NAICS2017=451211"
    )


def test_url_appends_key_when_set(monkeypatch):
    monkeypatch.setenv("CENSUS_API_KEY", "SECRETKEY")
    u = cbp.url(2012, "7225", "county")
    assert u.endswith("&NAICS2012=7225&key=SECRETKEY")
    seen = {}

    def fake(url, cache_key, **kw):
        seen["url"], seen["key"] = url, cache_key
        raise RuntimeError("stop")

    monkeypatch.setattr(http, "fetch_to_file", fake)
    with pytest.raises(RuntimeError):
        cbp.county_counts(2012, "7225")
    assert "SECRETKEY" in seen["url"]
    assert seen["key"] == "2012-NAICS2012-7225-county.json"
    assert "SECRETKEY" not in seen["key"]


def test_parse_strips_padding_and_skips_999():
    got = cbp.parse_county(rows("county_1998_7221.json"))
    assert got["42029"] == 12
    assert "42999" not in got
    assert all(len(k) == 5 for k in got)


def test_parse_keeps_2017_rows_and_skips_999():
    got = cbp.parse_county(rows("county_2017_532282.json"))
    assert got == {"06037": 43, "04013": 5}


def test_parse_duplicate_fails():
    with pytest.raises(cbp.DataError):
        cbp.parse_county(rows("county_dup.json"))


def test_parse_us():
    assert cbp.parse_us(rows("us_2023_451211.json")) == 5629


def test_parse_us_wrong_shape_fails():
    with pytest.raises(cbp.DataError):
        cbp.parse_us([["ESTAB", "NAICS2017", "us"]])


def _place(tmp_path, monkeypatch, key, body):
    monkeypatch.setattr(config, "CACHE_DIR", tmp_path)
    p = tmp_path / "raw" / key
    p.parent.mkdir(parents=True)
    p.write_bytes(body)


def test_county_counts_reads_cache(tmp_path, monkeypatch):
    _place(tmp_path, monkeypatch, "1998-NAICS1997-7221-county.json",
           (FIX / "county_1998_7221.json").read_bytes())
    assert cbp.county_counts(1998, "7221")["42045"] == 3


def test_empty_county_is_empty(tmp_path, monkeypatch):
    _place(tmp_path, monkeypatch, "2017-NAICS2017-532282-county.json", b"")
    assert cbp.county_counts(2017, "532282") == {}


def test_empty_us_fails(tmp_path, monkeypatch):
    _place(tmp_path, monkeypatch, "2023-NAICS2017-451211-us.json", b"")
    with pytest.raises(cbp.DataError):
        cbp.us_count(2023, "451211")


def test_us_count_reads_cache(tmp_path, monkeypatch):
    _place(tmp_path, monkeypatch, "2023-NAICS2017-451211-us.json",
           (FIX / "us_2023_451211.json").read_bytes())
    assert cbp.us_count(2023, "451211") == 5629


def test_parse_maps_dc_999_to_11001():
    got = cbp.parse_county([
        ["ESTAB", "NAICS1997", "state", "county"],
        ["57", "451211", "11", "999"],
        ["9", "451211", "42", "999"],
    ])
    assert got == {"11001": 57}


def test_cache_key_names_the_variable():
    assert cbp.cache_key(2003, "451211", "us") == "2003-NAICS2002-451211-us.json"
    assert cbp.cache_key(2002, "451211", "county") == "2002-NAICS1997-451211-county.json"


def test_old_cache_file_is_renamed_not_refetched(tmp_path, monkeypatch):
    _place(tmp_path, monkeypatch, "2023-451211-us.json",
           (FIX / "us_2023_451211.json").read_bytes())

    def no_network(*a, **k):
        raise AssertionError("network call")

    monkeypatch.setattr(http, "_request", no_network)
    assert cbp.us_count(2023, "451211") == 5629
    assert not (tmp_path / "raw" / "2023-451211-us.json").exists()
    assert (tmp_path / "raw" / "2023-NAICS2017-451211-us.json").is_file()
