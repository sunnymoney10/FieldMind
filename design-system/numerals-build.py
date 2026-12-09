"""FieldMind Dots: FieldMind's own numeral face. A calm dot grid like a clock, but every dot is round, like the
beacon in the mark, and the corners are soft. The decimal point is one larger dot sitting on the baseline, so
18.40 can never read as 18+40. Our own drawing (no outside font data), licensed under the SIL OFL 1.1.

Build:  pip install fonttools brotli && python3 design-system/numerals-build.py [out.woff2]
Writes vendor/fonts/fieldmind-dots.woff2: digits and . , : / % + - only. Every other character falls back to
Urbanist through the CSS font stack, so words stay in the interface face."""
import math, sys, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

CELL = 112                                   # font units per grid cell; digits are 5 x 7 cells (784 units tall)
R = float(os.environ.get("FMD_R", 0.40))     # dot radius, in cells (0.5 would make dots touch)

# Rows top to bottom. Corners are left open so every digit reads soft and round.
G = {
 "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
 "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", ".#."],
 "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
 "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
 "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
 "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
 "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
 "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
 "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
 "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
 ":": [".", ".", "#", ".", ".", "#", "."],
 "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
 "-": ["...", "...", "...", "###", "...", "...", "..."],
 "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
 "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", ".#.##", "#..##"],
}
SPECIAL = {".": [(0.5, 0.5, 1.3)], ",": [(0.5, 0.5, 1.3), (0.15, -0.55, 0.85)]}   # (x, y, radius scale), y up from baseline
NAMES = {".": "period", ",": "comma", ":": "colon", "/": "slash", "-": "hyphen", "+": "plus", "%": "percent"}
DIGIT_NAMES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]

def dots(ch):
    if ch in SPECIAL: return SPECIAL[ch]
    rows = G[ch]
    return [(c + 0.5, len(rows) - r - 0.5, 1.0) for r, row in enumerate(rows) for c, v in enumerate(row) if v == "#"]

def glyph(ch):
    pen = TTGlyphPen(None)
    for x, y, s in dots(ch):
        cx, cy, rr = x * CELL, y * CELL, R * s * CELL
        k = rr / math.cos(math.pi / 8)       # eight off-curve points make a true round dot
        pen.qCurveTo(*[(round(cx + k * math.cos(-a * math.pi / 4 + math.pi / 8)), round(cy + k * math.sin(-a * math.pi / 4 + math.pi / 8))) for a in range(8)], None)
        pen.closePath()
    cols = 1 if ch in SPECIAL else len(G[ch][0])
    return pen.glyph(), int((cols + 1) * CELL)  # one empty cell between characters

chars = list(G) + list(SPECIAL)
names = [DIGIT_NAMES[int(c)] if c.isdigit() else NAMES[c] for c in chars]
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder([".notdef", "space"] + names)
glyphs = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}
metrics = {".notdef": (6 * CELL, 0), "space": (3 * CELL, 0)}
cmap = {32: "space"}
for c, n in zip(chars, names):
    g, adv = glyph(c); glyphs[n] = g; metrics[n] = (adv, 0); cmap[ord(c)] = n
fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=900, descent=-200)
fb.setupNameTable({"familyName": "FieldMind Dots", "styleName": "Regular",
                   "copyright": "FieldMind. Drawn for FieldMind; licensed under the SIL Open Font License 1.1."})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200, sxHeight=560, sCapHeight=784)
fb.setupPost()
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "vendor", "fonts", "fieldmind-dots.woff2")
fb.font.flavor = "woff2"; fb.save(out); print("wrote", os.path.normpath(out))
