import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const {DORMITORY_BUILDINGS:buildings,DORMITORY_NORTH_PATH:road}=await import('../assets/scripts/world/CampusDormitoryLayout.ts');
const {CAMPUS_WORLD_BOUNDS:bounds}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {CANTEEN_ORIGIN:canteen}=await import('../assets/scripts/world/CampusCanteenLayout.ts');
const {TEACHING_A_ORIGIN:a}=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {MAIN_AVENUE_LAYOUT:avenue}=await import('../assets/scripts/world/CampusMainAvenueLayout.ts');
const {CAMPUS_GROUND_REGIONS:ground}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('selected upper block moves twelve metres north and northern road retains full clearance',()=>{
  for(const [id,oldZ] of [['C',-154.82],['B',-150.02],['A',-150.02]] as const)near(buildings.find(b=>b.id===id)!.z,oldZ-12);
  near(canteen.z,-192);near(a.z,-155.19310242291877);
  near(road.width,2.4);near(road.z,-203.22);near(bounds.north,-206.37365440327096);
  assert.ok(road.z-road.width/2-(bounds.north+.36)>1.5);
  for(const b of buildings)assert.ok(b.north>road.z+road.width/2);
});
test('D dormitory and gym follow the corridor north while neighbouring teaching sites stay fixed',async()=>{
  const dormD=buildings.find(b=>b.id==='D')!;
  near(dormD.z,-88.12);near(dormD.north-avenue.corridor.south,2.5);
  const {INDOOR_GYM_ORIGIN:gym}=await import('../assets/scripts/world/CampusIndoorGymLayout.ts');
  const {TEACHING_B_ORIGIN:b}=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
  const {TEACHING_C_ORIGIN:c}=await import('../assets/scripts/world/CampusTeachingCLayout.ts');
  const {OFFICE_D_ORIGIN:d}=await import('../assets/scripts/world/CampusOfficeDLayout.ts');
  near(gym.z,-47.38054862010595);near(gym.z-dormD.south,6.53945137989405);near(b.z,-168.37365440327096);
  near(c.z,-114.89655121145938);near(d.z,-29.6);
});
test('freed strip becomes continuous at-grade avenue while its southern edge stays fixed',()=>{
  near(avenue.road.south,-98.92);near(avenue.road.south-avenue.road.north,23.2);
  const regions=[avenue.ground,avenue.corridorExtensionGround,...ground];
  for(let x=avenue.road.west+.371;x<avenue.road.east;x+=2)for(let z=avenue.road.north+.371;z<-110.12;z+=2)
    assert.equal(regions.filter(r=>x>r.west&&x<r.east&&z>r.north&&z<r.south).length,1,`ground ownership ${x},${z}`);
});
