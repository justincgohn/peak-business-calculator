import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { topLists, shareBelowPeak } from "../js/landing.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const meta = { ...read("../data/meta.json"), names: { "42001": ["A County", "PA"], "42003": ["B County", "PA"], "42005": ["C County", "PA"], "42007": ["D County", "PA"], "42009": ["E County", "PA"] } };

const fake = {
  counties: {
    "42001": { f: 1998, c: [100, 50], k: 3, ky: 0 }, // fall 50
    "42003": { f: 1998, c: [100, 50], k: 3, ky: 0 }, // fall 50, tie with 42001
    "42005": { f: 1998, c: [20, 2], k: null, ky: null }, // peak 20, under the floor
    "42007": { f: 1998, c: [60, 60], k: 0, ky: 0 }, // at peak
    "42009": { f: 1998, c: [40, 40], k: 0, ky: 0 }, // at peak, smaller peak
  },
};

test("topLists leaves out peaks under 25 and breaks ties by FIPS", () => {
  const { fell, held } = topLists(fake, meta, 10);
  assert.deepEqual(fell.map((r) => r.fips), ["42001", "42003", "42007", "42009"]);
  assert.ok(!fell.some((r) => r.fips === "42005") && !held.some((r) => r.fips === "42005"));
});

test("held: smallest fall first, then larger peak first, only falls of 10 or less", () => {
  const { held } = topLists(fake, meta, 10);
  assert.deepEqual(held.map((r) => r.fips), ["42007", "42009"]);
});

test("held keeps a fall of exactly 10 and leaves out anything larger", () => {
  const data = { counties: { "42001": { f: 1998, c: [100, 90] }, "42003": { f: 1998, c: [1000, 899] } } };
  const { held, fell } = topLists(data, meta, 10);
  assert.deepEqual(held.map((r) => r.fips), ["42001"]);
  assert.equal(fell.length, 2);
});

test("held is empty when every county fell more than 10%", () => {
  const data = { counties: { "42001": { f: 1998, c: [100, 50] }, "42003": { f: 1998, c: [40, null] } } };
  assert.deepEqual(topLists(data, meta, 10).held, []);
  const landing = readFileSync(new URL("../js/landing.js", import.meta.url), "utf8");
  assert.match(landing, /No county qualifies\./);
});

test("topLists limits to n and carries the derived figures", () => {
  const { fell } = topLists(fake, meta, 1);
  assert.equal(fell.length, 1);
  assert.deepEqual({ ...fell[0] }, { fips: "42001", label: "A County, PA", first: 1998, peak: 100, peakYear: 1998, latest: 50, fall: 50, atLeast: false });
});

test("a county whose latest is fewer than 3 has a lower-bound fall", () => {
  const { fell } = topLists({ counties: { "42001": { f: 2017, c: [40, 10, null], k: 4, ky: 4 } } }, meta, 10);
  assert.equal(fell[0].atLeast, true);
  assert.equal(fell[0].fall, 95);
});

test("shareBelowPeak counts counties with peak 10 or more whose latest is below the peak", () => {
  const data = { counties: { a: { f: 1998, c: [10, 5] }, b: { f: 1998, c: [10, 10] }, c: { f: 1998, c: [9, 1] }, d: { f: 1998, c: [20, null] } } };
  assert.deepEqual(shareBelowPeak(data), { below: 2, of: 3, pct: 67 });
  assert.equal(shareBelowPeak({ counties: {} }), null);
});
