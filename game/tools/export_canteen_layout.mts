import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,nextResolve){if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return nextResolve(`${specifier}.ts`,context);return nextResolve(specifier,context);}});
const l=await import("../assets/scripts/world/CampusCanteenLayout.ts"),g=await import("../assets/scripts/world/CampusCanteenGeometry.ts");
process.stdout.write(JSON.stringify({spec:l.CANTEEN_SPEC,origin:l.CANTEEN_ORIGIN,bounds:l.CANTEEN_BOUNDS,stairs:l.CANTEEN_STAIRS,
  baseHeight:l.CANTEEN_BASE_HEIGHT,entranceSpec:l.CANTEEN_ENTRANCE_SPEC,entranceSteps:l.CANTEEN_ENTRANCE_STEPS,doors:l.CANTEEN_DOORS,tables:l.CANTEEN_TABLES,booths:l.CANTEEN_BOOTHS,boothRows:l.CANTEEN_BOOTH_ROWS,
  servingWindows:l.CANTEEN_SERVING_WINDOWS,teacher:l.CANTEEN_TEACHER,teacherTables:l.CANTEEN_TEACHER_TABLES,
  teacherCounter:l.CANTEEN_TEACHER_COUNTER,teacherWindow:l.CANTEEN_TEACHER_WINDOW,aPlanter:l.CANTEEN_A_PLANTER,aPlanterNorth:l.CANTEEN_A_PLANTER_NORTH,
  thermosRack:l.CANTEEN_THERMOS_RACK,hotWaterBays:l.CANTEEN_HOT_WATER_BAYS,meshes:g.createCanteenBatches(l.CANTEEN_SHAPES)})+"\n");
