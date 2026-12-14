import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as measure from "../js/measure.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const CASES = read("../../shared/measure-cases.json");
const META = read("../data/meta.json");

const CAMEL = { peak_year: "peakYear", at_least: "atLeast", too_few: "tooFew", change_first: "changeFirst" };

// The shared cases store percents rounded to 2 decimals.
function close(got, want, key) {
  if (want === null) {
    assert.equal(got, null, key);
    return;
  }
  assert.equal(typeof got, "number", `${key} is ${got}`);
  assert.ok(Math.abs(got - want) <= 0.005, `${key}: ${got} vs ${want}`);
}

for (const c of CASES.cases) {
  test(`derive case ${c.name}`, () => {
    const d = measure.derive(c.first, c.c);
    assert.deepEqual(
      Object.keys(d).sort(),
      ["atLeast", "changeFirst", "fall", "latest", "latestFloor", "peak", "peakYear", "tooFew"],
    );
    for (const [k, want] of Object.entries(c.expected)) {
      if (k === "k" || k === "ky") continue;
      const key = CAMEL[k] || k;
      if (k === "fall" || k === "change_first") close(d[key], want, k);
      else assert.equal(d[key], want, k);
    }
    assert.equal(measure.declineClass(d), c.expected.k, "k");
    assert.equal(measure.yearClass(d), c.expected.ky, "ky");
  });
}

test("the classes return null when there are too few to call", () => {
  const d = measure.derive(1998, [9, 8, 7, 3]);
  assert.equal(d.tooFew, true);
  assert.equal(measure.declineClass(d), null);
  assert.equal(measure.yearClass(d), null);
  // Even with a fall and a peak year in hand.
  assert.equal(measure.declineClass({ tooFew: true, fall: 80 }), null);
  assert.equal(measure.yearClass({ tooFew: true, peakYear: 2005 }), null);
});

test("the classes take the derive result, not a bare number", () => {
  assert.throws(() => measure.declineClass(50));
  assert.throws(() => measure.yearClass(2005));
  assert.throws(() => measure.declineClass(undefined));
});

test("mirrors Python when the peak is under 2 and the latest is null", () => {
  // Peak 1, latest null: floor 2, so the fall is -100. It is masked by tooFew.
  const d = measure.derive(2017, [1, null, null]);
  assert.equal(d.peak, 1);
  assert.equal(d.latestFloor, 2);
  assert.equal(d.fall, -100);
  assert.equal(d.tooFew, true);
  assert.equal(measure.declineClass(d), null);
});

test("an empty series has no peak and no figures", () => {
  const d = measure.derive(1998, []);
  assert.equal(d.peak, 0);
  assert.equal(d.peakYear, null);
  assert.equal(d.latest, null);
  assert.equal(d.fall, null);
  assert.equal(d.tooFew, true);
});

test("labels and cuts match the plan and meta.json", () => {
  assert.deepEqual(measure.DECLINE_LABELS, ["At its peak", "Near peak", "Down 10 to 25%", "Down 25 to 50%", "Down over 50%"]);
  assert.deepEqual(measure.yearLabels(META.data_through), ["1998 or earlier", "1999 to 2005", "2006 to 2011", "2012 to 2017", "2018 to 2023"]);
  assert.equal(measure.yearLabels(2024)[4], "2018 to 2024");
  assert.deepEqual(measure.DECLINE_CUTS, META.classes.decline);
  assert.deepEqual(measure.YEAR_CUTS, META.classes.year);
  assert.equal(measure.TOO_FEW, META.too_few);
  assert.equal(measure.LIST_FLOOR, META.list_floor);
});

test("rank is the share of counties with a smaller fall", () => {
  assert.deepEqual(measure.rank(50, [10, 20, 30, 40, 50, 60, 70, 80]), { pct: 50 });
  assert.deepEqual(measure.rank(0, [0, 10, 20]), { pct: 0 });
  assert.deepEqual(measure.rank(100, [0, 50, 100, 100]), { pct: 50 });
  assert.equal(measure.rank(30, []), null);
  assert.equal(measure.rank(null, [1, 2]), null);
  // 64 of 100 counties have a smaller fall.
  const falls = Array.from({ length: 100 }, (_, i) => i);
  assert.equal(measure.rank(64, falls).pct, 64);
});
