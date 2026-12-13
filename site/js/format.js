// Number and date formatting for every page.
// Inputs are finite numbers. Callers decide what to show for missing values.

const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  day: "numeric",
  year: "numeric",
});

// Drop the sign from a value that rounds to zero, so -0.04 never shows as "-0".
function unsigned(text) {
  return /^-0(\.0+)?$/.test(text) ? text.slice(1) : text;
}

// Round half away from zero to a whole number.
function roundHalfAway(x) {
  const r = Math.sign(x) * Math.floor(Math.abs(x) + 0.5);
  return r === 0 ? 0 : r;
}

// A count of establishments for a sentence. Under 1,000 it is exact: "989".
// From 1,000 it is two significant figures with "about": "about 99,000",
// "about 1,400", "about 1.4 million". The size is read after rounding, so
// 999,999 gives "about 1 million". The text already says "about"; callers add
// no second one. Counts are never negative; a sign is dropped.
export function count(n) {
  const size = Math.abs(roundHalfAway(n));
  if (size < 1000) return WHOLE.format(size);
  const digits = Math.floor(Math.log10(size)) + 1;
  const step = 10 ** (digits - 2);
  const rounded = roundHalfAway(size / step) * step;
  if (rounded >= 1_000_000) {
    const m = rounded / 1_000_000;
    const text = m < 10 ? (roundHalfAway(m * 10) / 10).toFixed(1).replace(/\.0$/, "") : String(roundHalfAway(m));
    return `about ${text} million`;
  }
  return `about ${WHOLE.format(rounded)}`;
}

// A percent as a whole number: pct(28.571) is "29%". A value above 0 that
// rounds to 0 is "less than 1%", so a real fall never reads as none.
export function pct(x) {
  if (x > 0 && x < 0.5) return "less than 1%";
  return `${unsigned(String(roundHalfAway(x)))}%`;
}

// An integer with its English ordinal suffix: ordinal(34) is "34th".
export function ordinal(n) {
  const lastTwo = Math.abs(n) % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[Math.abs(n) % 10] ?? "th";
  return `${n}${suffix}`;
}

// An ISO date written out: longDate("2026-12-13") is "December 13, 2026".
export function longDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new RangeError(`Expected YYYY-MM-DD, got ${iso}`);
  return LONG_DATE.format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}
