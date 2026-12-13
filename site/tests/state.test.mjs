import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as state from "../js/state.js";

const META = JSON.parse(readFileSync(new URL("../data/meta.json", import.meta.url), "utf8"));
const DEFAULT = META.types[0].slug;

test("the default type is the first in meta", () => {
  assert.equal(DEFAULT, "bank-branches");
  assert.deepEqual(state.parse("", META), { type: DEFAULT, county: null, view: "decline" });
});

test("parse reads a type, a county and a view", () => {
  assert.deepEqual(state.parse("?type=book-stores&county=42029&view=year", META), { type: "book-stores", county: "42029", view: "year" });
});

test("parse falls back on unknown type, unknown county and bad view", () => {
  assert.deepEqual(state.parse("?type=nope&county=99999&view=sideways", META), { type: DEFAULT, county: null, view: "decline" });
  assert.equal(state.parse("?county=toString", META).county, null);
  assert.equal(state.parse("?type=constructor", META).type, DEFAULT);
  assert.equal(state.parse("?county=", META).county, null);
});

test("parse keeps a county that is not available so the detail can say why", () => {
  const fips = Object.keys(META.not_available)[0];
  assert.ok(META.names[fips]);
  assert.equal(state.parse(`?county=${fips}`, META).county, fips);
});

test("toSearch leaves defaults out", () => {
  assert.equal(state.toSearch({ type: DEFAULT, county: null, view: "decline" }, META), "");
  assert.equal(state.toSearch({ type: "book-stores", county: null, view: "decline" }, META), "?type=book-stores");
  assert.equal(state.toSearch({ type: DEFAULT, county: "42029", view: "year" }, META), "?county=42029&view=year");
});

test("toSearch round-trips through parse", () => {
  for (const v of [
    { type: "book-stores", county: "42029", view: "year" },
    { type: DEFAULT, county: "04013", view: "decline" },
    { type: "restaurants", county: null, view: "year" },
  ]) assert.deepEqual(state.parse(state.toSearch(v, META), META), v);
});

test("urlFor joins the path and the query", () => {
  assert.equal(state.urlFor({ pathname: "/x/" }, ""), "/x/");
  assert.equal(state.urlFor({ pathname: "/x/" }, "?a=1"), "/x/?a=1");
});
