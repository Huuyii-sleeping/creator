import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const {HOT_WATER_HOUSE_SPEC:s,HOT_WATER_HOUSE_BOUNDS:b,HOT_WATER_HOUSE_ORIGIN:o,HOT_WATER_HOUSE_BOXES:boxes,HOT_WATER_HOUSE_TAPS:taps,createHotWaterHouseMapElements}=await import('../assets/scripts/world/CampusHotWaterHouseLayout.ts');
const {createHotWaterHouseGeometry}=await import('../assets/scripts/world/CampusHotWaterHouseGeometry.ts');
const {DORMITORY_NORTH_PATH:road}=await import('../assets/scripts/world/CampusDormitoryLayout.ts');
const {TEACHING_A_ORIGIN:a,TEACHING_A_SPEC}=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {CAMPUS_WORLD_BOUNDS}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
function blocked(x:number,z:number):boolean {
  return boxes.some(b=>b.collision&&b.position[1]+b.size[1]/2>.08&&b.position[1]-b.size[1]/2<1.8&&
    Math.hypot(Math.max(0,Math.abs(x-b.position[0])-b.size[0]/2),Math.max(0,Math.abs(z-b.position[2])-b.size[2]/2))<.45-1e-8);
}
test('marked house site preserves the full northern road and passage behind A',()=>{
  assert.ok(b.north-s.roofOverhangM>road.z+road.width/2+1);
  assert.ok(b.north>CAMPUS_WORLD_BOUNDS.north);
  const nearest=Math.hypot(Math.max(b.west-a.x,0,a.x-b.east),Math.max(b.north-a.z,0,a.z-b.south));
  assert.ok(nearest>TEACHING_A_SPEC.outerRadius+1.6+3,'clear passage outside A perimeter plants');
  for(let x=-2;x<11;x+=.1)assert.ok(!blocked(x,road.z-o.z));
});
test('south door is a real at-grade opening and east taps have continuous capsule access',()=>{
  for(let z=9.5;z<14;z+=.05)for(const x of [s.widthM/2-.25,s.widthM/2,s.widthM/2+.25])assert.ok(!blocked(x,z),`${x},${z}`);
  for(let z=0;z<13;z+=.05)assert.ok(!blocked(s.widthM+1.8,z));
  for(let x=-1;x<10;x+=.05)assert.ok(!blocked(x,13.7));
  assert.equal(taps.length,5);assert.ok(taps.every(p=>p.x>s.widthM&&p.y>1&&p.y<1.4));
  assert.ok(blocked(s.widthM,1));assert.ok(blocked(s.widthM+.8,6),'trough remains solid');
});
test('map appends the house after existing locations and shares the rendered building footprint',()=>{
  const all=createMapDestinations(createCourtLayout()),points=all.filter(p=>p.group==='热水房');
  assert.equal(all[309].id,'indoor-gym-south-door');assert.equal(all[310].id,'hot-water-house-east-taps');assert.equal(points.length,2);
  for(const p of points){assert.ok(isWithinMapWorld(p.position));assert.ok(!blocked(p.position.x-o.x,p.position.z-o.z));}
  assert.match(createHotWaterHouseMapElements(),/一层热水房，南门，东墙热水龙头/);
});
test('house geometry stays finite and batched, with upward roof surfaces',()=>{
  const batches=createHotWaterHouseGeometry();assert.ok(batches.size<=11);
  for(const g of batches.values()){assert.ok(g.positions.every(Number.isFinite));assert.equal(g.normals.length,g.positions.length);assert.ok(g.indices.every(i=>i>=0&&i<g.positions.length/3));}
  const roof=batches.get('roof')!;assert.ok(roof.normals.some((n,i)=>i%3===1&&n>.8));
});
