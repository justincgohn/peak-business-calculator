// County and U.S. on one scale: each count divided by its own peak, times 100.
// The line chart does the drawing; this file turns counts into index values
// and short labels. A year with no published count stays a gap.
// D3 is a global from vendor/. Pure helpers are tested in tests/detail.test.mjs.

import * as lineChart from "./history.js";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

// Each value over the series' own peak times 100. Null stays null. A series
// with no count above 0 has no index, so every value is null.
export function indexedSeries(values) {
  let peak = 0;
  for (const v of values) if (isNum(v) && v > peak) peak = v;
  return values.map((v) => (peak > 0 && isNum(v) ? (v * 100) / peak : null));
}

// A name short enough for the label at the end of a line.
export function shortLabel(text, max = 14) {
  const s = String(text);
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

/**
 * draw(el, {years, county: {label, values}, national: {label, values}, notes, label})
 * values are counts aligned to years; null for no count.
 */
export function draw(el, opts, flags) {
  const series = [
    { label: shortLabel(opts.county.label), values: indexedSeries(opts.county.values) },
    { label: opts.national.label, values: indexedSeries(opts.national.values) },
  ];
  lineChart.draw(el, { years: opts.years, series, peakYear: null, bandFrom: null, notes: opts.notes || [], label: opts.label }, flags);
}
