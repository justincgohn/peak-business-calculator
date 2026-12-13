import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, find, normalize, labelFor } from "../js/search.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const META = read("../data/meta.json");
const ALIASES = read("../data/aliases.json");

const FAKE = {
  "36061": ["New York County", "NY"],
  "36047": ["Kings County", "NY"],
  "11001": ["District of Columbia", "DC"],
  "01129": ["Washington County", "AL"],
  "41067": ["Washington County", "OR"],
  "35013": ["Doña Ana County", "NM"],
  "99001": ["East Washington County", "ZZ"],
};
const FAKE_ALIASES = { manhattan: "36061", brooklyn: "36047", dc: "11001", "washington dc": "11001" };

test("normalize drops case, accents and punctuation", () => {
  assert.equal(normalize("Doña Ana County, NM"), "dona ana county nm");
  assert.equal(normalize("D.C."), "d c");
});

test("labelFor writes the county with its state", () => {
  assert.equal(labelFor({ name: "New York County", state: "NY" }), "New York County, NY");
  assert.equal(labelFor(null), "");
});

test("prefix beats inside, then label A to Z", () => {
  const index = buildIndex(FAKE, FAKE_ALIASES);
  assert.deepEqual(find(index, "washington").map((r) => r.fips), ["11001", "01129", "41067", "99001"]);
});

test("a county is listed once; accents and empty queries", () => {
  const index = buildIndex(FAKE, FAKE_ALIASES);
  const got = find(index, "d");
  assert.equal(new Set(got.map((r) => r.fips)).size, got.length);
  assert.deepEqual(find(index, "DOÑA").map((r) => r.fips), ["35013"]);
  assert.deepEqual(find(index, ""), []);
});

test("search over the Peak county set finds aliases and keeps all matches", () => {
  const index = buildIndex(META.names, ALIASES);
  assert.equal(find(index, "manhattan")[0].fips, "36061");
  assert.equal(find(index, "dc")[0].fips, "11001");
  assert.equal(find(index, "chester county, pa")[0].fips, "42029");
  const wash = find(index, "washington", 60);
  const counties = wash.filter((r) => /^Washington County, [A-Z]{2}$/.test(r.label));
  assert.ok(counties.length >= 30, `got ${counties.length} Washington Counties`);
  assert.equal(new Set(counties.map((r) => r.label)).size, counties.length);
});
