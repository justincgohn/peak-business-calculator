import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as cite from "../js/cite.js";

const META = JSON.parse(readFileSync(new URL("../data/meta.json", import.meta.url), "utf8"));
const CBP = "U.S. Census Bureau, County Business Patterns, 1998 to 2023";

test("sourceLine names the Census series and the years", () => {
  assert.equal(cite.sourceLine(META, ["cbp"]), "Source: U.S. Census Bureau, County Business Patterns, 1998 to 2023.");
});

test("sourceLine adds the map shapes after a semicolon", () => {
  assert.equal(
    cite.sourceLine(META, ["cbp", "shapes"]),
    `Source: ${CBP}; U.S. Census Bureau, Cartographic boundary file, counties, 2023, 1:20,000,000.`,
  );
});

test("sourceLine ignores unknown keys and says nothing when none match", () => {
  assert.equal(cite.sourceLine(META, ["cbp", "nope"]), `Source: ${CBP}.`);
  assert.equal(cite.sourceLine(META, ["nope"]), "");
  assert.equal(cite.sourceLine({}, ["cbp"]), "");
});

test("line cites a type and a county, and leaves defaults out of the link", () => {
  const by = "County Business Patterns, data through 2023. By Justin C Gohn CRE MAI.";
  const url = "https://justincgohn.github.io/peak-business-calculator/";
  assert.equal(
    cite.line({ type: "book-stores", label: "Book stores", fips: "42029", name: "Chester County, PA", view: "decline" }, META),
    `Peak Business Calculator: Book stores, Chester County, PA. ${by} ${url}?type=book-stores&county=42029`,
  );
  assert.equal(
    cite.line({ type: "book-stores", label: "Book stores", fips: "42029", name: "Chester County, PA", view: "year" }, META),
    `Peak Business Calculator: Book stores, Chester County, PA. ${by} ${url}?type=book-stores&county=42029&view=year`,
  );
  assert.equal(
    cite.line({ type: "bank-branches", label: "Bank and credit union branches", name: "United States" }, META),
    `Peak Business Calculator: Bank and credit union branches, United States. ${by} ${url}`,
  );
});

test("the byline never names a firm", () => {
  assert.equal(cite.SITE_TITLE, "Peak Business Calculator");
  assert.equal(cite.SITE_URL, "https://justincgohn.github.io/peak-business-calculator/");
  assert.equal(cite.BYLINE, "Justin C Gohn CRE MAI");
  assert.equal(cite.BYLINE_URL, "https://justingohn.com");
});

test("line for the nation names the type and view in the link", () => {
  const url = "https://justincgohn.github.io/peak-business-calculator/";
  assert.equal(
    cite.line({ type: "restaurants", label: "Restaurants", fips: null, name: "United States", view: "year" }, META),
    `Peak Business Calculator: Restaurants, United States. County Business Patterns, data through 2023. By Justin C Gohn CRE MAI. ${url}?type=restaurants&view=year`,
  );
});
