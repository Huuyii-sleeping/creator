import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const {TEACHING_A_ORIGIN:a}=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {TEACHING_B_ORIGIN:b}=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
const {TEACHING_C_ORIGIN:c,TEACHING_C_SPEC:cs,TEACHING_C_WEST:cWest}=await import('../assets/scripts/world/CampusTeachingCSiteLayout.ts');
const {BUILDING_PLANTER_SEGMENTS:beds,buildingPlanterPolygon}=await import('../assets/scripts/world/CampusBuildingPlanterLayout.ts');
const l=await import('../assets/scripts/world/CampusTeachingCLandscapeLayout.ts');
const {DORMITORY_NORTH_PATH:road}=await import('../assets/scripts/world/CampusDormitoryLayout.ts');
const {CAMPUS_WORLD_BOUNDS:world}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {OFFICE_D_ORIGIN:d}=await import('../assets/scripts/world/CampusOfficeDLayout.ts');

test('three teaching reference centres share one east/west line, retaining A and equal clear road widths',()=>{
  assert.equal(a.z,b.z);assert.equal(a.z,c.z-cs.straightLengthM/2);
  assert.deepEqual(a,{x:11,z:-155.19310242291877});
  assert.ok(Math.abs(b.x-82.71)<1e-8);assert.ok(Math.abs(c.x-150.41)<1e-8);
  assert.equal(d.x,c.x);assert.ok(Math.abs(d.z+29.6)<1e-8);
});

test('full 2.5m vehicle strips clear every perimeter bed, C plaza and stair-side bed',()=>{
  const aEast=a.x+29.6,bWest=b.x-33.6,bEast=b.x+33.6,cBedWest=cWest-1.59;
  assert.ok(Math.abs((bWest-aEast)-(cBedWest-bEast))<1e-8,'A/B and B/C have equal clear widths');
  assert.ok(bWest-aEast>=8.5,'A/B road widened to match B/C');
  assert.ok(cBedWest-bEast>=8.5,'B/C has space beside the west entrance steps');
  const polygons=[...beds.map(buildingPlanterPolygon),...l.TEACHING_C_PLANTERS.map(l.landscapeRectangle),
    ...l.TEACHING_C_CURVED_PLANTERS.map(p=>p.polygon),l.landscapeRectangle(l.TEACHING_C_PLAZA)];
  for(const [x,south] of [[(aEast+bWest)/2,a.z+45],[(bEast+cBedWest)/2,c.z+60]]){
    const swept=l.landscapeRectangle({west:x-1.25,east:x+1.25,north:a.z-38,south});
    for(const polygon of polygons)assert.ok(l.landscapePolygonArea(l.clipLandscapePolygon(polygon,swept))<1e-7,'no planting bed in vehicle envelope');
  }
});

test('shortened northern plaza keeps both entrances, trees and the northern road clear',()=>{
  const p=l.TEACHING_C_PLAZA,s=l.TEACHING_C_LANDSCAPE_SPEC;
  const capNorth=c.z-cs.straightLengthM/2-cs.outerRadiusM-s.wallFaceOffsetM-s.planterWidthM;
  assert.ok(capNorth-p.south>2.7,'walkway between plaza and C north planting bed');
  assert.ok(p.north>road.z+road.width/2+2,'northern road is not consumed by plaza');
  assert.ok(road.z-road.width/2>world.north+.36+1.5,'northern wall clearance retained');
  assert.equal(road.width,2.4);assert.ok(p.south-p.north>15.9);
  for(const tree of l.TEACHING_C_PLAZA_TREES){
    assert.ok(tree.z-tree.crownRadiusM>p.north&&tree.z+tree.crownRadiusM<p.south);
    assert.ok(tree.x-tree.crownRadiusM>p.west&&tree.x+tree.crownRadiusM<p.east);
    const crown=tree.crownRadiusM+.1;
    const envelope=l.landscapeRectangle({west:tree.x-crown,east:tree.x+crown,north:tree.z-crown,south:tree.z+crown});
    for(const entry of l.TEACHING_C_PLAZA_ENTRANCES)assert.ok(l.landscapePolygonArea(l.clipLandscapePolygon(envelope,entry))<1e-7);
  }
});
