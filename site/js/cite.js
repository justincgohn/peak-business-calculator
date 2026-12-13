// Source lines under every exhibit, the "Cite this view" line, and the copy
// and print buttons.

export const SITE_TITLE = "Peak Business Calculator";
export const SITE_URL = "https://justincgohn.github.io/peak-business-calculator/";
export const BYLINE = "Justin C Gohn CRE MAI";
export const BYLINE_URL = "https://justingohn.com";

export const DEFAULT_TYPE = "bank-branches";
export const DEFAULT_VIEW = "decline";

// "Source: U.S. Census Bureau, County Business Patterns, 1998 to 2023." Keys
// name entries in meta.sources. The years follow the County Business Patterns
// entry; other sources (the map shapes) come after a semicolon. Nothing for
// keys that match no source.
export function sourceLine(meta, keys) {
  const sources = (meta && meta.sources) || {};
  const years = (meta && meta.years) || [];
  const parts = keys
    .filter((k) => sources[k])
    .map((k) => {
      const base = `${sources[k].publisher}, ${sources[k].series}`;
      return k === "cbp" && years.length ? `${base}, ${years[0]} to ${years[years.length - 1]}` : base;
    });
  if (!parts.length) return "";
  return `Source: ${parts.join("; ")}.`;
}

// The link for a view. Defaults (the first type, the decline view) and the
// nation (no county) are left out.
function link(view) {
  const q = [];
  if (view.type && view.type !== DEFAULT_TYPE) q.push(`type=${view.type}`);
  if (view.fips) q.push(`county=${view.fips}`);
  if (view.view && view.view !== DEFAULT_VIEW) q.push(`view=${view.view}`);
  return q.length ? `${SITE_URL}?${q.join("&")}` : SITE_URL;
}

// The citation for the current view, for copying.
// view: {type (slug), label (business label), fips, name, view}. `name` is the
// place as written ("Chester County, PA" or "United States").
export function line(view) {
  return `${SITE_TITLE}: ${view.label}, ${view.name}. By ${BYLINE}. ${link(view)}`;
}

// Fill a .source-line element.
export function fillSourceLine(el, meta, keys) {
  el.textContent = sourceLine(meta, keys);
}

// Wire the copy and print buttons once.
export function mount({ textEl, copyButton, printButton, statusEl }) {
  copyButton.addEventListener("click", async () => {
    const text = textEl.textContent;
    try {
      await navigator.clipboard.writeText(text);
      statusEl.textContent = "Copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(textEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      statusEl.textContent = "Selected. Press Command C or Control C to copy.";
    }
    setTimeout(() => { statusEl.textContent = ""; }, 4000);
  });
  if (printButton) printButton.addEventListener("click", () => window.print());
}
