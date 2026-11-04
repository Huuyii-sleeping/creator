import { registerHooks } from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const { CAMPUS_ENTRANCE_LAYOUT, isInsideEntrancePlanter } = await import("../assets/scripts/world/CampusEntranceLayout.ts");
const shrubs: Array<{x: number; z: number}> = [];
const p = CAMPUS_ENTRANCE_LAYOUT.planter;
for (let z = p.curve[0].z + 0.9; z < p.south - 0.7; z += 1.35) {
  const row = Math.round((z - p.curve[0].z) / 1.35);
  for (let x = p.west + 0.8 + (row % 2) * 0.55; x < p.east - 0.7; x += 1.35) {
    const ret = CAMPUS_ENTRANCE_LAYOUT.boundary.nameWall.return;
    const overlapsWallReturn = x + .7 > ret.west && z + .7 > ret.north;
    if (isInsideEntrancePlanter(x, z, 0.7) && !overlapsWallReturn) shrubs.push({x, z});
  }
}
process.stdout.write(JSON.stringify({...CAMPUS_ENTRANCE_LAYOUT, shrubs})+"\n");
