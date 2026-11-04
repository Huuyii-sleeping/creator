import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {POOL_GARDEN_SPEC, POOL_GARDEN_LAYOUT, POOL_GARDEN_BOXES, createGardenCollisionMeshes} = await import("../assets/scripts/world/CampusPoolGardenLayout.ts");
process.stdout.write(JSON.stringify({spec: POOL_GARDEN_SPEC, layout: POOL_GARDEN_LAYOUT, boxes: POOL_GARDEN_BOXES, collisionMeshes: createGardenCollisionMeshes()})+"\n");
