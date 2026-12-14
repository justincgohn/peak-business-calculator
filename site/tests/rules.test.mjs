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
    countyHeadline("Book stores", "Chester County, PA", 1998, book, 2023),
    "Book stores in Chester County, PA peaked in 1998 or earlier at 52. In 2023 there were 21, 60% fewer.",
  );
  const atPeak = derive(1998, [20, ...Array(24).fill(25), 31]);
  assert.equal(countyHeadline("Book stores", "Chester County, PA", 1998, atPeak, 2023), "Book stores in Chester County, PA are still at their peak: 31 in 2023.");
  const nul = derive(2017, [40, 20, 10, 5, 3, 3, null]);
  assert.equal(
    countyHeadline("Video rental stores", "Chester County, PA", 2017, nul, 2023),
    "Video rental stores in Chester County, PA peaked in 2017, its first year in the data, at 40. In 2023 there were fewer than 3, at least 95% fewer.",
  );
  const few = derive(1998, [4, 3, 2, 1]);
  assert.equal(
    countyHeadline("Book stores", "Loving County, TX", 1998, few, 2023),
    "Book stores in Loving County, TX never had more than 4 in a year. The counts here are too small to call a peak.",
  );
  const zeros = Array(26).fill(0);
  assert.equal(countyHeadline("Book stores", "Kalawao County, HI", 1998, derive(1998, zeros), 2023, zeros), "No establishments of this kind were counted here from 1998 to 2023.");
  const late = derive(2002, [30, 28, 20]);
  assert.match(countyHeadline("Book stores", "Broomfield County, CO", 2002, late, 2023), /peaked in 2002, its first year in the data, at 30\./);
});

test("countyHeadline never writes NaN, null or 0% fewer", () => {
  const near = derive(1998, [1000, ...Array(24).fill(900), 999]);
  const text = countyHeadline("Pharmacies", "X County, PA", 1998, near, 2023);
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

test("countyHeadline: a zero county with fewer than 3 from 2017", () => {
  const c = [...Array(19).fill(0), ...Array(7).fill(null)];
  assert.equal(
    countyHeadline("Book stores", "Kalawao County, HI", 1998, derive(1998, c), 2023, c),
    "No establishments of this kind were counted here from 1998 to 2016. From 2017 the count is fewer than 3 each year.",
  );
  const late = [0, 0, 0, null, null];
  assert.equal(
    countyHeadline("Book stores", "X County, PA", 2014, derive(2014, [0, 0, 0, null, null]), 2018, late),
    "No establishments of this kind were counted here from 2014 to 2016. From 2017 the count is fewer than 3 each year.",
  );
  const after = Array(5).fill(null);
  assert.equal(
    countyHeadline("Book stores", "X County, PA", 2019, derive(2019, after), 2023, after),
    "From 2019 the count of establishments of this kind is fewer than 3 each year.",
  );
  const mixed = [0, null, 0, null];
  assert.equal(
    countyHeadline("Book stores", "X County, PA", 2020, derive(2020, mixed), 2023, mixed),
    "Fewer than 3 establishments of this kind were counted here in each year from 2020 to 2023.",
  );
});

test("countyHeadline: matching an earlier peak is back at its peak", () => {
  const back = derive(1998, [20, 31, ...Array(23).fill(25), 31]);
  assert.equal(
    countyHeadline("Book stores", "Chester County, PA", 1998, back, 2023),
    "Book stores in Chester County, PA are back at their peak of 31, first reached in 1999.",
  );
  const backFirst = derive(1998, [31, ...Array(24).fill(25), 31]);
  assert.equal(
    countyHeadline("Book stores", "Chester County, PA", 1998, backFirst, 2023),
    "Book stores in Chester County, PA are back at their peak of 31, first reached in 1998 or earlier.",
  );
});

test("nationalLede: matching an earlier peak is back at its peak", () => {
  const counts = YEARS.map((y, i) => (i === 10 || i === 25 ? 700_000 : 650_000));
  assert.equal(nationalLede("Restaurants", YEARS, counts, 40), "Restaurants in the U.S. are back at their peak of about 700,000, first reached in 2008.");
});

test("countyHeadline takes the last year from its caller", () => {
  const d = derive(1998, [52, 21]);
  assert.match(countyHeadline("Book stores", "X County, PA", 1998, d, 2024), /In 2024 there were 21/);
});
