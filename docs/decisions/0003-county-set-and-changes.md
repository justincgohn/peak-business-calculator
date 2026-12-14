# 0003. County set and changes

Date: 2026-12-13

## Context

County codes changed from 1998 to 2023. The files use the codes of their own year. The map uses the 3,144-county set with Connecticut planning regions that Migration Flow Tool uses.

## Decision

The geography is Migration Flow Tool's county set. Shapes are its `counties.topo.json`, copied unchanged. Names come from its county names file, copied once to `pipeline/pbc/county_names.json`. Names never come from the Census API.

| Change | Handling |
|---|---|
| Miami-Dade FL 12025 in early files | Recoded to 12086 in every year. |
| Connecticut: 8 counties through 2021, 9 planning regions from 2022 | Not available, with its own reason. Two years cannot show a peak. A note under the map says so. |
| Broomfield CO 08014, first in the 2002 file | The series starts in its first year in the data. Written "since 2002". |
| Alaska: 2008 splits, Petersburg in 2013, Wade Hampton 02270 renamed Kusilvak 02158 in 2015, Valdez-Cordova split about 2020 | A county with 10 or more years gets a series from its first year. Fewer than 10 years is not available. Old codes are on a named legacy list. 02270 is recoded to 02158. |
| Shannon SD 46113 renamed Oglala Lakota 46102 | Recoded in every year. |
| Clifton Forge VA 51560 (to 2001), Bedford city VA 51515 (to 2013) | Legacy codes, dropped. |

A county exists in a year when it has a row for any code in that year's calls. Its first year is the first year it exists. A county in the shape set that never exists gets zeros from 1998. Rows that land on one code after a recode are summed. County code 999 is statewide and is skipped. The exception is the District of Columbia (added 2026-12-13, final review). DC is its own only county, and the 1998 to 2003 files list it only as 11999. The reader maps 11999 to 11001, so the DC series starts in 1998 instead of 2004.

A legacy code is dropped. A legacy code seen after its last year fails the build. Any code that is not in the shape set, the recode list or the legacy list also fails the build. The first full run reports any extra legacy codes. They are added to `config.LEGACY` with their last year and recorded here.

A county needs 10 or more years in the series, or it is not available. The reasons are `short_series` and `connecticut`.

## Legacy list after the first full build

The first full build checked every code in every year. No new legacy codes turned up. Five of the planned last years were wrong and were corrected from the data.

| Code | Name | Last year |
|---|---|---|
| 09001, 09003, 09005, 09007, 09009, 09011, 09013, 09015 | Connecticut counties | 2021 |
| 51560 | Clifton Forge city, VA | 2001 |
| 51515 | Bedford city, VA | 2016 |
| 02201 | Prince of Wales-Outer Ketchikan Census Area, AK | 2011 |
| 02232 | Skagway-Hoonah-Angoon Census Area, AK | 2011 |
| 02280 | Wrangell-Petersburg Census Area, AK | 2011 |
| 02261 | Valdez-Cordova Census Area, AK | 2021 |

Territory rows (state codes 60, 66, 69, 72 and 78) appear in some years. The map has no territories, so the builder skips those rows. It does not skip any other state.

Not available after the build, 12 counties: the nine Connecticut planning regions (`connecticut`), and 02063, 02066 and 48033, Borden County, Texas (`short_series`).

## Consequences

- A new code change stops the build instead of dropping rows without notice.
- The Connecticut map shows hatch, with a note.
- A county with a late first year reads "since 2002" in the key figures, and a peak in that year reads "its first year in the data".
