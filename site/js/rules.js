// Rule-written sentences. Every number in a sentence comes from measure.js
// through format.js, so a sentence and the figures beside it always agree.
//
// Rules:
//   A peak in the first year of a series that starts in 1998 reads "in 1998
//   or earlier". A peak in the first year of a later series reads "in 2003,
//   its first year in the data". Any other peak reads "in 2009".
//   A fall is written by format.pct. A fall that rounds to 0 but is above 0
//   is "less than 1%". A series at its peak never reads "0% fewer".
//   When the latest count is "fewer than 3" the fall is a lower bound and the
//   sentence says "at least".
//   A series with a peak of 0 has no peak year. A peak under 10 is too few to call.
//   A series whose latest count equals its peak reads "still at its peak" only
//   when the peak year is the last year. When the peak was first reached
//   earlier it reads "back at its peak of 31, first reached in 2009".
//   A county with no establishments says which years were 0 and which were
//   "fewer than 3" (from 2017).

import * as format from "./format.js";
import { TOO_FEW } from "./measure.js";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

const FIRST_YEAR = 1998;
const MIN_YEARS = 10;

// "in 2009", "in 1998 or earlier", "in 2003, its first year in the data".
export function peakPhrase(first, peakYear) {
  if (peakYear === first) {
    return first <= FIRST_YEAR ? `in ${peakYear} or earlier` : `in ${peakYear}, its first year in the data`;
  }
  return `in ${peakYear}`;
}

// The phrase followed by " at 52": a phrase that ends in a clause gets a comma.
const closed = (phrase) => (phrase.endsWith("data") ? `${phrase},` : phrase);

// The national lede. `years` and `counts` run side by side; a zero or null
// count is missing. `share` is a whole percent: the share of counties with at
// least 10 at their peak whose latest count is below it, or null.
export function nationalLede(label, years, counts, share) {
  let peak = 0;
  let peakYear = null;
  let latest = null;
  let latestYear = null;
  let first = null;
  counts.forEach((v, i) => {
    if (!isNum(v) || v <= 0) return;
    if (first === null) first = years[i];
    if (v > peak) {
      peak = v;
      peakYear = years[i];
    }
    latest = v;
    latestYear = years[i];
  });
  if (peakYear === null) return `Figures for ${label} are not available.`;
  if (latest >= peak) {
    if (peakYear === latestYear) return `${label} in the U.S. are still at their peak: ${format.count(latest)} in ${latestYear}.`;
    return `${label} in the U.S. are back at their peak of ${format.count(peak)}, first reached ${peakPhrase(first, peakYear)}.`;
  }
  const fall = ((peak - latest) * 100) / peak;
  const parts = [
    `${label} in the U.S. peaked ${closed(peakPhrase(first, peakYear))} at ${format.count(peak)}.`,
    `In ${latestYear} there were ${format.count(latest)}, ${format.pct(fall)} fewer.`,
  ];
  if (isNum(share)) parts.push(`In ${format.pct(share)} of counties with at least ${TOO_FEW} at their peak, the count is below it.`);
  return parts.join(" ");
}

// A county with a peak of 0: every count is 0 or null ("fewer than 3").
// `c` is the series from `first` to `through`.
function zeroSentence(first, through, c) {
  const firstNull = c.findIndex((v) => v === null);
  if (firstNull < 0) return `No establishments of this kind were counted here from ${first} to ${through}.`;
  const nullsToEnd = c.slice(firstNull).every((v) => v === null);
  if (!nullsToEnd) return `Fewer than 3 establishments of this kind were counted here in each year from ${first} to ${through}.`;
  const from = first + firstNull;
  if (firstNull === 0) return `From ${from} the count of establishments of this kind is fewer than 3 each year.`;
  return `No establishments of this kind were counted here from ${first} to ${from - 1}. From ${from} the count is fewer than 3 each year.`;
}

// The first sentence of a county's detail. `first` is the county's first year,
// `d` the result of derive(), `through` the last year (meta.data_through) and
// `c` the counts that `d` came from.
export function countyHeadline(label, place, first, d, through, c = []) {
  if (!d || d.peak === 0 || !isNum(d.peak)) return zeroSentence(first, through, c || []);
  if (d.tooFew) return `${label} in ${place} never had more than ${d.peak} in a year. The counts here are too small to call a peak.`;
  if (d.fall <= 0) {
    if (d.peakYear === through) return `${label} in ${place} are still at their peak: ${format.count(d.latest)} in ${through}.`;
    return `${label} in ${place} are back at their peak of ${format.count(d.peak)}, first reached ${peakPhrase(first, d.peakYear)}.`;
  }
  const there = d.latest === 1 ? "was" : "were";
  const latest = d.latest === null ? "fewer than 3" : format.count(d.latest);
  const fewer = `${d.atLeast ? "at least " : ""}${format.pct(d.fall)} fewer`;
  return `${label} in ${place} peaked ${closed(peakPhrase(first, d.peakYear))} at ${format.count(d.peak)}. In ${through} there ${there} ${latest}, ${fewer}.`;
}

// The rank sentence. pct is a whole percent from measure.rank(), or null.
export function rankSentence(pct) {
  if (!isNum(pct)) return "";
  return `That fall is larger than in ${format.pct(pct)} of counties with at least ${TOO_FEW} at their peak.`;
}

// Why a county has no figures. `reason` is a value of meta.not_available.
export function notAvailable(reason) {
  if (reason === "connecticut") return "Connecticut changed its county units in 2022. Two years cannot show a peak.";
  if (reason === "short_series") return `This area has fewer than ${MIN_YEARS} years of figures. That is too few to show a peak.`;
  return "Figures are not available for this county.";
}
