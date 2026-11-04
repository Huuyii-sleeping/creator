import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const l = await import("../assets/scripts/world/CampusDormitoryLayout.ts");
process.stdout.write(JSON.stringify({spec: l.DORMITORY_SPEC, doorSpec:l.DORMITORY_DOOR_SPEC,furnitureSpec:l.DORMITORY_FURNITURE_SPEC, buildings: l.DORMITORY_BUILDINGS,
  rooms: l.DORMITORY_ROOMS, stairs: l.DORMITORY_STAIRS, paths: l.DORMITORY_PATHS,
  pathBoxes: l.DORMITORY_PATH_BOXES, bounds: l.DORMITORY_WORLD_BOUNDS, boxes: l.DORMITORY_BOXES})+"\n");
