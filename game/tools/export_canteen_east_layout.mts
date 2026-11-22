import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,nextResolve){if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return nextResolve(specifier+".ts",context);return nextResolve(specifier,context);}});
const l=await import("../assets/scripts/world/CampusCanteenEastLayout.ts"),g=await import("../assets/scripts/world/CampusCanteenEastGeometry.ts"),c=await import("../assets/scripts/world/CampusCanteenLayout.ts");
process.stdout.write(JSON.stringify({spec:l.CANTEEN_EAST_SPEC,colors:c.CANTEEN_SPEC.colors,boiler:l.CANTEEN_EAST_BOILER,garden:l.CANTEEN_EAST_GARDEN,
  road:l.CANTEEN_EAST_ROAD,doors:l.CANTEEN_EAST_DOORS,windows:l.CANTEEN_EAST_WINDOWS,paths:l.CANTEEN_EAST_PATHS,entrances:l.CANTEEN_EAST_ENTRANCES,
  plants:l.CANTEEN_EAST_PLANTS,stripPlanters:l.CANTEEN_EAST_PLANTERS,stripPlants:l.CANTEEN_EAST_STRIP_PLANTS,
  stripPlanterSpec:l.CANTEEN_EAST_PLANTER_SPEC,mapPoints:l.CANTEEN_EAST_MAP_POINTS,meshes:g.createCanteenEastBatches()})+"\n");
