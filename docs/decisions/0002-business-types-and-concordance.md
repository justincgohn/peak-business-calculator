# 0002. Business types and code concordance

Date: 2026-12-13

## Context

County Business Patterns codes businesses by NAICS. NAICS was revised in 1997, 2002, 2007, 2012 and 2017, and the API names the variable by version. A code can change meaning between versions. The old build used wide codes (4512, 4511, 5411) that mixed kinds of business, and it labelled 2022 and 2023 with the wrong variable.

## Decision

The API variable by year is `NAICS1997` for 1998 to 2002, `NAICS2002` for 2003 to 2007, `NAICS2007` for 2008 to 2011, `NAICS2012` for 2012 to 2016 and `NAICS2017` for 2017 to 2023. Codes come back padded with spaces in early years, so they are stripped.

Thirteen business types, in this order. Each code is the narrowest one that means the same thing across the years.

| Slug | Codes | Why |
|---|---|---|
| `bank-branches` | 5221 | Depository credit intermediation. Banks and credit unions. |
| `restaurants` | 7225 from 2012; 7221 and 7222 before | NAICS 2012 merged full-service and limited-service eating places into 7225. Before 2012 the two are added. The chart marks 2012. |
| `gas-stations` | 4471 | Gasoline stations. |
| `pharmacies` | 446110 | Pharmacies and drug stores, without the wider health store group. |
| `clothing-stores` | 4481 | Clothing stores. |
| `sporting-goods-stores` | 451110 | Sporting goods stores. The wider 4511 held hobby and musical stores. |
| `book-stores` | 451211 | Book stores. NAICS 2012 moved music stores out of the old 4512 group. |
| `video-rental-stores` | 532230 to 2016; 532282 from 2017 | NAICS 2017 moved video rental to 532282. The chart marks 2017. |
| `newspaper-publishers` | 511110 | Newspaper publishers. |
| `law-offices` | 541110 | Offices of lawyers. The old 5411 included title and notary offices. |
| `real-estate-brokerages` | 531210 | Offices of real estate agents and brokers. |
| `appraisal-offices` | 531320 | Offices of real estate appraisers. |
| `personal-care` | 8121 | Hair, nail and other personal care services. |

The default type is bank branches.

The build fails if any type has a national count of 0 in any year. That means a code is wrong for that year.

## Consequences

- A type's series is comparable across code changes, with the two breaks marked.
- Counts are lower than the old build's for books, law and music-adjacent types, because the codes are narrower.
- CBP 2024 will probably use NAICS 2022, which recodes retail. Every retail code must be checked before 2024 is added.
