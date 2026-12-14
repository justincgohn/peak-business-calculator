# Methodology

This is the source text for `site/methodology.html`. It says how every figure on the Peak Business Calculator is built. Tests in `site/tests/methodology.test.mjs` fail if the page drifts from the data, the class labels or the legacy list. The reasons for each choice are in `docs/decisions/`. Field detail is in `docs/data-dictionary.md`. Source addresses are in `docs/data-sources.md`.

The data was retrieved on December 13, 2026. It covers 26 years, 1998 to 2023, for 3,144 counties and the nation.

## The measure

The count is the number of establishments from County Business Patterns, as of the week of March 12 each year. An establishment is one physical location: a bank branch, a store, an office.

For a business type and a county:

| Figure | How it is worked out |
|---|---|
| Count | The published establishment count. Where a type has two codes in a year, the counts are added. |
| Peak | The year with the highest published count. On a tie, the earliest year. A year with no published count is never the peak. |
| Latest | The 2023 count, or "fewer than 3". |
| Down from peak | (Peak - Latest) / Peak x 100. When Latest is "fewer than 3", use 2, the smallest possible fall, and write "at least". |
| At its peak | The latest count equals the peak. Written "still at its peak" when the peak is the latest year, "back at its peak" when it was first reached earlier. Never "0% fewer". |
| Too few to call | A peak under 10. The county gets its chart and a sentence. It stays out of the classes and the ranks. |
| Rank | Among counties with data and a peak of 10 or more, the share with a smaller fall. |
| National | From the Census U.S. row, never a sum of counties. |

Ranked lists use counties with a peak of 25 or more and say so.

Worked example: book stores peaked at 14 in 1998 and were 10 in 2023. The fall is (14 - 10) / 14 x 100, or 29%. That is Down 25 to 50%.

## Business types and codes

| Business type | NAICS codes | Why |
|---|---|---|
| Bank and credit union branches | 5221 | Banks, savings institutions and credit unions share this code. |
| Restaurants | 7221 + 7222 to 2011; 7225 from 2012 | NAICS 2012 merged the two older codes. Before 2012 they are added. |
| Gas stations | 4471 | Same scope in every version used. |
| Pharmacies | 446110 | 4461 also holds food, beauty and optical stores. |
| Clothing stores | 4481 | Shoe and jewelry stores have their own codes. |
| Sporting goods stores | 451110 | Leaves out hobby, toy and instrument stores. |
| Book stores | 451211 | Leaves out news dealers. Narrower than old 4512, which held music stores before NAICS 2012. |
| Video rental stores | 532230 to 2016; 532282 from 2017 | Same business under two codes. |
| Newspaper publishers | 511110 | Leaves out directory and periodical publishers. |
| Law offices | 541110 | Leaves out notaries and title offices, which old 5411 included. |
| Real estate agent and broker offices | 531210 | Leaves out property managers and lessors. |
| Real estate appraisal offices | 531320 | A small code. Many counties are too few to call. |
| Hair, nail and personal care shops | 8121 | Same scope in every version used. |

The API variable by year is `NAICS1997` for 1998 to 2002, `NAICS2002` for 2003 to 2007, `NAICS2007` for 2008 to 2011, `NAICS2012` for 2012 to 2016 and `NAICS2017` for 2017 to 2023. The years 2022 and 2023 still use NAICS 2017.

### Code changes

- Restaurants, 2012: two codes added before, one code after. Harris County, Texas, 2011 is 2,586 + 3,561 = 6,147. The 2012 count is 6,357.
- Video rental stores, 2017: 532230 becomes 532282. Los Angeles County, California, has 49 in 2016 and 43 in 2017.

The Census will probably move County Business Patterns to NAICS 2022 with its 2024 data. NAICS 2022 recodes retail, including 4481, 451110, 451211, 446110 and 4471. Check every code before adding 2024.

## Classes

Decline classes, from the fall: At its peak (0), Near peak (over 0 to 10), Down 10 to 25%, Down 25 to 50%, Down over 50%. Peak-year classes: 1998 or earlier, 1999 to 2005, 2006 to 2011, 2012 to 2017, 2018 to 2023. A value on a cut goes to the class nearer 0 (decline) or the earlier class (year). The cuts are confirmed in decision 0001.

Brick marks at or near peak and the latest peak year. Slate marks the furthest fall and the earliest peak. "Too few to call" is a light neutral fill. "Not available" is a hatch.

## Limits

- Establishments, not size. A count does not show sales, floor area or jobs.
- March snapshot. Each count is the week of March 12.
- Employer establishments only. Businesses with no paid employees are left out.
- Small counts from 2017. See the next section.
- Code changes in restaurants (2012) and video rental (2017).
- A national figure is never a sum of counties. From 2017 the county sum is below the U.S. row.
- Too few to call: a peak under 10 has no reliable peak.
- County changes, below.
- The build fails if a type has a national count of 0 in any year, or a county code it does not know.

## The 2017 small-cell rule

