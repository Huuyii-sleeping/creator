import {TEACHING_A_PASSAGE,TEACHING_A_ORIGIN,TEACHING_A_ROOMS,TEACHING_A_SPEC} from "./CampusTeachingALayout";
import {teachingPolar} from "./CampusTeachingAGeometry";
import {TEACHING_A_SITE_REGIONS} from "./CampusTeachingASite";
export function createTeachingAMapElements():string {
  const s=TEACHING_A_SPEC,o=TEACHING_A_ORIGIN;
  const parts=[...TEACHING_A_SITE_REGIONS.map(b=>`<rect x="${b.west}" y="${b.north}" width="${b.east-b.west}" height="${b.south-b.north}" fill="${s.colors.concrete}"/>`),
    `<g transform="translate(${o.x},${o.z})"><circle r="28" fill="${s.colors.wall}" stroke="#8e774a" stroke-width=".3"/>`,
    `<circle r="19.25" fill="#d3e0e0" stroke="#858e88" stroke-width=".25"/><circle r="15.75" fill="${s.colors.concrete}" stroke="#858e88" stroke-width=".25"/>`];
  for(const room of TEACHING_A_ROOMS.filter(r=>r.floor===0))for(const a of [room.a,room.b]){
    const p=teachingPolar(a,19.25),q=teachingPolar(a,28);parts.push(`<path d="M${p[0]},${p[2]}L${q[0]},${q[2]}" stroke="#858e88" stroke-width=".18"/>`);
  }
  const p=teachingPolar(107,15.75),q=teachingPolar(163,15.75),r=teachingPolar(163,7.2),t=teachingPolar(107,7.2);
  parts.push(`<path d="M${p[0]},${p[2]}A15.75,15.75 0 0 1 ${q[0]},${q[2]}L${r[0]},${r[2]}A7.2,7.2 0 0 0 ${t[0]},${t[2]}Z" fill="#c1d7d8" stroke="#858e88" stroke-width=".25"/>`,
    `<circle r="5.8" fill="${s.colors.leaf}" stroke="#858e88" stroke-width=".3"/>`);
  const x=teachingPolar(TEACHING_A_PASSAGE.angle,TEACHING_A_PASSAGE.outsideRadius),y=teachingPolar(TEACHING_A_PASSAGE.angle,TEACHING_A_PASSAGE.insideRadius);parts.push(`<path d="M${x[0]},${x[2]}L${y[0]},${y[2]}" stroke="${s.colors.concrete}" stroke-width="${TEACHING_A_PASSAGE.width}"/>`,
    `<text x="0" y="-8" text-anchor="middle" font-size="3.2" font-weight="600" fill="#31484b">教学 A · 4层</text></g>`);
  return parts.join("");
}
