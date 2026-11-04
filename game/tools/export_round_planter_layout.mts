import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {ROUND_PLANTER_SPEC, ROUND_PLANTER_LAYOUT, BAMBOO_CLUSTERS, BAMBOO_STEMS, createRoundCollisionMeshes} = await import("../assets/scripts/world/CampusRoundPlanterLayout.ts");
process.stdout.write(JSON.stringify({spec: ROUND_PLANTER_SPEC, layout: ROUND_PLANTER_LAYOUT,
  bambooClusters: BAMBOO_CLUSTERS, bambooStems: BAMBOO_STEMS, collisionMeshes: createRoundCollisionMeshes()})+"\n");
