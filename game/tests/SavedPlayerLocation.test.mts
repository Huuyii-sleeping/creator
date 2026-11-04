import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";

registerHooks({resolve(specifier,context,nextResolve){
  if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return nextResolve(`${specifier}.ts`,context);
  return nextResolve(specifier,context);
}});
const {PLAYER_LOCATION_KEY,PlayerLocationStore,createSavedPlayerLocation,readSavedPlayerLocation,
  isPlayerLocationPersistenceEnabled,playerLocationCandidates,savedPlayerLocationFromFragment}=await import("../assets/scripts/world/SavedPlayerLocation.ts");
const bounds={west:-500,east:100,north:-400,south:100};
const record={version:1 as const,position:{x:-60.2,y:5.18,z:-120.7,yawDeg:135},view:{yawDeg:210,pitchDeg:-32},savedAt:123456};
function storage(initial:string|null=null){
  const data=new Map<string,string>();if(initial!==null)data.set(PLAYER_LOCATION_KEY,initial);
  return {getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
}

test("a checkpoint preserves exact horizontal position, floor height, heading and camera pose",()=>{
  for(const y of [.98,2.45,5.18,16.98,100]){
    const expected={...record,position:{...record.position,y}};
    assert.deepEqual(createSavedPlayerLocation(expected.position,expected.view,expected.savedAt,bounds),expected);
    const local=storage(),session=storage(),store=new PlayerLocationStore(local,session);
    assert.equal(store.save(expected,bounds),true);
    assert.deepEqual(store.load(bounds),expected);
    assert.deepEqual(JSON.parse(local.getItem(PLAYER_LOCATION_KEY)!),expected);
    assert.equal(local.getItem(PLAYER_LOCATION_KEY),session.getItem(PLAYER_LOCATION_KEY));
  }
});

test("unbounded engine angles are normalized when captured without changing the view direction",()=>{
  for(const [angle,expected]of [[-721,359],[-360,0],[360,0],[1081,1]]){
    const saved=createSavedPlayerLocation({...record.position,yawDeg:angle},{...record.view,yawDeg:angle},record.savedAt,bounds)!;
    assert.equal(saved.position.yawDeg,expected);assert.equal(saved.view.yawDeg,expected);
  }
});

test("malformed, unsupported and non-finite checkpoints cannot relocate the player",()=>{
  for(const invalid of [null,[],"record",5,{}, {...record,version:2},{...record,savedAt:-1},
    {...record,position:null},{...record,view:[]}, {...record,savedAt:Infinity}])assert.equal(readSavedPlayerLocation(invalid,bounds),null);
  for(const key of ["x","y","z","yawDeg"]){
    for(const value of [NaN,Infinity,-Infinity,"1",null])assert.equal(readSavedPlayerLocation({...record,position:{...record.position,[key]:value}},bounds),null);
  }
  for(const patch of [{x:-501},{x:101},{z:-401},{z:101},{y:-3.01},{y:100.01},{yawDeg:-1},{yawDeg:360}])
    assert.equal(readSavedPlayerLocation({...record,position:{...record.position,...patch}},bounds),null);
  for(const patch of [{yawDeg:NaN},{yawDeg:Infinity},{yawDeg:-1},{yawDeg:360},{pitchDeg:-55.01},{pitchDeg:12.01},{pitchDeg:"0"}])
    assert.equal(readSavedPlayerLocation({...record,view:{...record.view,...patch}},bounds),null);
  assert.equal(createSavedPlayerLocation({...record.position,yawDeg:Infinity},record.view,record.savedAt,bounds),null);
});

test("invalid saves leave the previous valid checkpoint intact",()=>{
  const session=storage(JSON.stringify(record)),store=new PlayerLocationStore(null,session);
  assert.equal(store.save({...record,position:{...record.position,y:NaN}},bounds),false);
  assert.deepEqual(store.load(bounds),record);
});

test("each existing tab resumes its own checkpoint even if another tab saves later",()=>{
  const local=storage(),sessionA=storage(),sessionB=storage();
  const tabA=new PlayerLocationStore(local,sessionA),tabB=new PlayerLocationStore(local,sessionB);
  const second={...record,position:{...record.position,x:-250,y:13.78},savedAt:123457};
  assert.equal(tabA.save(record,bounds),true);assert.equal(tabB.save(second,bounds),true);
  assert.deepEqual(tabA.load(bounds),record);assert.deepEqual(tabB.load(bounds),second);
  assert.deepEqual(new PlayerLocationStore(local,storage()).load(bounds),second);
});

test("bad session data falls back to local storage; bad data in both starts fresh",()=>{
  for(const bad of ["{broken",JSON.stringify({...record,version:3}),JSON.stringify({...record,position:{...record.position,x:9999}})]){
    assert.deepEqual(new PlayerLocationStore(storage(JSON.stringify(record)),storage(bad)).load(bounds),record);
    assert.equal(new PlayerLocationStore(storage(bad),storage(bad)).load(bounds),null);
  }
});

test("blocked or quota-limited storage does not stop play or prevent the other area from working",()=>{
  const blocked={getItem:(_key:string):string|null=>{throw new Error("blocked");},setItem:(_key:string,_value:string)=>{throw new Error("quota");}};
  for(const [local,session]of [[blocked,storage()],[storage(),blocked]]){
    const store=new PlayerLocationStore(local,session);assert.equal(store.save(record,bounds),true);assert.deepEqual(store.load(bounds),record);
  }
  for(const [local,session]of [[null,null],[blocked,blocked]]){
    const store=new PlayerLocationStore(local,session);assert.equal(store.save(record,bounds),false);assert.equal(store.load(bounds),null);
  }
});

test("diagnostic pages are isolated while version query strings share the normal checkpoint",()=>{
  for(const search of ["?qa=canteen","?v=next&qa=dormitory&subset=stairs","?qa=","?qa"])
    assert.equal(isPlayerLocationPersistenceEnabled(search),false);
  for(const search of ["","?v=old","?v=new","?subset=stairs","?qaOther=true"])
    assert.equal(isPlayerLocationPersistenceEnabled(search),true);
});

test("recovery tries the saved point first, then nearby positions on the same floor without mutating it",()=>{
  const p=structuredClone(record.position),candidates=playerLocationCandidates(p,bounds);
  assert.deepEqual(candidates[0],p);assert.equal(candidates.length,33);assert.notEqual(candidates[0],p);
  let previousRadius=0;
  for(const candidate of candidates){
    const radius=Math.hypot(candidate.x-p.x,candidate.z-p.z);
    assert.ok(radius>=previousRadius-1e-10);assert.ok(radius<=3+1e-10);previousRadius=radius;
    assert.equal(candidate.y,p.y);assert.equal(candidate.yawDeg,p.yawDeg);
  }
  assert.deepEqual(p,record.position);
  // A closed door through the original x leaves valid candidates on either side.
  assert.ok(candidates.some(candidate=>candidate.x<p.x-.6));assert.ok(candidates.some(candidate=>candidate.x>p.x+.6));
});

test("nearby recovery never offers positions outside the campus boundary",()=>{
  const candidates=playerLocationCandidates({...record.position,x:bounds.west,z:bounds.north},bounds);
  assert.ok(candidates.length>1);assert.ok(candidates.length<33);
  assert.ok(candidates.every(p=>p.x>=bounds.west&&p.x<=bounds.east&&p.z>=bounds.north&&p.z<=bounds.south));
});

test("a one-time upgrade fragment restores a valid virtual placement and rejects invalid encodings",()=>{
  const fragment="#resume="+encodeURIComponent(JSON.stringify(record));
  assert.deepEqual(savedPlayerLocationFromFragment(fragment,bounds),record);
  for(const invalid of ["","#other=value","#resume=","#resume=%zz","#resume=%7B","#resume=null",
    "#resume="+encodeURIComponent(JSON.stringify({...record,position:{...record.position,x:9999}}))])
    assert.equal(savedPlayerLocationFromFragment(invalid,bounds),null);
});
