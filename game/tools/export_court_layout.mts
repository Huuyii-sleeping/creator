import { createCourtLayout } from "../assets/scripts/world/CourtLayout.ts";

// Blender builds its visual asset from the same placements as Cocos physics.
process.stdout.write(JSON.stringify(createCourtLayout())+"\n");
