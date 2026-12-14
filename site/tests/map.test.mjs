import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as map from "../js/map.js";

const meta = JSON.parse(readFileSync(new URL("../data/meta.json", import.meta.url), "utf8"));
const NAMES = { ...meta.names, "00001": ["Test County", "PA"] };
const M = { ...meta, names: NAMES };

const classed = { f: 1998, c: [14, 14, 12, 10, 10], k: 3, ky: 0 };
const tooFew = { f: 1998, c: [4, 3, 2], k: null, ky: null };
const nullLatest = { f: 2010, c: [10, 20, 18, 12, 6, null, null], k: 4, ky: 0 };
const lateFirst = { f: 2003, c: [30, 20, 10], k: 3, ky: 1 };
const atPeak = { f: 2019, c: [10, 12, 15], k: 0, ky: 4 };

test("fillClass: classed county in both views", () => {
  // fall (14-10)/14 = 28.6, peak 1998
  assert.equal(map.fillClass(classed, "decline", M), "c3");
  assert.equal(map.fillClass(classed, "year", M), "c0");
  assert.equal(map.fillClass(atPeak, "decline", M), "c0");
  assert.equal(map.fillClass(atPeak, "year", M), "c4");
});

test("fillClass: too few to call and not available", () => {
  assert.equal(map.fillClass(tooFew, "decline", M), "few");
  assert.equal(map.fillClass(tooFew, "year", M), "few");
  assert.equal(map.fillClass(undefined, "decline", M), "na");
  assert.equal(map.fillClass(null, "year", M), "na");
});

test("fillClass: fewer than 3 latest uses the lower bound", () => {
  // peak 20, floor 2, fall 90
  assert.equal(map.fillClass(nullLatest, "decline", M), "c4");
});

test("hoverText: classed county", () => {
  const t = map.hoverText("42029", classed, M, "Book stores");
  assert.equal(t, "Chester County, PA. Peak 1998 or earlier: 14. 2023: 10. Down 29%.");
});

test("hoverText: peak in a middle year", () => {
  const e = { f: 1998, c: [5, 14, 12, 10], k: 3, ky: 0 };
  const t = map.hoverText("42029", e, M, "Book stores");
  assert.equal(t, "Chester County, PA. Peak 1999: 14. 2023: 10. Down 29%.");
});

test("hoverText: fewer than 3 in 2023 says at least", () => {
  const t = map.hoverText("42029", nullLatest, M, "Video rental stores");
  assert.equal(t, "Chester County, PA. Peak 2011: 20. 2023: fewer than 3. Down at least 90%.");
});

test("hoverText: late first year", () => {
  const e = { f: 2003, c: [30, 20, 10], k: 3, ky: 1 };
  const t = map.hoverText("42029", e, M, "Book stores");
  assert.equal(t, "Chester County, PA. Peak 2003, first year in the data: 30. 2023: 10. Down 67%.");
  assert.equal(lateFirst.f, 2003);
});

test("hoverText: at its peak and small fall", () => {
  assert.match(map.hoverText("42029", atPeak, M, "x"), /At its peak\.$/);
  const e = { f: 1998, c: [300, 299], k: 1, ky: 0 };
  assert.match(map.hoverText("42029", e, M, "x"), /Down less than 1%\.$/);
});

test("hoverText: too few to call names it, with the peak", () => {
  const t = map.hoverText("42029", tooFew, M, "Book stores");
  assert.equal(t, "Chester County, PA. Too few to call: peak of 4.");
  assert.equal(map.hoverText("42029", { f: 1998, c: [0, 0], k: null, ky: null }, M, "x"), "Chester County, PA. Too few to call: peak of 0.");
});

test("hoverText: not available", () => {
  assert.equal(map.hoverText("42029", undefined, M, "Book stores"), "Chester County, PA. Not available.");
  assert.equal(map.hoverText("99999", undefined, M, "x"), "Not available.");
});

test("hoverText: large counts use the house count format", () => {
  const e = { f: 1998, c: [1377, 989], k: 3, ky: 0 };
  assert.equal(map.hoverText("42029", e, M, "x"), "Chester County, PA. Peak 1998 or earlier: about 1,400. 2023: 989. Down 28%.");
});

test("scaleEntries lists five classes, too few and not available", () => {
  for (const view of ["decline", "year"]) {
    const s = map.scaleEntries(view, M);
    assert.equal(s.length, 7);
    assert.equal(s[5].label, "Too few to call");
    assert.equal(s[5].cls, "few");
    assert.equal(s[6].label, "Not available");
    assert.equal(s[6].cls, "na");
  }
  assert.equal(map.scaleEntries("decline", M)[0].label, "At its peak");
  assert.equal(map.scaleEntries("year", M)[0].label, "1998 or earlier");
  assert.equal(map.scaleEntries("year", M)[4].label, `2018 to ${meta.data_through}`);
  assert.equal(map.scaleEntries("year", { ...M, data_through: 2024 })[4].label, "2018 to 2024");
});

test("fillStyle maps a class to the right css class", () => {
  assert.equal(map.cssClass("c2", "decline"), "cls-d2");
  assert.equal(map.cssClass("c2", "year"), "cls-y2");
  assert.equal(map.cssClass("few", "year"), "cls-few");
  assert.equal(map.cssClass("na", "year"), "na");
});

test("scaleTitleFor takes the last year from meta", () => {
  assert.equal(map.scaleTitleFor("decline", { data_through: 2024 }), "How far below its peak, 2024 against the highest year");
  assert.equal(map.scaleTitleFor("year", M), "Year of the peak");
});
