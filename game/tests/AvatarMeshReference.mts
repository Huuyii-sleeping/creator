import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export interface Gltf {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4" }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  images: { bufferView: number; mimeType: string; uri?: string }[];
  nodes: { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  skins: { joints: number[]; inverseBindMatrices: number }[];
  animations: { name: string; extras?: {sourceSha256:string;sourceFile:string}; samplers: { input: number; output: number }[]; channels: { sampler: number; target: { node: number; path: string } }[] }[];
}
export const suppliedSha256 = "aa04c5226e939038a977ad7f625a8fddcd5ea79da8a76aae93eb200f55e375ec";
export const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
export async function loadGlb(path: string) {
  const file = await readFile(path);
  assert.equal(file.readUInt32LE(0), 0x46546c67);
  assert.equal(file.readUInt32LE(4), 2);
  assert.equal(file.readUInt32LE(8), file.length);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString()) as Gltf;
  assert.equal(file.readUInt32LE(24 + jsonLength), 0x004e4942);
  const bin = file.subarray(28 + jsonLength);
  function accessor(index: number) {
    const a = gltf.accessors[index];
    assert.ok(a, `accessor ${index} must exist`);
    const view = gltf.bufferViews[a.bufferView];
    const columns = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const width = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    assert.ok(width);
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = view.byteStride ?? columns * width;
    assert.ok(start + (a.count - 1) * stride + columns * width <= bin.length);
    const values = new Float64Array(a.count * columns);
    for (let row = 0; row < a.count; row++) {
      for (let col = 0; col < columns; col++) {
        const offset = start + row * stride + col * width;
        const value = a.componentType === 5126 ? bin.readFloatLE(offset) : bin.readUIntLE(offset, width);
        assert.ok(Number.isFinite(value), "all asset values must be finite");
        values[row * columns + col] = value;
      }
    }
    return { count: a.count, columns, values };
  }
  return { file, gltf, bin, accessor };
}

export type GlbAsset = Awaited<ReturnType<typeof loadGlb>>;
export function textureHashes(asset: GlbAsset) {
  return asset.gltf.images.map(image => {
    assert.equal(image.uri, undefined);
    assert.equal(image.mimeType, "image/png");
    const view = asset.gltf.bufferViews[image.bufferView];
    const offset = view.byteOffset ?? 0;
    assert.ok(offset + view.byteLength <= asset.bin.length);
    const bytes = asset.bin.subarray(offset, offset + view.byteLength);
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    return digest(bytes);
  }).sort();
}
// Canonical indexed corners preserve topology and UV seams, even when export
// splits vertices. Encode the parsed values as Float64 little endian in order.
export function cornerFingerprints(asset: GlbAsset) {
  assert.equal(asset.gltf.meshes.length, 1);
  assert.equal(asset.gltf.meshes[0].primitives.length, 1);
  const p = asset.gltf.meshes[0].primitives[0];
  const positions = asset.accessor(p.attributes.POSITION);
  const uv = asset.accessor(p.attributes.TEXCOORD_0);
  const indices = asset.accessor(p.indices).values;
  assert.equal(uv.count, positions.count);
  assert.equal(asset.accessor(p.attributes.NORMAL).count, positions.count);
  const fingerprint = (values: Float64Array, columns: number) => {
    const hash = createHash("sha256"), chunk = Buffer.alloc(65520);
    let used = 0;
    for (const vertex of indices) {
      assert.ok(Number.isInteger(vertex) && vertex >= 0 && vertex < positions.count);
      for (let col = 0; col < columns; col++) {
        chunk.writeDoubleLE(values[vertex * columns + col], used); used += 8;
        if (used === chunk.length) { hash.update(chunk); used = 0; }
      }
    }
    if (used) hash.update(chunk.subarray(0, used));
    return hash.digest("hex");
  };
  return { corners: indices.length, positionSha256: fingerprint(positions.values, 3), uvSha256: fingerprint(uv.values, 2) };
}
export function validateSourceGeometry(source: GlbAsset, derived: GlbAsset) {
  assert.equal(digest(source.file), suppliedSha256);
  assert.equal(derived.gltf.images.length, 3);
  assert.deepEqual(textureHashes(derived), textureHashes(source));
  const sp = source.gltf.meshes[0].primitives[0], dp = derived.gltf.meshes[0].primitives[0];
  const sv = source.accessor(sp.attributes.POSITION).values, dv = derived.accessor(dp.attributes.POSITION).values;
  const si = source.accessor(sp.indices).values, di = derived.accessor(dp.indices).values;
  const su = source.accessor(sp.attributes.TEXCOORD_0).values, du = derived.accessor(dp.attributes.TEXCOORD_0).values;
  assert.equal(si.length, 1499754 * 3);
  assert.equal(di.length, si.length);
  const scale = 1.85 / 1.1576601266860962;
  for (let corner = 0; corner < si.length; corner++) {
    const s = si[corner], d = di[corner];
    assert.ok(s < sv.length / 3 && d < dv.length / 3);
    assert.ok(Math.abs(sv[s * 3] * scale - dv[d * 3]) < 0.000002);
    assert.ok(Math.abs(-sv[s * 3 + 2] * scale - dv[d * 3 + 1]) < 0.000002);
    assert.ok(Math.abs(sv[s * 3 + 1] * scale - dv[d * 3 + 2]) < 0.000002);
    assert.equal(su[s * 2], du[d * 2]);
    assert.equal(su[s * 2 + 1], du[d * 2 + 1]);
  }
}
