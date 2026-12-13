// Count over time: one or more lines of establishment counts, 1998 to 2023,
// with the peak marked and labelled. Years with "fewer than 3" (null from
// 2017) are drawn as a band from 0 to 2, marked "fewer than 3". Earlier gaps
// are gaps in the line. Code changes are one-line dashed rules with a note.
// D3 is a global from vendor/. Pure helpers are tested in tests/charts.test.mjs.

import { count } from "../format.js";
import { motionMs, observeResize, countTick, textWidth, chartSvg } from "./common.js";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

// The null years at or after `from`: the years the band covers. With no
// `from`, none.
export function bandYears(years, values, from) {
  if (!isNum(from)) return [];
  return years.filter((y, i) => y >= from && !isNum(values[i]));
}

// Runs of consecutive years, as [[2020, 2021], [2023]].
export function runs(years, all) {
  const out = [];
  for (const y of years) {
    const last = out[out.length - 1];
    if (last && all.indexOf(y) === all.indexOf(last[last.length - 1]) + 1) last.push(y);
    else out.push([y]);
  }
  return out;
}

// {year, value} where the peak marker sits, or null when the year is not in
// the series or has no value.
export function peakMarker(years, values, peakYear) {
  const i = years.indexOf(peakYear);
  if (i < 0 || !isNum(values[i])) return null;
  return { year: peakYear, value: values[i] };
}

// [lo, hi] over every value in the series, taking in zero. [0, 1] when there
// is no value.
export function extentOf(series) {
  let hi = 0;
  let any = false;
  for (const s of series) {
    for (const v of s.values) {
      if (!isNum(v)) continue;
      any = true;
      hi = Math.max(hi, v);
    }
  }
  return any ? [0, hi] : [0, 1];
}

// Split a note into lines no wider than maxPx (11.5 px labels).
export function wrapNote(text, maxPx, px = 11.5) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, px) > maxPx) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * draw(el, {years, series, peakYear, bandFrom, notes, label}, {animate})
 * series: [{label, values}] with values aligned to years, null for missing.
 *   The first series is the subject: it gets the peak marker and the band.
 * peakYear: year of the subject's peak, or null.
 * bandFrom: first year a null means "fewer than 3" (meta.first_suppressed).
 * notes: [{year, note}], each drawn as a dashed rule with its note.
 * label: one sentence for screen readers.
 */
