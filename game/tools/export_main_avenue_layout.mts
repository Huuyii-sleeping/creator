import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {MAIN_AVENUE_LAYOUT, MAIN_AVENUE_SPEC, MAIN_AVENUE_BOXES, createAvenueBumpMeshes, createAvenueTrunkMeshes} = await import("../assets/scripts/world/CampusMainAvenueLayout.ts");
process.stdout.write(JSON.stringify({spec: MAIN_AVENUE_SPEC, layout: MAIN_AVENUE_LAYOUT, boxes: MAIN_AVENUE_BOXES,
  bumpMeshes: createAvenueBumpMeshes(), trunkMeshes: createAvenueTrunkMeshes()})+"\n");
