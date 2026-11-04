// Rebuild the small portable baseline only from the original supplied source.
// Run from game/ after restoring the ignored user GLB and FBX source caches.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { loadGlb, digest, suppliedSha256, textureHashes, cornerFingerprints, validateSourceGeometry } from "../tests/AvatarMeshReference.mts";

const source = await loadGlb(".asset-cache/user-character/UserCharacter-original.glb");
const derived = await loadGlb("assets/resources/models/UserCharacter.glb");
validateSourceGeometry(source, derived);
const motionSources: Record<string, string> = {};
for (const clip of ["Walk", "Run"]) {
  const key = clip.toLowerCase();
  const config = JSON.parse(await readFile(`tools/user-${key}-source.json`, "utf8")) as { file: string; sha256: string };
  assert.equal(digest(await readFile(config.file)), config.sha256);
  const reference = JSON.parse(await readFile(`tools/user-${key}-reference.json`, "utf8")) as { source_sha256: string };
  assert.equal(reference.source_sha256, config.sha256);
  motionSources[clip] = config.sha256;
}
const reference = {
  provenance: "Original GLB SHA checked; all 4,499,262 indexed corners compared within 2e-6m after axis/height normalization; UVs and PNGs exact. FBX source hashes checked against recorded motion references. No source asset copied into this fixture.",
  sourceSha256: suppliedSha256,
  scale: 1.85 / 1.1576601266860962,
  axisMapping: ["x", "-z", "y"],
  textureSha256: textureHashes(source),
  geometry: cornerFingerprints(derived),
  motionSources,
};
await writeFile(new URL("../tests/fixtures/avatar-source-reference.json", import.meta.url), JSON.stringify(reference, null, 2) + "\n");
process.stdout.write("Original source comparisons passed; portable avatar baseline written.\n");
