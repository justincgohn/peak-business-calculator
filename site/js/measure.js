// The measure: peak, fall from the peak, and the two map classes.
//
// Mirrors pipeline/pbc/measure.py. Both are tested against
// shared/measure-cases.json, so a change to one rule must change both.
//
// A series runs from a county's first year to the last year (meta.data_through). `null` means "fewer than
// 3" (published from 2017 on).
//
//   peak, peakYear   highest published count, earliest year on a tie
//   latest           the last value, null when fewer than 3
//   latestFloor      latest, or 2 when it is null
//   fall             (peak - latestFloor) * 100 / peak, null when peak is 0
//   atLeast          latest is null, so the fall is a lower bound
//   tooFew           peak under 10
//   changeFirst      change from the first year, null when it started at 0
//
// No function here returns NaN, Infinity or undefined.

export const DECLINE_LABELS = ["At its peak", "Near peak", "Down 10 to 25%", "Down 25 to 50%", "Down over 50%"];
// The peak-year class labels. The last one ends at `through`, meta.data_through.
export function yearLabels(through) {
  return ["1998 or earlier", "1999 to 2005", "2006 to 2011", "2012 to 2017", `2018 to ${through}`];
}

// The same values as meta.json "classes", "too_few" and "list_floor"; a test
// checks they agree.
export const DECLINE_CUTS = [0, 10, 25, 50];
export const YEAR_CUTS = [1998, 2005, 2011, 2017];
export const TOO_FEW = 10;
export const LIST_FLOOR = 25;

// What a "fewer than 3" count is taken to be when a fall is computed.
export const NULL_FLOOR = 2;

// Peak, latest and fall for one series. `first` is the first year and `c` the
// counts from then on.
export function derive(first, c) {
  let peak = 0;
  let peakYear = null;
  c.forEach((v, i) => {
    if (v !== null && v !== undefined && v > peak) {
      // Strict: a tie keeps the earliest year.
      peak = v;
      peakYear = first + i;
    }
  });
  const last = c.length ? c[c.length - 1] : null;
  const latest = last === undefined ? null : last;
  const latestFloor = latest === null ? NULL_FLOOR : latest;
  const atLeast = latest === null;
  // Whole-number arithmetic first, so a boundary like 25 stays exactly 25.
  const fall = peak > 0 ? ((peak - latestFloor) * 100) / peak : null;
  const start = c.length ? c[0] : null;
  const changeFirst = start ? ((latestFloor - start) * 100) / start : null;
  return { peakYear, peak, latest, latestFloor, fall, atLeast, tooFew: peak < TOO_FEW, changeFirst };
}

// Both class functions take the derive result, never a bare number, so the
// too-few rule cannot be skipped: a series with too few to call has no class.
function needDerived(d, key) {
  if (d === null || typeof d !== "object" || typeof d.tooFew !== "boolean" || !(key in d)) {
    throw new TypeError("Pass the result of derive()");
  }
}

// Decline class 0 to 4 (DECLINE_LABELS) from the fall. A value on a cut goes
// to the class nearer 0. Null when there are too few to call.
export function declineClass(d, cuts = DECLINE_CUTS) {
  needDerived(d, "fall");
  if (d.tooFew || d.fall === null) return null;
  for (let i = 0; i < cuts.length; i += 1) {
    if (d.fall <= cuts[i]) return i;
  }
  return cuts.length;
}

// Peak-year class 0 to 4 (yearLabels). A value on a cut goes to the earlier
// class. Null when there are too few to call.
export function yearClass(d, cuts = YEAR_CUTS) {
  needDerived(d, "peakYear");
  if (d.tooFew || d.peakYear === null) return null;
  for (let i = 0; i < cuts.length; i += 1) {
    if (d.peakYear <= cuts[i]) return i;
  }
  return cuts.length;
}

// The share of counties whose fall is smaller than this one, as a whole
// percent: {pct: 64}. `falls` are the falls of the counties in the ranking.
// Null when there is nothing to compare.
export function rank(fall, falls) {
  if (fall === null || fall === undefined || !falls || !falls.length) return null;
  const smaller = falls.filter((f) => f < fall).length;
  return { pct: Math.floor((smaller * 100) / falls.length + 0.5) };
}
