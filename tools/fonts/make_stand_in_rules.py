"""Prints the stand-in @font-face rules that end frontend/src/fonts.css.

Until the real fonts (Inter, Space Grotesk) have arrived, a font of the device stands in:
Roboto on Android, Arial on Windows, Mac and iPhone, Liberation Sans (Arial's widths) on
Linux. Each stand-in is resized so that it sets text as wide as the real font, and the page
does not jump when the real font takes over.

One resize factor per font is not enough: capitals, small letters, digits and the space
differ by up to 20 percent between two fonts. So this script writes one rule per kind of
character (picked by unicode-range) and per weight band, each with its own factor:

    size-adjust = width of the site's text in the real font / its width in the stand-in

The widths are read from the font files. Every character counts as often as the site's own
pages show it (site_characters.json).

Run it from the repository root, after `npm ci` in frontend/:

    pip install fonttools brotli
    python tools/fonts/make_stand_in_rules.py \\
        --roboto-regular path/to/Roboto-Regular.ttf --roboto-bold path/to/Roboto-Bold.ttf

Then replace the rules after the comment at the end of frontend/src/fonts.css with the
output. The browser test "each stand-in sets the site's own text as wide as the real font"
checks the result against the real fonts.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Callable
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[2]
FONTSOURCE = ROOT / "frontend" / "node_modules" / "@fontsource-variable"

# Weight range in CSS, which face of the device font stands in, and the weights of the real
# font the band is measured at, with the number of characters the site sets in each weight.
BANDS: dict[str, list[tuple[str, str, dict[int, int]]]] = {
    "Inter": [("100 549", "regular", {400: 62397, 500: 10484}), ("550 900", "bold", {600: 20618, 700: 6584})],
    "Space Grotesk": [("100 549", "regular", {500: 1}), ("550 900", "bold", {600: 2440, 700: 1104})],
}

# Declared in this order: where two ranges overlap the later rule wins, so "rest" comes first.
KINDS: list[tuple[str, str | None, Callable[[str], bool]]] = [
    ("rest", None, lambda ch: not ("A" <= ch <= "Z") and not ("0" <= ch <= "9") and ch not in " \u00a0"),
    ("capitals", "U+41-5A", lambda ch: "A" <= ch <= "Z"),
    ("digits", "U+30-39", lambda ch: "0" <= ch <= "9"),
    ("space", "U+20, U+A0", lambda ch: ch == " "),
]

LOCAL_NAMES = {
    ("arial", "regular"): "local('Arial'), local('ArialMT'), local('Liberation Sans'), local('LiberationSans')",
    ("arial", "bold"): "local('Arial Bold'), local('Arial-BoldMT'), local('Liberation Sans Bold'), local('LiberationSans-Bold')",
    ("roboto", "regular"): "local('Roboto'), local('Roboto-Regular')",
    # Newer Android has Roboto as one variable file. Chrome draws such a file at the weight the
    # text asks for (checked on Linux with a variable Roboto: weights 600 and 700 come out as
    # wide as the separate bold files), so the bold face is the right one to measure against.
    ("roboto", "bold"): "local('Roboto Bold'), local('Roboto-Bold')",
}
FAMILY_NAME = {"arial": "{} Fallback", "roboto": "{} Fallback Roboto"}


def load(path: Path, weight: int | None = None) -> TTFont:
    font = TTFont(str(path))
    if weight is not None and "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": weight})
    return font


def text_width(font: TTFont, counts: dict[str, int]) -> float:
    """Width of the counted characters set in this font, in em."""
    units = font["head"].unitsPerEm
    glyph_of = font.getBestCmap()
    advances = font["hmtx"]
    return sum(advances[glyph_of[ord(ch)]][0] * times for ch, times in counts.items()) / units


def rules(real_files: dict[str, Path], device_files: dict[tuple[str, str], Path], characters: dict[str, dict[str, int]]) -> tuple[list[str], list[str]]:
    css: list[str] = []
    report: list[str] = []
    for family, bands in BANDS.items():
        for device in ("arial", "roboto"):
            for weight_range, face, weights in bands:
                device_font = load(device_files[(device, face)])
                real_fonts = {weight: load(real_files[family], weight) for weight in weights}
                first = next(iter(real_fonts.values()))
                units = first["head"].unitsPerEm
                ascent = first["hhea"].ascent / units
                descent = abs(first["hhea"].descent) / units
                line_gap = first["hhea"].lineGap / units
                in_both = set(device_font.getBestCmap()) & set(first.getBestCmap())
                share = sum(weights.values())
                for kind, unicode_range, belongs in KINDS:
                    counts = {ch: times for ch, times in characters[family].items() if belongs(ch) and ord(ch) in in_both}
                    real_width = sum(text_width(real_fonts[weight], counts) * weights[weight] for weight in weights) / share
                    factor = real_width / text_width(device_font, counts)
                    report.append(f"{family:14s} {device:7s} {weight_range:8s} {kind:9s} {factor:.4f}  ({sum(counts.values())} characters)")
                    lines = [
                        f"  font-family: '{FAMILY_NAME[device].format(family)}';",
                        f"  font-weight: {weight_range};",
                        f"  src: {LOCAL_NAMES[(device, face)]};",
                    ]
                    if unicode_range:
                        lines.append(f"  unicode-range: {unicode_range};")
                    # The ascent and descent are shares of the resized font, so they are divided
                    # by the same factor: the text then sits at the real font's height in its line.
                    lines += [
                        f"  size-adjust: {factor * 100:.2f}%;",
                        f"  ascent-override: {ascent / factor * 100:.2f}%;",
                        f"  descent-override: {descent / factor * 100:.2f}%;",
                        f"  line-gap-override: {line_gap / factor * 100:.2f}%;",
                    ]
                    css.append("@font-face {\n" + "\n".join(lines) + "\n}\n")
    return css, report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--inter", type=Path, default=FONTSOURCE / "inter" / "files" / "inter-latin-wght-normal.woff2")
    parser.add_argument("--grotesk", type=Path, default=FONTSOURCE / "space-grotesk" / "files" / "space-grotesk-latin-wght-normal.woff2")
    parser.add_argument("--arial-regular", type=Path, default=Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"), help="Arial or Liberation Sans, regular (same widths)")
    parser.add_argument("--arial-bold", type=Path, default=Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"), help="Arial or Liberation Sans, bold")
    parser.add_argument("--roboto-regular", type=Path, required=True)
    parser.add_argument("--roboto-bold", type=Path, required=True)
    parser.add_argument("--characters", type=Path, default=Path(__file__).with_name("site_characters.json"))
    args = parser.parse_args()

    characters = json.loads(args.characters.read_text(encoding="utf-8"))["families"]
    css, report = rules(
        {"Inter": args.inter, "Space Grotesk": args.grotesk},
        {
            ("arial", "regular"): args.arial_regular,
            ("arial", "bold"): args.arial_bold,
            ("roboto", "regular"): args.roboto_regular,
            ("roboto", "bold"): args.roboto_bold,
        },
        characters,
    )
    print("\n".join(report), file=sys.stderr)
    print("\n".join(css))


if __name__ == "__main__":
    main()