export function draw(el, opts, { animate = true } = {}) {
  if (!opts) return;
  const d3 = globalThis.d3;
  el.__chartOpts = opts;
  observeResize(el, () => {
    if (el.__chartOpts) draw(el, el.__chartOpts, { animate: false });
  });

  const { years, series } = opts;
  const subject = series[0];
  const multi = series.length > 1;
  const width = Math.max(280, Math.floor(el.clientWidth || 640));
  const narrow = width < 520;
  const height = Math.round(Math.max(240, Math.min(340, width * 0.45)));
  const ROW = 14;
  const left = 46;
  const right = multi ? (narrow ? 14 : 110) : 14;
  const plotW = width - left - right;
  const x = d3.scaleLinear().domain([years[0], years[years.length - 1]]).range([0, plotW]);

  const notes = [];
  for (const b of opts.notes || []) {
    if (!years.includes(b.year)) continue;
    const nx = x(b.year);
    const roomLeft = nx - 4 + left;
    const roomRight = plotW - nx - 4 + right;
    const onLeft = roomLeft >= roomRight;
    const lines = wrapNote(b.note, Math.max(90, (onLeft ? roomLeft : roomRight) - 2));
    notes.push({ year: b.year, nx, onLeft, lines });
  }
  const noteLines = notes.reduce((n, d) => n + d.lines.length, 0);
  const margin = { top: 34 + noteLines * ROW, right, bottom: 26, left };
  const plotH = Math.max(120, height - margin.top - margin.bottom);
  const svgH = plotH + margin.top + margin.bottom;

  const [, hi] = extentOf(series);
  const y = d3.scaleLinear().domain([0, hi * 1.06 || 1]).nice(5).range([plotH, 0]);

  el.setAttribute("role", "img");
  if (opts.label) el.setAttribute("aria-label", opts.label);

  const { svg, first } = chartSvg(el, "history", ["grid", "band", "remote", "x axis", "lines", "marker", "ends"]);
  svg.attr("width", width).attr("height", svgH).attr("viewBox", `0 0 ${width} ${svgH}`);
  const g = svg.select("g.plot").attr("transform", `translate(${margin.left},${margin.top})`);
  const ms = animate && !first ? motionMs() : 0;
  const t = svg.transition().duration(ms).ease(d3.easeCubicOut);

  g.select("g.grid")
    .call(d3.axisLeft(y).ticks(Math.max(3, Math.round(plotH / 55))).tickSize(-plotW).tickPadding(6).tickFormat(countTick))
    .call((sel) => sel.select(".domain").remove());

  const every = narrow ? 5 : 3;
  const ticks = years.filter((yr, i) => i % every === 0 || yr === years[years.length - 1]);
  const shown = ticks.filter((yr, i) => !(yr !== years[years.length - 1] && i === ticks.length - 2 && years[years.length - 1] - yr < every));
  g.select("g.x").attr("transform", `translate(0,${plotH})`)
    .call(d3.axisBottom(x).tickValues(shown).tickFormat(String).tickSizeOuter(0).tickPadding(6));
  g.select("g.x").selectAll("text").attr("text-anchor", (d) => (d === shown[shown.length - 1] ? "end" : d === shown[0] ? "start" : "middle"));

  // The "fewer than 3" band: 0 to 2 over each run of null years.
  const bandAll = bandYears(years, subject.values, opts.bandFrom);
  const step = years.length > 1 ? plotW / (years.length - 1) : plotW;
  const bands = runs(bandAll, years).map((r) => ({
    id: r[0],
    x0: Math.max(0, x(r[0]) - step / 2),
    x1: Math.min(plotW, x(r[r.length - 1]) + step / 2),
  }));
  const bandTop = Math.min(y(2), plotH - 6);
  const band = g.select("g.band");
  band.selectAll("rect").data(bands, (d) => d.id).join("rect")
    .attr("class", "history-band").attr("y", bandTop).attr("height", plotH - bandTop)
    .attr("x", (d) => d.x0).attr("width", (d) => Math.max(1, d.x1 - d.x0));
  band.selectAll("text").data(bands.slice(0, 1), (d) => d.id).join("text")
    .attr("class", "note").attr("text-anchor", "middle")
    .attr("x", (d) => Math.min(plotW - 40, Math.max(40, (d.x0 + d.x1) / 2))).attr("y", bandTop - 4)
    .text("fewer than 3");

  let row = -(margin.top - 12);
  const placed = notes.map((d) => {
    const out = { ...d, y: row };
    row += d.lines.length * ROW;
    return out;
  });
  const remote = g.select("g.remote");
  remote.selectAll("line").data(placed, (d) => d.year).join("line")
    .attr("class", "history-remote").attr("x1", (d) => d.nx).attr("x2", (d) => d.nx).attr("y1", 0).attr("y2", plotH);
  const note = remote.selectAll("text").data(placed, (d) => d.year).join("text")
    .attr("class", "note").attr("text-anchor", (d) => (d.onLeft ? "end" : "start")).attr("y", (d) => d.y);
  note.selectAll("tspan").data((d) => d.lines.map((s) => ({ s, d }))).join("tspan")
    .attr("x", ({ d }) => (d.onLeft ? d.nx - 4 : d.nx + 4))
    .attr("dy", (_, k) => (k === 0 ? 0 : "1.15em"))
    .text(({ s }) => s);

  const rows = (s) => years.map((yr, i) => ({ year: yr, v: s.values[i] }));
  const line = d3.line().defined((r) => isNum(r.v)).x((r) => x(r.year)).y((r) => y(r.v));
  g.select("g.lines").selectAll("path").data(series.map((s, k) => ({ k, rows: rows(s) })), (d) => d.k).join("path")
    .attr("class", (d) => `history-line s${d.k}`)
    .transition(t).attr("d", (d) => line(d.rows));

  // A value with no neighbour on either side shows as a dot.
  const lone = [];
  series.forEach((s, k) => {
    s.values.forEach((v, i) => {
      if (isNum(v) && !isNum(s.values[i - 1]) && !isNum(s.values[i + 1])) lone.push({ id: `${k}-${years[i]}`, k, year: years[i], v });
    });
  });
  g.select("g.lines").selectAll("circle").data(lone, (d) => d.id).join("circle")
    .attr("class", (d) => `history-lone s${d.k}`).attr("r", 2.5)
    .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.v));

  // The peak of the subject: a dot and a label above it.
  const pk = opts.peakYear == null ? null : peakMarker(years, subject.values, opts.peakYear);
  const mk = g.select("g.marker");
  const labelText = pk ? `Peak ${pk.year}: ${count(pk.value)}` : "";
  const half = textWidth(labelText) / 2;
  const px = pk ? x(pk.year) : 0;
  mk.selectAll("circle").data(pk ? [pk] : []).join("circle")
    .attr("class", "history-peak").attr("r", 4.5).attr("cx", px).attr("cy", y(pk ? pk.value : 0));
  mk.selectAll("text").data(pk ? [pk] : []).join("text")
    .attr("class", "label-strong").attr("text-anchor", "middle")
    .attr("x", Math.min(plotW + margin.right - half, Math.max(half - margin.left, px)))
    .attr("y", pk ? Math.max(-10, y(pk.value) - 10) : 0)
    .text(labelText);

  // Direct labels at the right end of each line when there is more than one.
  const ends = multi && !narrow
    ? series.map((s, k) => {
        let i = s.values.length - 1;
        while (i >= 0 && !isNum(s.values[i])) i -= 1;
        return i < 0 ? null : { k, label: s.label, y: y(s.values[i]) };
      }).filter(Boolean)
    : [];
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i += 1) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  g.select("g.ends").selectAll("text").data(ends, (d) => d.k).join("text")
    .attr("class", (d) => `label history-end s${d.k}`).attr("x", plotW + 6).attr("y", (d) => d.y + 4).text((d) => d.label);
  if (ms === 0) d3.timerFlush();
}
