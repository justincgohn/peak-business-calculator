# Changelog

Dated entries for each release and each data refresh.

## 2026-12-13: Rebuild

A new build of the tool, on branch `redesign`. The live site stays the old build until this branch is merged.

- The question is now when a kind of business peaked in a county and how far below the peak it is. Thirteen business types, 3,144 counties and the nation, 1998 to 2023. The old build had 9 types and 12 years.
- Counts are establishments from County Business Patterns, with a written code concordance for restaurants (2012) and video rental (2017). Narrower codes replace the old 4512, 4511 and 5411.
- From 2017 a county with no row is "fewer than 3", never 0. The chart draws a band, and a fall measured against it is "at least".
- National figures come from the Census U.S. row, not a sum of counties. The old build undercounted from 2017 and mapped 2022 and 2023 to the wrong variable.
- A map with two views (down from peak, year of the peak), ranked lists, county search, county detail with an indexed comparison with the U.S., and a citation box.
- Address links: `?type=<slug>&county=<fips>&view=decline|year`. The bare address still works.
- County changes handled: Miami-Dade, Kusilvak, Oglala Lakota, Broomfield, Alaska, Virginia and Connecticut. Twelve counties are not available.
- Methodology page, data dictionary, data sources and five decision records.
- Python pipeline with `pytest` tests, JavaScript tests with `node --test`, and a Pages workflow that publishes `site/` without its tests.
- No request leaves the site: D3, topojson and fonts are copied into the repository.
- First load no longer overwrites the address when Back is pressed while the data is loading.
