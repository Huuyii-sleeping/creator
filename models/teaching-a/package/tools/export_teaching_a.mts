import {registerHooks} from "node:module";
import {writeFileSync} from "node:fs";
registerHooks({resolve(specifier,context,next){if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return next(`${specifier}.ts`,context);return next(specifier,context);}});
const layout=await import("../assets/scripts/world/CampusTeachingALayout.ts"),geometry=await import("../assets/scripts/world/CampusTeachingAGeometry.ts");
const data={spec:layout.TEACHING_A_SPEC,origin:layout.TEACHING_A_ORIGIN,groundBounds:layout.TEACHING_A_GROUND_BOUNDS,rooms:layout.TEACHING_A_ROOMS,doors:layout.TEACHING_A_DOORS,stairs:layout.TEACHING_A_STAIRS,destinations:layout.TEACHING_A_DESTINATIONS,meshes:geometry.createTeachingBatches(layout.TEACHING_A_SHAPES)};
if(!process.argv[2])throw new Error("Pass the output JSON file path");
writeFileSync(process.argv[2],JSON.stringify(data));
process.stdout.write(JSON.stringify({rooms:data.rooms.length,doors:data.doors.length,stairs:data.stairs.length,batches:data.meshes.length,triangles:data.meshes.reduce((n,m)=>n+m.indices.length/3,0)})+"\n");
