# Methodology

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