From 2017 the Census leaves out county rows with fewer than 3 establishments. Before 2017 a county with no row has 0. From 2017 it has "fewer than 3", stored as null and never shown as 0. The chart draws those years as a band from 0 to 2. A null year is never the peak. When 2023 is "fewer than 3" the fall uses 2 and the sentence says "at least". In 2023 the county rows for book stores add to 4,647 and the U.S. row is 5,629.

## County changes

The map uses 3,144 counties, with Connecticut planning regions. A county exists in a year when it has a row for any code asked that year. Its series starts in its first year. A county that never has a row gets zeros. County code 999 is skipped, except in the District of Columbia. DC is its own only county, and the 1998 to 2003 files list it as 999, so 11999 is read as 11001. Its series starts in 1998.

| Change | Handling |
|---|---|
| Miami-Dade FL, 12025 | Recoded to 12086 in every year. |
| Wade Hampton AK, 02270 | Recoded to Kusilvak, 02158. |
| Shannon SD, 46113 | Recoded to Oglala Lakota, 46102. |
| District of Columbia, 11999 in 1998 to 2003 | Recoded to 11001. The series starts in 1998. |
| Connecticut, 8 counties to 2021, 9 planning regions from 2022 | Not available. |
| Broomfield CO, 08014, from 2002 | Series starts in 2002, written "since 2002". |
| Alaska splits from 2008 | 10 or more years gives a series. Fewer is not available. |

A county needs 10 or more years or it is not available. 12 counties are not available: nine Connecticut planning regions and 02063, 02066 and 48033 (Borden County, Texas).

Counties keep the area they had in each year's file. A county that absorbed area or gave some up shows a step in that year. Bedford County, Virginia absorbed Bedford city in 2017. Boulder, Adams, Jefferson and Weld counties in Colorado gave up area to Broomfield in 2002.

Legacy codes are dropped. A legacy code seen after its last year fails the build, and so does any unknown code.

| Code | Name | Last year |
|---|---|---|
| 09001, 09003, 09005, 09007, 09009, 09011, 09013, 09015 | Connecticut counties (Fairfield, Hartford, Litchfield, Middlesex, New Haven, New London, Tolland, Windham) | 2021 |
| 51560 | Clifton Forge city, VA | 2001 |
| 51515 | Bedford city, VA | 2016 |
| 02201 | Prince of Wales-Outer Ketchikan Census Area, AK | 2011 |
| 02232 | Skagway-Hoonah-Angoon Census Area, AK | 2011 |
| 02280 | Wrangell-Petersburg Census Area, AK | 2011 |
| 02261 | Valdez-Cordova Census Area, AK | 2021 |

Territory rows (state codes 60, 66, 69, 72 and 78) are skipped.

## Sentence rules

Rules in `site/js/rules.js` and `site/js/format.js` write every sentence.

- Counts under 1,000 are exact. From 1,000, two significant figures with "about".
- Percentages are whole numbers. A fall above 0 that rounds to 0 is "less than 1%".
- A county whose peak is the latest year reads "still at its peak". A latest count that matches a peak first reached earlier reads "back at its peak of N, first reached in YYYY".
- A peak in 1998 reads "1998 or earlier". A peak in the first year of a later series reads "its first year in the data".
- A latest count of "fewer than 3" is written so, and the fall is "at least".
- A peak under 10 gets a "too small to call" sentence. A county with no establishments in any year has no peak year. Its sentence says "No establishments of this kind were counted here from 1998 to 2016. From 2017 the count is fewer than 3 each year." A series that starts in 2017 or later gets only the second part.
- Business labels are plural.
- The rank sentence is "That fall is larger than in N% of counties with at least 10 at their peak."

## Sources

- U.S. Census Bureau, County Business Patterns, 1998 to 2023, through the Census Data API, `https://api.census.gov/data/<year>/cbp`. Retrieved December 13, 2026. CBP 2024 was not published on that date.
- U.S. Census Bureau, cartographic boundary file, counties, 2023, 1:20,000,000.

Requests send the User-Agent `CRE-data-research-script research@example.org`. A key is optional and is read from `CENSUS_API_KEY`.

## How to cite

Use "Cite this view" on the calculator. It writes a line such as: Peak Business Calculator: Book stores, Chester County, PA. County Business Patterns, data through 2023. By Justin C Gohn CRE MAI, followed by the link for the view. A link has the form `?type=book-stores&county=42029&view=decline`.

## Design

### Type

Body text and headings use Source Serif 4. Labels, tables, chart axes and source lines use IBM Plex Sans. Both are self-hosted WOFF2 files under `site/vendor/fonts/`, licensed under the SIL Open Font License 1.1. No font host is used.

The type, page furniture and base colors are the house kit shared with the other builds by the same author. They sit in the top part of `site/css/base.css`. Everything specific to this build sits in the "Peak Business Calculator" section at the end of that file.

### Base colors

Contrast uses the WCAG 2.1 relative luminance formula. The target is 4.5:1 for text and 3:1 for chart marks. Paper is #F6F1E7 in light mode and #16150F in dark mode.

