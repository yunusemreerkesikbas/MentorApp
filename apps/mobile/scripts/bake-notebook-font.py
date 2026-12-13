"""Makes assets/notebooks/Fraunces-Notebook.ttf, the notebook's printed face.

The web uses the variable Fraunces at weight 700 with its SOFT axis at 100 (`notebook-desk.css`).
React Native has no variation settings, so that one instance is cut out here and reduced to Latin
with Turkish. Run again only if the web changes its face: `pip install fonttools brotli`, then
`python scripts/bake-notebook-font.py` from `apps/mobile`. Fraunces is under the SIL Open Font License.
"""
import os
import tempfile

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "../../web/node_modules/@fontsource-variable/fraunces/files/fraunces-{}-soft-normal.woff2")
TARGET = os.path.join(HERE, "../assets/notebooks/Fraunces-Notebook.ttf")
NAME = "Fraunces Notebook"
# Basic Latin, Latin-1, the Turkish letters and the punctuation the copy uses.
CODES = {*range(0x20, 0x7F), *range(0xA0, 0x100), *map(ord, "ğĞışŞİ–—‘’“”…•")}

parts = []
for subset in ("latin", "latin-ext"):
    font = instantiateVariableFont(TTFont(SOURCE.format(subset)), {"wght": 700, "SOFT": 100})
    options = Options()
    options.layout_features = ["kern", "mark", "ccmp"]
    cutter = Subsetter(options)
    cutter.populate(unicodes=CODES & set(font.getBestCmap()))
    cutter.subset(font)
    # tempfile: the merger reads from disk.
    path = os.path.join(tempfile.mkdtemp(), subset + ".ttf")
    font.flavor = None
    font.save(path)
    parts.append(path)

merged = Merger().merge(parts)
for record in merged["name"].names:
    if record.nameID in (1, 16):
        record.string = NAME
    elif record.nameID == 4:
        record.string = NAME + " Bold"
    elif record.nameID == 6:
        record.string = NAME.replace(" ", "") + "-Bold"
missing = CODES - set(merged.getBestCmap())
assert not missing, [chr(code) for code in sorted(missing)]
merged.save(TARGET)
print(round(os.path.getsize(TARGET) / 1024, 1), "KB", len(merged.getGlyphOrder()), "glyphs")
