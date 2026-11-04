"""Rebase Idle's torso onto the existing bind pose; append animation bytes only.

Run with Blender's bundled Python/NumPy. Meshes, skins, textures, skeleton,
translations, lower-body animation, Walk and Run retain their original data.
"""
from pathlib import Path
import copy
import hashlib
import json
import math
import struct

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT.parent / "output/player-idle-upright-20261023"
SOURCE = OUT / "before/UserCharacter.glb"
DEST = ROOT / "assets/resources/models/UserCharacter.glb"
TORSO = {"Spine", "Chest", "Neck", "Head"}


def read_glb(path):
    data = path.read_bytes()
    size, kind = struct.unpack_from("<II", data, 12)
    assert kind == 0x4E4F534A
    doc = json.loads(data[20:20 + size])
    offset = 20 + size
    length, kind = struct.unpack_from("<II", data, offset)
    assert kind == 0x004E4942
    return doc, data[offset + 8:offset + 8 + length]


def accessor(doc, binary, index):
    a = doc["accessors"][index]
    v = doc["bufferViews"][a["bufferView"]]
    dtype = {5126: "<f4", 5123: "<u2", 5121: "u1"}[a["componentType"]]
    width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    assert "sparse" not in a
    offset = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = v.get("byteStride", np.dtype(dtype).itemsize * width)
    return np.ndarray((a["count"], width), dtype=dtype, buffer=binary,
                      offset=offset, strides=(stride, np.dtype(dtype).itemsize)).copy()


def qmul(a, b):
    x, y, z, w = a
    X, Y, Z, W = b
    return np.array([w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X,
                     w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z])


def inverse(q):
    return np.array([-q[0], -q[1], -q[2], q[3]]) / np.dot(q, q)


