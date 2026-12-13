import { test } from "node:test";
import assert from "node:assert/strict";
import * as format from "../js/format.js";

test("count: exact under 1,000", () => {
  assert.equal(format.count(989), "989");
  assert.equal(format.count(0), "0");
  assert.equal(format.count(14), "14");
  assert.equal(format.count(999), "999");
});

test("count: about, two significant figures from 1,000", () => {
  assert.equal(format.count(98_967), "about 99,000");
  assert.equal(format.count(1_377), "about 1,400");
  assert.equal(format.count(1_000), "about 1,000");
  assert.equal(format.count(6_147), "about 6,100");
  assert.equal(format.count(12_151), "about 12,000");
  assert.equal(format.count(1_420_000), "about 1.4 million");
  assert.equal(format.count(41_400_000), "about 41 million");
  assert.equal(format.count(2_000_000), "about 2 million");
});

test("count reads the size after rounding and never ends in .0", () => {
  assert.equal(format.count(999_999), "about 1 million");
  assert.equal(format.count(9_999_999), "about 10 million");
  for (const n of [0, 5, 999, 1000, 99_999, 1_000_000, 2_000_000]) {
    assert.doesNotMatch(format.count(n), /\.0\b|-0/, String(n));
  }
});

test("pct: whole numbers, and less than 1% for a small real fall", () => {
  assert.equal(format.pct(28.571), "29%");
  assert.equal(format.pct(0.3), "less than 1%");
  assert.equal(format.pct(0.49), "less than 1%");
  assert.equal(format.pct(0.5), "1%");
  assert.equal(format.pct(0), "0%");
  assert.equal(format.pct(100), "100%");
  assert.equal(format.pct(37.5), "38%");
  assert.equal(format.pct(-0.2), "0%");
});

test("ordinal", () => {
  assert.equal(format.ordinal(1), "1st");
  assert.equal(format.ordinal(22), "22nd");
  assert.equal(format.ordinal(33), "33rd");
  assert.equal(format.ordinal(11), "11th");
  assert.equal(format.ordinal(112), "112th");
  assert.equal(format.ordinal(34), "34th");
});

test("longDate", () => {
  assert.equal(format.longDate("2026-12-13"), "December 13, 2026");
  assert.throws(() => format.longDate("12/13/2026"), RangeError);
});
