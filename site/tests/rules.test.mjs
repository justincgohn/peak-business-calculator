import { test } from "node:test";
import assert from "node:assert/strict";
import { derive } from "../js/measure.js";
import { peakPhrase, nationalLede, countyHeadline, rankSentence, notAvailable } from "../js/rules.js";

const YEARS = Array.from({ length: 26 }, (_, i) => 1998 + i);
const series = (peakAt, peak, last) => YEARS.map((y, i) => (i === peakAt ? peak : i === 25 ? last : Math.round(peak * 0.8)));

test("peakPhrase: mid-period, first year 1998, late first year", () => {
  assert.equal(peakPhrase(1998, 2009), "in 2009");
  assert.equal(peakPhrase(1998, 1998), "in 1998 or earlier");
  assert.equal(peakPhrase(2003, 2003), "in 2003, its first year in the data");
  assert.equal(peakPhrase(2003, 2008), "in 2008");
});

test("nationalLede for a mid-period peak", () => {
  const counts = series(11, 99_000, 79_000);
  assert.equal(
    nationalLede("Bank and credit union branches", YEARS, counts, 71),
    "Bank and credit union branches in the U.S. peaked in 2009 at about 99,000. In 2023 there were about 79,000, 20% fewer. In 71% of counties with at least 10 at their peak, the count is below it.",
  );
});

test("nationalLede still at peak", () => {
  const counts = series(25, 690_000, 690_000);
  assert.equal(nationalLede("Restaurants", YEARS, counts, 40), "Restaurants in the U.S. are still at their peak: about 690,000 in 2023.");
});

test("nationalLede leaves out the share when there is none, and ignores zero and null", () => {
  const counts = series(11, 99_000, 79_000);
  counts[0] = 0;
  counts[1] = null;
  const text = nationalLede("Gas stations", YEARS, counts, null);
  assert.ok(text.endsWith("20% fewer."), text);
  assert.equal(nationalLede("Gas stations", YEARS, [], 5), "Figures for Gas stations are not available.");
});

test("nationalLede: a peak in 1998 reads 1998 or earlier", () => {
  const counts = series(0, 12_151, 5_629);
  assert.match(nationalLede("Book stores", YEARS, counts, 90), /peaked in 1998 or earlier at about 12,000\./);
});

test("countyHeadline: fall, at peak, fewer than 3, too few, zero, late first year", () => {
  const book = derive(1998, [52, ...Array(24).fill(40), 21]);
  assert.equal(
    countyHeadline("Book stores", "Chester County, PA", 1998, book),
    "Book stores in Chester County, PA peaked in 1998 or earlier at 52. In 2023 there were 21, 60% fewer.",
  );
  const atPeak = derive(1998, [20, ...Array(24).fill(25), 31]);
  assert.equal(countyHeadline("Book stores", "Chester County, PA", 1998, atPeak), "Book stores in Chester County, PA are still at their peak: 31 in 2023.");
  const nul = derive(2017, [40, 20, 10, 5, 3, 3, null]);
  assert.equal(
    countyHeadline("Video rental stores", "Chester County, PA", 2017, nul),
    "Video rental stores in Chester County, PA peaked in 2017, its first year in the data, at 40. In 2023 there were fewer than 3, at least 95% fewer.",
  );
  const few = derive(1998, [4, 3, 2, 1]);
  assert.equal(
    countyHeadline("Book stores", "Loving County, TX", 1998, few),
    "Book stores in Loving County, TX never had more than 4 in a year. The counts here are too small to call a peak.",
  );
  const zero = derive(1998, Array(26).fill(0));
  assert.equal(countyHeadline("Book stores", "Kalawao County, HI", 1998, zero), "No establishments of this kind were counted here from 1998 to 2023.");
  const late = derive(2002, [30, 28, 20]);
  assert.match(countyHeadline("Book stores", "Broomfield County, CO", 2002, late), /peaked in 2002, its first year in the data, at 30\./);
});

test("countyHeadline never writes NaN, null or 0% fewer", () => {
  const near = derive(1998, [1000, ...Array(24).fill(900), 999]);
  const text = countyHeadline("Pharmacies", "X County, PA", 1998, near);
  assert.match(text, /less than 1% fewer/);
  assert.doesNotMatch(text, /NaN|null|undefined|0% fewer/);
});

test("rankSentence", () => {
  assert.equal(rankSentence(64), "That fall is larger than in 64% of counties with at least 10 at their peak.");
  assert.equal(rankSentence(null), "");
});

test("notAvailable gives a reason for each kind", () => {
  assert.equal(notAvailable("connecticut"), "Connecticut changed its county units in 2022. Two years cannot show a peak.");
  assert.match(notAvailable("short_series"), /fewer than 10 years/);
  assert.doesNotMatch(notAvailable("short_series") + notAvailable("other"), /undefined|null|—/);
});
