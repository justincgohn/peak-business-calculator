// Where it ranks: every county with a peak of 10 or more as a dot on one line
// of fall from the peak, 0% (at its peak) at the left to 100% at the right,
// with this county marked and labelled. Dots are spread up and down by a fixed
// rule so a redraw never moves them.
// D3 is a global from vendor/. Pure helpers are tested in tests/detail.test.mjs.

import { derive, TOO_FEW } from "../measure.js";
import { motionMs, observeResize, textWidth, chartSvg } from "./common.js";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

// Map of fips -> fall from the peak, in percent, for every county whose peak
// is `floor` or more. typeData: {counties: {fips: {f, c}}}.
export function rankValues(typeData, floor = TOO_FEW) {
  const out = new Map();
  for (const [fips, c] of Object.entries((typeData && typeData.counties) || {})) {
    const d = derive(c.f, c.c);
    if (d.fall === null || d.peak < floor) continue;
    out.set(fips, d.fall);
  }
  return out;
}

// The strip always runs from 0% to 100%.
export function stripDomain() {
  return [0, 100];
}

const pctTick = (v) => `${v}%`;

const GOLDEN = 0.6180339887;

/**
 * draw(el, {values: Map, key, text, label})
 * values: fips -> fall. key: this county. text: its label on the chart.
 */
export function draw(el, opts, { animate = true } = {}) {
  if (!opts) return;
  const d3 = globalThis.d3;
  el.__chartOpts = opts;
  observeResize(el, () => {
    if (el.__chartOpts) draw(el, el.__chartOpts, { animate: false });
  });

  const { values, key, text } = opts;
  const subject = values.get(key);
  const width = Math.max(280, Math.floor(el.clientWidth || 640));
  const narrow = width < 520;
  const margin = { top: 34, right: 14, bottom: 40, left: 14 };
  const band = narrow ? 56 : 64;
  const height = margin.top + band + margin.bottom;
  const plotW = width - margin.left - margin.right;
  const [lo, hi] = stripDomain();
  const x = d3.scaleLinear().domain([lo, hi]).range([0, plotW]);

  el.setAttribute("role", "img");
  if (opts.label) el.setAttribute("aria-label", opts.label);

  const { svg, first } = chartSvg(el, "rank", ["zero", "dots", "x axis", "subject"]);
  svg.attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`);
  const g = svg.select("g.plot").attr("transform", `translate(${margin.left},${margin.top})`);
  const ms = animate && !first ? motionMs() : 0;
  const t = svg.transition().duration(ms).ease(d3.easeCubicOut);

  const r = narrow ? 1.6 : 2;
  let dots = "";
  let i = 0;
  for (const [k, v] of values) {
    i += 1;
    if (k === key) continue;
    const cx = x(Math.min(hi, Math.max(lo, v)));
    const cy = 4 + ((i * GOLDEN) % 1) * (band - 8);
    dots += `M${(cx - r).toFixed(1)},${cy.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
  }
  g.select("g.dots").selectAll("path").data([dots]).join("path").attr("class", "rank-dots").attr("d", (s) => s);

  g.select("g.zero").selectAll("line").data([0]).join("line")
    .attr("class", "rank-zero").attr("x1", x(0)).attr("x2", x(0)).attr("y1", -4).attr("y2", band);

  g.select("g.x").attr("transform", `translate(0,${band})`)
    .call(d3.axisBottom(x).tickValues(narrow ? [0, 50, 100] : [0, 20, 40, 60, 80, 100]).tickFormat(pctTick).tickSizeOuter(0).tickPadding(6));
  g.select("g.x").selectAll("text").attr("text-anchor", (d) => (d === 0 ? "start" : d === 100 ? "end" : "middle"));

  const sg = g.select("g.subject");
  const has = isNum(subject);
  const sx = has ? x(subject) : 0;
  const half = textWidth(text || "") / 2 + 2;
  const lx = Math.min(plotW - half, Math.max(half, sx));
  sg.selectAll("line").data(has ? [0] : []).join("line")
    .attr("class", "rank-subject-rule").attr("y1", -2).attr("y2", band)
    .transition(t).attr("x1", sx).attr("x2", sx);
  sg.selectAll("path").data(has ? [0] : []).join("path")
    .attr("class", "rank-subject").attr("d", d3.symbol(d3.symbolDiamond, narrow ? 70 : 90)())
    .transition(t).attr("transform", `translate(${sx},${band / 2})`);
  sg.selectAll("text").data(has ? [text] : []).join("text")
    .attr("class", "label-strong").attr("text-anchor", "middle").attr("y", -20).text((s) => s)
    .transition(t).attr("x", lx);
  if (ms === 0) d3.timerFlush();
}
