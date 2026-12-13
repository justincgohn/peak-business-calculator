import { test } from "node:test";
import assert from "node:assert/strict";
import { countTick, printWidth } from "../js/charts/common.js";
import { bandYears, peakMarker, extentOf } from "../js/charts/history.js";

const YEARS = Array.from({ length: 26 }, (_, i) => 1998 + i);

test("common helpers", () => {
  assert.equal(countTick(1500), "1.5k");
  assert.equal(printWidth(500, 1000), 350);
});

test("bandYears: the null years from 2017", () => {
  const v = YEARS.map((y) => (y < 2017 ? 5 : y === 2020 || y === 2022 || y === 2023 ? null : 4));
  assert.deepEqual(bandYears(YEARS, v, 2017), [2020, 2022, 2023]);
  assert.deepEqual(bandYears(YEARS, v, null), []);
  // a null before the band year is a gap, not a band
  const early = YEARS.map((y) => (y === 2000 ? null : 3));
  assert.deepEqual(bandYears(YEARS, early, 2017), []);
});

test("bandYears for a series that starts late", () => {
  const years = [2017, 2018, 2019];
  assert.deepEqual(bandYears(years, [null, 3, null], 2017), [2017, 2019]);
});

test("peakMarker sits on the peak year", () => {
  const v = YEARS.map((y) => (y === 2009 ? 99 : 80));
  assert.deepEqual(peakMarker(YEARS, v, 2009), { year: 2009, value: 99 });
  assert.equal(peakMarker(YEARS, v, 2030), null);
  assert.equal(peakMarker(YEARS, v, null), null);
});

test("extentOf includes zero and ignores null", () => {
  assert.deepEqual(extentOf([{ values: [5, null, 9] }, { values: [null, 12] }]), [0, 12]);
  assert.deepEqual(extentOf([{ values: [null] }]), [0, 1]);
});
