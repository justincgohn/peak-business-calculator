import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive } from "../js/measure.js";
import { summary, keyFigures, typeRows, chartNotes, countySeries } from "../js/detail.js";
import { indexedSeries } from "../js/charts/indexed.js";
import { rankValues, stripDomain } from "../js/charts/rank.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const meta = read("../data/meta.json");
const slugs = meta.types.map((t) => t.slug);
const allTypes = Object.fromEntries(slugs.map((s) => [s, read(`../data/types/${s}.json`)]));
const YEARS = meta.years;

const fake = {
  ...meta,
  names: { "42029": ["Chester County", "PA"], "48301": ["Loving County", "TX"], "09110": ["Capitol Planning Region", "CT"], "02063": ["Chugach Census Area", "AK"], "08014": ["Broomfield County", "CO"] },
  not_available: { "09110": "connecticut", "02063": "short_series" },
};

function typeOf(counties) {
  return { counties };
}
test("headline with fewer than 3 latest", () => {
  const c = [31, ...Array(18).fill(20), 10, 5, 3, 3, 3, 3, null];
  assert.equal(c.length, 26);
  const s = summary({ fips: "42029", slug: "video-rental-stores", meta: fake, typeData: typeOf({ "42029": { f: 1998, c, k: 4, ky: 0 } }) });
  assert.equal(s.available, true);
  assert.equal(s.headline, "Video rental stores in Chester County, PA peaked in 1998 or earlier at 31. In 2023 there were fewer than 3, at least 94% fewer.");
  assert.doesNotMatch(s.headline, /NaN|null|undefined/);
});

test("headline for still at peak", () => {
  const c = [10, ...Array(24).fill(12), 31];
  const s = summary({ fips: "42029", slug: "restaurants", meta: fake, typeData: typeOf({ "42029": { f: 1998, c, k: 0, ky: 4 } }) });
  assert.equal(s.headline, "Restaurants in Chester County, PA are still at their peak: 31 in 2023.");
  assert.equal(s.rank, "");
  assert.doesNotMatch(s.headline, /0% fewer/);
});

test("headline for zero county", () => {
  const s = summary({ fips: "48301", slug: "book-stores", meta: fake, typeData: typeOf({ "48301": { f: 1998, c: Array(26).fill(0), k: null, ky: null } }) });
  assert.equal(s.headline, "No establishments of this kind were counted here from 1998 to 2023.");
  assert.equal(s.rank, "");
  assert.equal(s.zero, true);
});

test("headline for too few", () => {
  const c = [4, 3, 2, ...Array(23).fill(1)];
  const s = summary({ fips: "48301", slug: "book-stores", meta: fake, typeData: typeOf({ "48301": { f: 1998, c, k: null, ky: null } }) });
  assert.equal(s.headline, "Book stores in Loving County, TX never had more than 4 in a year. The counts here are too small to call a peak.");
  assert.equal(s.rank, "");
  assert.equal(s.tooFew, true);
});

test("detail for not available county", () => {
  const a = summary({ fips: "09110", slug: "book-stores", meta: fake, typeData: typeOf({}) });
  assert.equal(a.available, false);
  assert.equal(a.headline, "Connecticut changed its county units in 2022. Two years cannot show a peak.");
  const b = summary({ fips: "02063", slug: "book-stores", meta: fake, typeData: typeOf({}) });
  assert.equal(b.available, false);
  assert.match(b.headline, /fewer than 10 years/);
});

test("rank sentence counts counties with a smaller fall, among peaks of 10 or more", () => {
  const counties = {
    "42029": { f: 1998, c: [100, 40], k: 3, ky: 0 }, // fall 60
    a: { f: 1998, c: [100, 90], k: 1, ky: 0 }, // 10
    b: { f: 1998, c: [100, 20], k: 4, ky: 0 }, // 80
    c: { f: 1998, c: [100, 100], k: 0, ky: 0 }, // 0
    d: { f: 1998, c: [5, 1], k: null, ky: null }, // too few, left out
  };
  const s = summary({ fips: "42029", slug: "book-stores", meta: fake, typeData: typeOf(counties) });
  assert.match(s.headline, /peaked in 1998 or earlier at 100\. In 2023 there were 40, 60% fewer\./);
  assert.equal(s.rank, "That fall is larger than in 50% of counties with at least 10 at their peak.");
});

test("keyFigures labels for a late first year", () => {
  const d = derive(2003, [50, 40, ...Array(19).fill(30), 25]);
  const f = keyFigures(2003, d, 2023);
  assert.deepEqual(f.map((x) => x.label), ["Peak year", "Peak", "2023", "Change from peak", "Since 2003"]);
  assert.deepEqual(f.map((x) => x.value), ["2003", "50", "25", "50% fewer", "50% fewer"]);
  const g = keyFigures(1998, derive(1998, [14, ...Array(24).fill(12), 10]), 2023);
  assert.equal(g[4].label, "Since 1998");
  assert.equal(g[4].value, "29% fewer");
});

