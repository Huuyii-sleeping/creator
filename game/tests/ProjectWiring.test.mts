import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

interface SerializedObject {
  __type__?: string;
  [key: string]: unknown;
}

const SCENE_UUID = "ee3c2a5f-487b-45da-b8f0-b9159563e604";
const BOOTSTRAP_UUID = "3c54f849-9acb-42b3-a3b4-12c895bf4e2c";

function compressUuid(uuid: string): string {
  const base64 =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const hex = uuid.replaceAll("-", "");
  let result = hex.slice(0, 5);
  for (let index = 5; index < hex.length; index += 3) {
    const value = Number.parseInt(hex.slice(index, index + 3), 16);
    result += base64[value >> 6] + base64[value & 63];
  }
  return result;
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

test("Boot scene and preview settings use the same scene UUID", async () => {
  const [sceneMeta, preview] = await Promise.all([
    readJson<{ uuid: string }>("assets/scenes/Boot.scene.meta"),
    readJson<{ previewConfig: { start_scene: string } }>(
      "settings/v2/packages/preview.json",
    ),
  ]);

  assert.equal(sceneMeta.uuid, SCENE_UUID);
  assert.equal(preview.previewConfig.start_scene, SCENE_UUID);
});

test("Boot scene mounts GameBootstrap and contains camera and light", async () => {
  const [scene, bootstrapMeta] = await Promise.all([
    readJson<SerializedObject[]>("assets/scenes/Boot.scene"),
    readJson<{ uuid: string }>("assets/scripts/core/GameBootstrap.ts.meta"),
  ]);

  assert.equal(bootstrapMeta.uuid, BOOTSTRAP_UUID);
  assert.ok(scene.some((item) => item.__type__ === "cc.SceneAsset"));
  assert.ok(scene.some((item) => item.__type__ === "cc.Scene"));
  assert.ok(scene.some((item) => item.__type__ === "cc.Camera"));
  assert.ok(scene.some((item) => item.__type__ === "cc.DirectionalLight"));
  assert.ok(
    scene.some((item) => item.__type__ === compressUuid(BOOTSTRAP_UUID)),
  );
});

test("all serialized scene references point at valid object indices", async () => {
  const scene = await readJson<SerializedObject[]>("assets/scenes/Boot.scene");
  const references: number[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (typeof record.__id__ === "number") {
        references.push(record.__id__);
      }
      Object.values(record).forEach(visit);
    }
  };
  visit(scene);

  assert.ok(references.length > 0);
  for (const reference of references) {
    assert.ok(reference >= 0 && reference < scene.length);
  }
});

