"""Prepare an OFL Chinese outline font for the four user-provided school letters."""
from pathlib import Path
import hashlib
import json
import urllib.request

from fontTools import __version__ as fonttools_version, subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.asset-cache/third-party/noto-sans-sc'
SOURCE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/'
TEXT = '第二中学'


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    for filename, remote in [('NotoSansSC-VF.ttf', 'NotoSansSC%5Bwght%5D.ttf'), ('OFL.txt', 'OFL.txt')]:
        path = CACHE / filename
        if not path.exists():
            with urllib.request.urlopen(SOURCE + remote, timeout=45) as response:
                path.write_bytes(response.read())
    license_text = (CACHE / 'OFL.txt').read_text()
    if 'SIL OPEN FONT LICENSE Version 1.1' not in license_text:
        raise ValueError('Missing expected font license')
    font = TTFont(CACHE / 'NotoSansSC-VF.ttf')
    options = subset.Options()
    options.layout_features = []
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
    sub = subset.Subsetter(options=options)
    sub.populate(text=TEXT)
    sub.subset(font)
    font = instantiateVariableFont(font, {'wght': 650}, inplace=False)
    # Variable CJK outlines can overlap within a glyph. Merge those strokes
    # before Blender fills and extrudes them, so intersections remain solid.
    removeOverlaps(font, removeHinting=True)
    # Give the modified cache font a distinct family while keeping copyright
    # and license records. Only its meshes are included in the runtime GLB.
    names = {1: 'Campus Entrance Labels', 2: 'Semibold', 3: 'CampusEntranceLabels-Semibold',
        4: 'Campus Entrance Labels Semibold', 6: 'CampusEntranceLabels-Semibold',
        16: 'Campus Entrance Labels', 17: 'Semibold'}
    for record in font['name'].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    if not set(map(ord, TEXT)).issubset(font.getBestCmap()):
        raise ValueError('A school-name character is missing')
    output = CACHE / 'CampusEntranceLabels-Semibold.ttf'
    font.save(output)
    (ROOT / 'tools/licenses').mkdir(exist_ok=True)
    (ROOT / 'tools/licenses/NotoSansSC-OFL.txt').write_text(license_text)
    manifest = {'source': SOURCE + 'NotoSansSC%5Bwght%5D.ttf', 'license': SOURCE + 'OFL.txt',
        'text': TEXT, 'weight': 650, 'fontTools': fonttools_version,
        'overlappingContoursMerged': True,
        'sourceSha256': hashlib.sha256((CACHE / 'NotoSansSC-VF.ttf').read_bytes()).hexdigest(),
        'outlineFontSha256': hashlib.sha256(output.read_bytes()).hexdigest(),
        'runtime': 'converted glyph meshes, no font file in the GLB'}
    (CACHE / 'outline-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'fontBytes': output.stat().st_size, 'text': TEXT}, ensure_ascii=False))


if __name__ == '__main__':
    main()
