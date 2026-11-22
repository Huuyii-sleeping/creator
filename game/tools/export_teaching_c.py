"""Export same-source physics and door pivots from the approved Y-up GLB.

No Blender or third-party packages required. Run from any working directory.
Only the label has a rotation; it is decorative and deliberately excluded.
"""
import hashlib
import json
import math
import shutil
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'models/teaching-c/CampusTeachingCVisual.glb'
DEST = ROOT / 'game/assets/resources'


def export():
    raw = SOURCE.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20+size])
    binary = raw[28+size:]
    nodes = gltf['nodes']
    parents = {child: i for i, n in enumerate(nodes) for child in n.get('children', [])}

    def accessor(index):
        a = gltf['accessors'][index]
        view = gltf['bufferViews'][a['bufferView']]
        fmt = {5126: 'f', 5125: 'I', 5123: 'H', 5121: 'B'}[a['componentType']]
        count = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        stride = view.get('byteStride', struct.calcsize(fmt)*count)
        offset = view.get('byteOffset', 0)+a.get('byteOffset', 0)
        return [struct.unpack_from('<'+fmt*count, binary, offset+i*stride) for i in range(a['count'])]

    def ancestors(index):
        while True:
            yield index
            if index not in parents:
                return
            index = parents[index]

    def rounded(v):
        return [round(x, 6) for x in v]

    def geometry(index, door=False):
        n = nodes[index]
        # The physics source intentionally excludes the only rotated node (the C label).
        for i in ancestors(index):
            assert not any(k in nodes[i] for k in ('rotation', 'scale', 'matrix')), nodes[i]['name']
        offset = [sum(nodes[i].get('translation', [0, 0, 0])[j]
                      for i in ancestors(index)
                      if not (door and nodes[i].get('extras', {}).get('kind') == 'door')) for j in range(3)]
        result = []
        for primitive in gltf['meshes'][n['mesh']]['primitives']:
            assert primitive.get('mode', 4) == 4
            vertices = [rounded([v[j]+offset[j] for j in range(3)]) for v in accessor(primitive['attributes']['POSITION'])]
            triangles = [v[0] for v in accessor(primitive['indices'])]
            normals = [rounded(v) for v in accessor(primitive['attributes']['NORMAL'])]
            # Split long horizontal triangles to keep Ammo capsule/raycast contacts reliable.
            if not door:
                split = []
                def emit(a, b, c):
                    indices = [a, b, c]
                    pairs = [(a, b, c), (b, c, a), (c, a, b)]
                    u, v, w = max(pairs, key=lambda p: sum((vertices[p[0]][j]-vertices[p[1]][j])**2 for j in range(3)))
                    horizontal = max(vertices[k][1] for k in indices)-min(vertices[k][1] for k in indices) < .00001
                    length = math.dist(vertices[u], vertices[v])
                    if horizontal and length > 8:
                        mid = len(vertices)
                        vertices.append(rounded([(vertices[u][j]+vertices[v][j])/2 for j in range(3)]))
                        normals.append(normals[u])
                        emit(u, mid, w)
                        emit(mid, v, w)
                    else:
                        split.extend(indices)
                for i in range(0, len(triangles), 3):
                    emit(*triangles[i:i+3])
                triangles = split
            material = gltf['materials'][primitive['material']]['name'].removeprefix('TeachingC_')
            result.append({'name': n['name'], 'material': material,
                           'positions': [x for v in vertices for x in v],
                           'normals': [x for v in normals for x in v], 'indices': triangles})
        return result

    batches, doors = [], []
    for i, node in enumerate(nodes):
        extras = node.get('extras', {})
        if extras.get('kind') == 'door':
            parts = [b for child in node['children'] for b in geometry(child, True)]
            # All leaves are modelled in their closed direction relative to the hinge.
            frame = next(b for b in parts if b['material'] in ('frame', 'door'))
            vs = [frame['positions'][j:j+3] for j in range(0, len(frame['positions']), 3)]
            center = [(min(v[j] for v in vs)+max(v[j] for v in vs))/2 for j in range(3)]
            direction = [center[0], center[2]]
            width = math.hypot(*direction)*2
            doors.append({'id': node['name'], 'label': extras['label'], 'floor': extras['floor'],
                          'position': rounded(node['translation']), 'center': rounded(center),
                          'width': round(width, 6), 'angle': extras['openAngleDeg'], 'parts': parts})
        elif 'mesh' in node and not any(nodes[j].get('extras', {}).get('kind') == 'door' for j in ancestors(i)):
            if node['name'].startswith('TeachingCLabel') or node['name'].endswith(('_leaf', '_leafLight', '_soil')):
                continue
            batches.extend(geometry(i))
    spec = json.loads((ROOT/'models/teaching-c/spec.json').read_text())
    manifest = json.loads((ROOT/'models/teaching-c/manifest.json').read_text())
    data = {'sourceSha256': hashlib.sha256(raw).hexdigest(), 'colors': spec['colors'],
            'spec': spec, 'entranceSteps': manifest['entranceSteps'], 'stairs': manifest['stairs'], 'portals': manifest['portals'], 'rearStairs': manifest['rearStairs'], 'rooms': manifest['rooms'], 'batches': batches, 'doors': doors}
    target = DEST/'layouts/TeachingCPhysics.json'
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
    shutil.copyfile(SOURCE, DEST/'models/CampusTeachingCVisual.glb')
    print(json.dumps({'batches': len(batches), 'doorLeaves': len(doors), 'rooms': len(data['rooms']),
                      'triangles': sum(len(b['indices'])//3 for b in batches), 'jsonBytes': target.stat().st_size}))


if __name__ == '__main__':
    export()
