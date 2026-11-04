"""Fetch pinned CMU recordings and the official Rokoko retargeter locally."""
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.asset-cache/mocap'
SOURCES = json.loads((ROOT / 'tools/mocap-sources.json').read_text())


def download_motion(item):
    path = CACHE / 'cmu' / item['file']
    path.parent.mkdir(parents=True, exist_ok=True)
    data = path.read_bytes() if path.exists() else b''
    if hashlib.sha256(data).hexdigest() != item['sha256']:
        data = urllib.request.urlopen(item['url'], timeout=45).read()
        if hashlib.sha256(data).hexdigest() != item['sha256']:
            raise ValueError('Unexpected recording checksum: ' + item['file'])
        path.write_bytes(data)
    return item['file']


def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        for name in executor.map(download_motion, SOURCES['motions']):
            print('Verified', name)
    base = 'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/' + SOURCES['cmu_revision'] + '/'
    for name in ['READMEFIRST.txt', 'cmu-mocap-index-text.txt']:
        path = CACHE / 'cmu' / name
        if not path.exists():
            path.write_bytes(urllib.request.urlopen(base + name, timeout=45).read())
    revision = SOURCES['rokoko_revision']
    destination = CACHE / 'tools'
    destination.mkdir(parents=True, exist_ok=True)
    if not (destination / ('rokoko-studio-live-blender-' + revision)).exists():
        url = 'https://codeload.github.com/Rokoko/rokoko-studio-live-blender/zip/' + revision
        data = urllib.request.urlopen(url, timeout=60).read()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for name in archive.namelist():
                if Path(name).is_absolute() or '..' in Path(name).parts:
                    raise ValueError('Invalid archive path')
            archive.extractall(destination)
    (CACHE / 'cmu/manifest.json').write_text(json.dumps(SOURCES['motions'], indent=2) + '\n')
    print('Rokoko source ready:', revision)


if __name__ == '__main__':
    main()