| Token | Light | Contrast | Dark | Contrast | Use |
|---|---|---|---|---|---|
| ink | #1B1A17 | 15.46:1 | #ECE6D8 | 14.70:1 | Text, rules |
| muted | #5E5A52 | 6.10:1 | #A8A193 | 7.13:1 | Deks, source lines, axes |
| peak-2 | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 | At its peak, or the latest peak year |
| fall-2 | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 | Furthest fall, or the earliest peak year |
| na | #8A8478 | 3.30:1 | #7A7468 | 3.94:1 | Hatch for "not available". Never text |

All text colors pass AA. Brick and slate also pass 4.5:1, so they can label text.

### Classes

Both maps use five classes that run from brick to slate through a pale neutral. On the decline map, class 0 (At its peak) is brick and class 4 (Down over 50%) is slate. On the peak-year map, class 0 (1998 or earlier) is slate and class 4 (2018 to 2023) is brick. The tokens run `--peak-2`, `--peak-1`, `--mid`, `--fall-1`, `--fall-2`. They are the same values the author's Migration Flow Tool uses for its five classes.

Decline map:

| Class | Label | Token | Light | Contrast on paper | Dark | Contrast on paper |
|---|---|---|---|---|---|---|
| 0 | At its peak | peak-2 | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 |
| 1 | Near peak | peak-1 | #D98E78 | 2.31:1 | #9A4A3A | 2.97:1 |
| 2 | Down 10 to 25% | mid | #E3DACA | 1.23:1 | #3E3B33 | 1.64:1 |
| 3 | Down 25 to 50% | fall-1 | #8DB0C8 | 2.03:1 | #3F6681 | 2.99:1 |
| 4 | Down over 50% | fall-2 | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 |

Peak-year map: the same five fills, in the reverse order (1998 or earlier is `--fall-2`, 2018 to 2023 is `--peak-2`).

The two end classes pass 3:1 against paper in both modes. The middle classes are fills with a thin county border, so a pale county is not lost against the page.

Two more states are not classes:

| State | Light | Contrast on paper | Dark | Contrast on paper | How it is drawn |
|---|---|---|---|---|---|
| Too few to call | #E9E9E4 | 1.08:1 | #2C2B27 | 1.29:1 | Light neutral fill with the county border |
| Not available | #8A8478 | 3.30:1 | #7A7468 | 3.94:1 | Diagonal hatch on paper, never a fill |

### Telling classes apart

The measure is the CIEDE2000 color difference between classes, in normal vision and under protan, deutan and tritan color vision, simulated with the Machado (2009) matrices at full severity. The criterion is 10 or more for every pair of classes. Figures below are the four neighboring pairs in order, class 0 and 1 first, from brick toward slate. They come from a short script (WCAG contrast, CIEDE2000, Machado matrices) run on the token values above.

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 30.5 / 24.9 / 24.2 / 31.4 | 31.8 / 18.9 / 22.2 / 30.2 | 27.7 / 16.7 / 25.3 / 32.2 | 30.5 / 24.1 / 29.7 / 30.8 |
| Dark | 20.8 / 26.4 / 23.7 / 26.2 | 19.8 / 13.0 / 23.7 / 25.5 | 20.5 / 20.1 / 23.8 / 26.6 | 20.8 / 25.8 / 27.9 / 26.1 |

The two ends (class 0 and class 4):

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 41.6 | 34.0 | 40.0 | 51.3 |
| Dark | 39.8 | 32.4 | 36.7 | 49.3 |

Every one of the ten class pairs is 10 or more in every vision type. The smallest is 16.7 in light mode (class 1 and 2, deutan) and 13.0 in dark mode (class 1 and 2, protan).

Not available and too few against the rest:

| Pair | Light, normal | Light, worst of four | Dark, normal | Dark, worst of four |
|---|---|---|---|---|
| Hatch line and paper | 29.1 | 29.0 | 32.1 | 31.8 |
| Hatch line and too-few fill | 27.6 | 27.4 | 25.7 | 25.4 |
| Hatch line and mid class | 24.4 | 24.4 | 20.4 | 20.2 |
| Too-few fill and paper | 3.4 | 3.0 | 7.0 | 6.9 |
| Too-few fill and mid class | 6.3 | 6.0 | 5.7 | 5.6 |
| Too-few fill and the other four classes (smallest) | 21.4 | 19.7 | 25.1 | 18.2 |

The hatch is clear of every fill. The too-few fill is clear of the four other classes but not of the mid class, which is also a pale neutral (5.6 to 7.3, under the criterion of 10). A pale neutral cannot be both "light" and far from another pale neutral. The map therefore does not rely on color for this pair: the legend names "Too few to call" as its own entry apart from the five classes, and the hover text names the state in words. A search of lighter and darker neutrals found none that reached 10 against both paper and the mid class without turning blue, which would read as the slate end of the scale.

The scale does not rely on color alone. The legend names each class, the hover text states the class and the figure, and the lists carry the numbers.
