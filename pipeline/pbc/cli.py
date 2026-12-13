"""Command line: `python -m pbc build`."""

from __future__ import annotations

import argparse
import sys

from . import build, cbp


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="pbc")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("build", help="fetch, check and write site/data")
    parser.parse_args(argv)

    meta, national, types, summary = build.assemble(cbp.county_counts, cbp.us_count)
    build.write(meta, national, types)
    print(build.format_summary(summary))
    return 0


if __name__ == "__main__":
    sys.exit(main())