def matrix(t, q, s):
    x, y, z, w = q / np.linalg.norm(q)
    m = np.eye(4)
    m[:3, :3] = np.array([
        [1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
        [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
        [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)],
    ]) @ np.diag(s)
    m[:3, 3] = t
    return m


def main():
    doc, binary = read_glb(SOURCE)
    original = copy.deepcopy(doc)
    idle = next(a for a in doc["animations"] if a["name"] == "Idle")
    old_idle = copy.deepcopy(idle)
    appended = bytearray(binary)
    tracks = {}
    corrections = []
    for channel in idle["channels"]:
        sampler = idle["samplers"][channel["sampler"]]
        name = doc["nodes"][channel["target"]["node"]]["name"]
        values = accessor(doc, binary, sampler["output"]).astype(np.float64)
        key = (channel["target"]["node"], channel["target"]["path"])
        tracks[key] = (values, values.copy())
        if name not in TORSO or channel["target"]["path"] != "rotation":
            continue
        node = doc["nodes"][channel["target"]["node"]]
        rest = np.array(node.get("rotation", [0, 0, 0, 1]))
        correction = qmul(rest, inverse(values[0]))
        corrected = np.array([qmul(correction, q) for q in values])
        corrected /= np.linalg.norm(corrected, axis=1)[:, None]
        for i in range(1, len(corrected)):
            if np.dot(corrected[i-1], corrected[i]) < 0:
                corrected[i] *= -1
        tracks[key] = (values, corrected)
        a = copy.deepcopy(doc["accessors"][sampler["output"]])
        appended.extend(b"\0" * ((-len(appended)) % 4))
        payload = corrected.astype("<f4").tobytes()
        view = {"buffer": 0, "byteOffset": len(appended), "byteLength": len(payload)}
        appended.extend(payload)
        a["bufferView"] = len(doc["bufferViews"])
        a["byteOffset"] = 0
        a.pop("min", None)
        a.pop("max", None)
        doc["bufferViews"].append(view)
        sampler["output"] = len(doc["accessors"])
        doc["accessors"].append(a)
        corrections.append({"bone": name, "constantRotationRemovedDegrees":
                            math.degrees(2 * math.acos(min(1, abs(correction[3]))))})
    assert {c["bone"] for c in corrections} == TORSO
    # Inspect every frame of the existing two-second loop in world space.
    frames = max(len(pair[0]) for pair in tracks.values())
    parents = {child: i for i, n in enumerate(doc["nodes"]) for child in n.get("children", [])}
    named = {n.get("name"): i for i, n in enumerate(doc["nodes"])}
    skin = doc["skins"][0]
    ibm = accessor(doc, binary, skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    primitive = doc["meshes"][0]["primitives"][0]
    attrs = primitive["attributes"]
    vertices = accessor(doc, binary, attrs["POSITION"])
    # The imported geometry is Y-up. Use the actual weighted shoe vertices.
    sole_ids = np.flatnonzero(vertices[:, 1] < vertices[:, 1].min() + 0.035)
    points = np.c_[vertices[sole_ids], np.ones(len(sole_ids))]
    joints = accessor(doc, binary, attrs["JOINTS_0"])[sole_ids]
    weights = accessor(doc, binary, attrs["WEIGHTS_0"])[sole_ids]
    metrics = {"before": [], "after": []}
    soles = {"before": [], "after": []}
    for version, which in (("before", 0), ("after", 1)):
        for frame in range(frames):
            local = []
            for i, node in enumerate(doc["nodes"]):
                values = {}
                for path, fallback in (("translation", [0, 0, 0]),
                                       ("rotation", [0, 0, 0, 1]), ("scale", [1, 1, 1])):
                    track = tracks.get((i, path))
                    values[path] = track[which][min(frame, len(track[which])-1)] if track else node.get(path, fallback)
                local.append(matrix(values["translation"], np.array(values["rotation"]), values["scale"]))
            cache = {}
            def world(i):
                if i not in cache:
                    cache[i] = world(parents[i]) @ local[i] if i in parents else local[i]
                return cache[i]
            hip, neck = world(named["Hips"])[:3, 3], world(named["Neck"])[:3, 3]
            delta = neck - hip
            metrics[version].append(math.degrees(math.atan2(np.hypot(delta[0], delta[2]), delta[1])))
            transforms = np.array([world(i) @ ibm[j] for j, i in enumerate(skin["joints"])])
            weighted = np.zeros((len(points), 4))
            for influence in range(4):
                transformed = np.einsum("nij,nj->ni", transforms[joints[:, influence]], points)
                weighted += transformed * weights[:, influence, None]
            soles[version].append(weighted[:, 1])
    sole_delta = float(np.max(np.abs(np.array(soles["before"]) - np.array(soles["after"]))))
    assert max(metrics["after"]) < 2.0, metrics["after"]
    assert sole_delta < 0.00001, sole_delta
    assert all(a == b for a, b in zip(old_idle["channels"], idle["channels"]))
    for key in ("nodes", "meshes", "skins", "materials", "textures", "images", "samplers", "scenes"):
        assert doc.get(key) == original.get(key), key
    for clip in ("Walk", "Run"):
        assert next(a for a in doc["animations"] if a["name"] == clip) == next(a for a in original["animations"] if a["name"] == clip)
    assert appended[:len(binary)] == binary
    idle["extras"] = {"correction": "original CMU Idle torso deltas rebased onto existing neutral bind pose",
                      "userRequestDate": "2026-10-23", "correctedBones": sorted(TORSO)}
    doc["buffers"][0]["byteLength"] = len(appended)
    appended.extend(b"\0" * ((-len(appended)) % 4))
    encoded = json.dumps(doc, separators=(",", ":")).encode()
    encoded += b" " * ((-len(encoded)) % 4)
    body = struct.pack("<II", len(encoded), 0x4E4F534A) + encoded
    body += struct.pack("<II", len(appended), 0x004E4942) + appended
    output = struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body
    # Do not replace a model that another active task changed while we worked.
    assert DEST.read_bytes() == SOURCE.read_bytes(), "Runtime character changed since the backup"
    DEST.write_bytes(output)
    report = {"correctedBones": corrections, "torsoDeviationDegrees":
              {version: {"first": values[0], "maximum": max(values), "mean": float(np.mean(values))}
               for version, values in metrics.items()},
              "allLoopFramesChecked": frames, "soleVertexCount": len(sole_ids),
              "maximumSoleHeightChangeM": sole_delta,
              "meshSkeletonSkinTexturesAndOtherClipsPreserved": True,
              "originalBinaryPreserved": True, "appendedAnimationBytes": len(appended)-len(binary),
              "sha256": hashlib.sha256(output).hexdigest(), "bytes": len(output)}
    (OUT / "correction-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