test("keyFigures for fewer than 3, at peak, growth and nothing", () => {
  const nul = keyFigures(1998, derive(1998, [40, ...Array(24).fill(5), null]), 2023);
  assert.equal(nul[2].value, "Fewer than 3");
  assert.equal(nul[3].value, "At least 95% fewer");
  const up = keyFigures(1998, derive(1998, [10, 20, 30]), 2023);
  assert.equal(up[3].value, "At peak");
  assert.equal(up[4].value, "200% more");
  const zero = keyFigures(1998, derive(1998, Array(26).fill(0)), 2023);
  assert.deepEqual(zero.map((x) => x.value), ["None", "0", "0", "Not applicable", "Not applicable"]);
  for (const f of [...nul, ...up, ...zero]) assert.doesNotMatch(f.value, /NaN|null|undefined|Infinity/);
});

test("typeRows lists all 13 types in spec order", () => {
  const rows = typeRows("42029", fake, allTypes);
  assert.deepEqual(rows.map((r) => r.slug), slugs);
  assert.equal(rows.length, 13);
  const books = rows.find((r) => r.slug === "book-stores");
  assert.equal(books.label, "Book stores");
  assert.equal(books.peak, "16");
  assert.equal(books.latest, "10");
  assert.equal(books.peakPhrase, "2006");
  assert.equal(books.change, "38% fewer");
  for (const r of rows) for (const v of Object.values(r)) assert.doesNotMatch(String(v), /NaN|null|undefined/);
});

test("typeRows for a county with nothing and for a missing type", () => {
  const rows = typeRows("48301", fake, { "book-stores": typeOf({ "48301": { f: 1998, c: Array(26).fill(0) } }) });
  const books = rows.find((r) => r.slug === "book-stores");
  assert.equal(books.peakPhrase, "None");
  assert.equal(books.change, "Not applicable");
  const other = rows.find((r) => r.slug === "restaurants");
  assert.equal(other.peakPhrase, "Not available");
});

test("typeRows shows a late first year", () => {
  const rows = typeRows("08014", fake, { "book-stores": typeOf({ "08014": { f: 2002, c: [9, ...Array(22).fill(5)] } }) });
  assert.equal(rows.find((r) => r.slug === "book-stores").peakPhrase, "2002, first year");
});

test("chartNotes merges the type's code note with the 2017 small-cell note", () => {
  const n = chartNotes(meta, "video-rental-stores");
  assert.equal(n.length, 1);
  assert.equal(n[0].year, 2017);
  assert.match(n[0].note, /532282/);
  assert.match(n[0].note, /From 2017, counts under 3 are not published by county\./);
  const r = chartNotes(meta, "restaurants");
  assert.deepEqual(r.map((x) => x.year), [2012, 2017]);
});

test("countySeries pads the years before the first year", () => {
  const v = countySeries(YEARS, 2002, [1, 2, 3]);
  assert.equal(v.length, 26);
  assert.deepEqual(v.slice(0, 4), [null, null, null, null]);
  assert.deepEqual(v.slice(4, 7), [1, 2, 3]);
});

test("indexedSeries is value over own peak times 100, with gaps kept", () => {
  assert.deepEqual(indexedSeries([10, 20, null, 5]), [50, 100, null, 25]);
  assert.deepEqual(indexedSeries([0, 0]), [null, null]);
  assert.deepEqual(indexedSeries([null, null]), [null, null]);
});

test("rankValues keeps counties with a peak of 10 or more", () => {
  const m = rankValues({ counties: { a: { f: 1998, c: [100, 50] }, b: { f: 1998, c: [9, 0] }, c: { f: 1998, c: [20, null] } } }, 10);
  assert.deepEqual([...m.entries()], [["a", 50], ["c", 90]]);
});

test("stripDomain runs 0 to 100", () => {
  assert.deepEqual(stripDomain(), [0, 100]);
});

test("real data: Chester book stores, 14 in 1998, a peak of 16 in 2006 and 10 in 2023", () => {
  const s = summary({ fips: "42029", slug: "book-stores", meta, typeData: allTypes["book-stores"] });
  assert.match(s.headline, /^Book stores in Chester County, PA peaked in 2006 at 16\. In 2023 there were 10, 38% fewer\.$/);
  const c = allTypes["book-stores"].counties["42029"];
  assert.equal(c.c[0], 14);
  assert.equal(c.c[25], 10);
  assert.match(s.rank, /^That fall is larger than in \d+% of counties with at least 10 at their peak\.$/);
});
