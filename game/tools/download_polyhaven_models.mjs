import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cacheRoot = resolve(projectRoot, ".asset-cache/cc0/polyhaven");
const assetIds = [
  "modular_chainlink_fence",
  "street_lamp_01",
  "modular_street_seating",
  "painted_wooden_bench",
  "metal_trash_can",
  "modular_urban_apartments_facade",
  "fire_hydrant",
  "water_manhole_cover",
  "planter_box_01",
  "shrub_02",
  "covered_car",
  "concrete_road_barrier",
  "modular_metal_gutter",
  "trashbag",
  "shrub_03",
  "grass_bermuda_01",
];
const supplementalBlendFiles = {
  modular_chainlink_fence: [
    "textures/modular_chainlink_fence_wire_alpha_1k.png",
  ],
};

async function md5(path) {
  try {
    return createHash("md5").update(await readFile(path)).digest("hex");
  } catch {
    return null;
  }
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${url}`);
  }
  return response.json();
}

async function downloadFile(record, path) {
  if ((await md5(path)) === record.md5) {
    process.stderr.write(`Verified ${path}\n`);
    return;
  }

  const response = await fetch(record.url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${record.url}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash("md5").update(bytes).digest("hex");
  if (digest !== record.md5) {
    throw new Error(`MD5 mismatch for ${record.url}: ${digest}`);
  }

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  process.stderr.write(`Downloaded ${path} (${bytes.length} bytes)\n`);
}

for (const assetId of assetIds) {
  const [files, info] = await Promise.all([
    fetchJson(`https://api.polyhaven.com/files/${assetId}`),
    fetchJson(`https://api.polyhaven.com/info/${assetId}`),
  ]);
  const gltf = files.gltf?.["1k"]?.gltf;
  if (!gltf) {
    throw new Error(`No 1K glTF package for ${assetId}`);
  }

  const assetRoot = resolve(cacheRoot, assetId);
  await mkdir(assetRoot, { recursive: true });
  await downloadFile(gltf, resolve(assetRoot, `${assetId}_1k.gltf`));
  for (const [relativePath, record] of Object.entries(gltf.include ?? {})) {
    await downloadFile(record, resolve(assetRoot, relativePath));
  }
  const blendPackage = files.blend?.["1k"]?.blend;
  for (const relativePath of supplementalBlendFiles[assetId] ?? []) {
    const record = blendPackage?.include?.[relativePath];
    if (!record) {
      throw new Error(`Missing supplemental file for ${assetId}: ${relativePath}`);
    }
    await downloadFile(record, resolve(assetRoot, relativePath));
  }
  await writeFile(
    resolve(assetRoot, "asset-info.json"),
    `${JSON.stringify(
      {
        id: assetId,
        name: info.name,
        authors: info.authors,
        categories: info.categories,
        source: `https://polyhaven.com/a/${assetId}`,
        license: "CC0 1.0 Universal",
      },
      null,
      2,
    )}\n`,
  );
}