test("runtime materials load a PBR effect with a safe Web fallback", async () => {
  const [source, bootstrap, anchor] = await Promise.all([
    readFile("assets/scripts/world/RuntimeAssets.ts", "utf8"),
    readFile("assets/scripts/core/GameBootstrap.ts", "utf8"),
    readJson<{ _effectAsset: { __uuid__: string } }>(
      "assets/resources/materials/StandardAnchor.mtl",
    ),
  ]);

  assert.equal(
    anchor._effectAsset.__uuid__,
    "c8f66d17-351a-48da-a12c-0212d28575c4",
  );
  assert.match(bootstrap, /resources\.load\("materials\/StandardAnchor"/);
  assert.match(source, /setRuntimeStandardMaterial/);
  assert.match(source, /standardMaterialTemplate\?\.validate\(\)/);
  assert.match(source, /material\.copy\(standardMaterialTemplate/);
  assert.match(source, /setProperty\("mainColor"/);
  assert.match(source, /effectName: "builtin-unlit"/);
  assert.match(source, /setProperty\("mainColor", options\.color\)/);
  assert.doesNotMatch(source, /effectName: "builtin-standard"/);
});

test("asset-driven court visual keeps simplified collisions and a fallback", async () => {
  const [bootstrap, builder, modelMeta] = await Promise.all([
    readFile("assets/scripts/core/GameBootstrap.ts", "utf8"),
    readFile("assets/scripts/world/CourtBuilder.ts", "utf8"),
    readJson<{
      subMetas: Record<string, { importer: string; name: string }>;
    }>("assets/resources/models/CampusCourtVisual.glb.meta"),
  ]);

  assert.match(
    bootstrap,
    /resources\.load\(\s*"models\/CampusCourtVisual\/CampusCourtVisual",\s*Prefab/,
  );
  assert.match(bootstrap, /courtBuilder\.buildCollisionWorld\(layout\)/);
  assert.match(bootstrap, /this\.configureVisualShadows\(visual\)/);
  assert.match(bootstrap, /MeshRenderer\.ShadowCastingMode\.ON/);
  assert.match(bootstrap, /MeshRenderer\.ShadowReceivingMode\.ON/);
  assert.match(bootstrap, /courtBuilder\.build\(layout\)/);
  assert.match(builder, /public buildCollisionWorld/);
  assert.match(builder, /GroundCollision/);
  assert.match(builder, /segment\.thickness/);
  assert.ok(
    Object.values(modelMeta.subMetas).some(
      (meta) =>
        meta.importer === "gltf-scene" &&
        meta.name === "CampusCourtVisual.prefab",
    ),
  );
});

test("clear morning weather preset owns lighting, fog and shadows", async () => {
  const [source, environmentMeta] = await Promise.all([
    readFile("assets/scripts/world/WeatherSystem.ts", "utf8"),
    readJson<{
      userData: { type: string; isRGBE: boolean };
      subMetas: Record<string, { importer: string; name: string }>;
    }>("assets/resources/environment/RustigKoppieMorning.hdr.meta"),
  ]);

  assert.match(source, /id: "clear-morning"/);
  assert.match(source, /timeLabel: "上午 09:30"/);
  assert.match(source, /globals\.fog\.enabled = true/);
  assert.match(source, /globals\.shadows\.type = SHADOW_MAP_TYPE/);
  assert.match(source, /globals\.shadows\.shadowMapSize = 2048/);
  assert.match(source, /ambient\.skyIllum =/);
  assert.match(source, /sunIlluminance: 125_000/);
  assert.match(source, /shadowPcf = 3/);
  assert.match(source, /sun\.shadowSaturation =/);
  assert.match(source, /sun\.csmLevel = 3/);
  assert.match(source, /buildMorningClouds/);
  assert.match(
    source,
    /"environment\/RustigKoppieMorning\/textureCube",\s*TextureCube/,
  );
  assert.match(source, /Camera\.ClearFlag\.SKYBOX/);
  assert.match(source, /AUTOGEN_HEMISPHERE_DIFFUSE_WITH_REFLECTION/);
  assert.match(source, /ToneMappingType\.DEFAULT/);
  assert.equal(environmentMeta.userData.type, "texture cube");
  assert.equal(environmentMeta.userData.isRGBE, true);
  assert.ok(
    Object.values(environmentMeta.subMetas).some(
      (meta) =>
        meta.importer === "erp-texture-cube" && meta.name === "textureCube",
    ),
  );
});

test("desktop cinematic pipeline enables HDR post processing", async () => {
  const [engineSettings, buildConfig, bootstrap, postProcess] = await Promise.all([
    readJson<{
      macroConfig: Record<string, unknown>;
      modules: {
        graphics: { pipeline: string };
        configs: {
          migrationsConfig: {
            cache: Record<string, { _value: boolean; _option?: string }>;
            includeModules: string[];
          };
        };
      };
    }>("settings/v2/packages/engine.json"),
    readJson<{
      customPipeline: boolean;
      renderPipeline: string;
      includeModules: string[];
    }>("build-configs/web-desktop-cinematic.json"),
    readFile("assets/scripts/core/GameBootstrap.ts", "utf8"),
    readFile("assets/scripts/world/CinematicPostProcess.ts", "utf8"),
  ]);
  const config = engineSettings.modules.configs.migrationsConfig;

  assert.equal(engineSettings.modules.graphics.pipeline, "custom-pipeline");
  assert.equal(engineSettings.macroConfig.CUSTOM_PIPELINE_NAME, "Forward");
  assert.equal(engineSettings.macroConfig.ENABLE_FLOAT_OUTPUT, true);
  assert.equal(config.cache["custom-pipeline-post-process"]?._value, true);
  assert.equal(config.cache["render-pipeline"]?._option, "custom-pipeline");
  assert.ok(config.includeModules.includes("custom-pipeline"));
  assert.ok(config.includeModules.includes("custom-pipeline-post-process"));
  assert.doesNotMatch(config.includeModules.join(","), /legacy-pipeline/);
  assert.equal(buildConfig.customPipeline, true);
  assert.equal(buildConfig.renderPipeline, "custom-pipeline");
  assert.ok(buildConfig.includeModules.includes("custom-pipeline"));
  assert.ok(buildConfig.includeModules.includes("custom-pipeline-post-process"));
  assert.doesNotMatch(buildConfig.includeModules.join(","), /legacy-pipeline/);

  assert.match(bootstrap, /Camera\.Aperture\.F11_0/);
  assert.match(bootstrap, /Camera\.Shutter\.D250/);
  assert.match(bootstrap, /installCinematicPostProcess\(camera\)/);
  assert.match(postProcess, /rendering\.setCustomPipeline\(/);
  assert.match(postProcess, /new postProcess\.PostProcessBuilder\(\)/);
  assert.match(postProcess, /postProcess\.HBAO/);
  assert.doesNotMatch(postProcess, /postProcess\.TAA/);
  assert.match(postProcess, /postProcess\.Bloom/);
  assert.doesNotMatch(postProcess, /postProcess\.FSR/);
  assert.match(postProcess, /bloom\.useHdrIlluminance = true/);
  assert.match(postProcess, /camera\.usePostProcess = true/);
});

test("Web build uses the frameless full-viewport presentation", async () => {
  const [template, styles] = await Promise.all([
    readFile("build-templates/web-desktop/index.ejs", "utf8"),
    readFile("build-templates/web-desktop/style.css", "utf8"),
  ]);

  assert.doesNotMatch(template, /Created with/);
  assert.doesNotMatch(template, /class="header"/);
  assert.match(styles, /place-items: center/);
  assert.match(styles, /aspect-ratio: 4 \/ 3/);
});

test("Pointer Lock failure keeps the drag-to-look fallback usable", async () => {
  const source = await readFile("assets/scripts/platform/WebInput.ts", "utf8");

  assert.match(source, /request\.catch\(\(\) => undefined\)/);
  assert.match(source, /Drag-to-look remains available/);
});
