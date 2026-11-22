import {registerHooks} from "node:module";
import {writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes("/assets/scripts/")&&s.startsWith(".")&&!s.endsWith(".ts")?s+".ts":s,c);}});
const {INDOOR_GYM_SPEC:spec,INDOOR_GYM_BOUNDS:bounds,INDOOR_GYM_ORIGIN:origin,createIndoorGymCollisions}=await import("../assets/scripts/world/CampusIndoorGymLayout.ts");
writeFileSync(fileURLToPath(new URL("indoor-gym-layout.json",import.meta.url)),JSON.stringify({spec,bounds,origin,collisions:createIndoorGymCollisions()},null,2)+"\n");
