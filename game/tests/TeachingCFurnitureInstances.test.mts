import assert from'node:assert/strict';
import{test}from'node:test';
import{readFile}from'node:fs/promises';
import{createHash}from'node:crypto';
import{createRoomFurniture,createRoomFurnitureBoxes,furniturePoint,nearbyFurnitureRooms,validateFurnitureKit,type CRoom}from'../assets/scripts/world/TeachingCFurnitureInstances.ts';
const data=JSON.parse(await readFile('assets/resources/layouts/TeachingCPhysics.json','utf8')),rooms:CRoom[]=data.rooms;
const kit=validateFurnitureKit(JSON.parse(await readFile('assets/resources/art/TeachingCClassroom/FurnitureKit.json','utf8')));
test('whole C uses the approved reusable kit with provenance and bounded source geometry',async()=>{
 assert.equal(kit.sourceSha256,createHash('sha256').update(await readFile('assets/resources/art/TeachingCClassroom/ClassroomFurniture.glb')).digest('hex'));
 const seats=kit.parts.filter(p=>p.kind==='seat'),front=kit.parts.filter(p=>p.kind==='front');
 assert.ok(seats.reduce((n,p)=>n+p.indices.length/3,0)<5000);assert.ok(front.some(p=>p.material.includes('blank erased dark green board')));
 assert.equal(kit.boxes.filter(b=>b.kind==='seat').length,4);
 assert.throws(()=>validateFurnitureKit({...kit,parts:[{...kit.parts[0],indices:[999999]}]}));
 assert.throws(()=>validateFurnitureKit({...kit,boxes:[{...kit.boxes[0],size:[1,-1,1]}]}));
});
test('all 104 rooms retain their original 2832 seat centres, facing and floor heights',()=>{
 let seats=0;
 for(const room of rooms){
  const boxes=createRoomFurnitureBoxes(kit,room);assert.equal(boxes.length,room.interior.seats.length*4+5,room.name);
  const tops=boxes.filter(b=>/desk \d+ timber top/.test(b.name));assert.equal(tops.length,room.interior.seats.length);
  tops.forEach((b,i)=>{const seat=room.interior.seats[i];assert.ok(Math.hypot(b.center[0]-seat.deskM[0],b.center[2]-seat.deskM[2])<.001);assert.ok(Math.abs(b.center[1]-(room.centerM[1]+.736))<.001);});
  for(const seat of room.interior.seats){
   const p=furniturePoint([0,.44,.51],[seat.deskM[0],room.centerM[1],seat.deskM[2]],seat.frame);
   assert.ok(Math.hypot(...p.map((v,i)=>v-seat.chairM[i]))<1e-5,room.name+' chair facing');
  }
  seats+=tops.length;
 }
 assert.equal(seats,2832);
});
test('rectangle and curved room meshes fit existing walls and retain finite unit normals, UV and contact streams',()=>{
 for(const room of rooms.filter(r=>r.floor===0)){
  const meshes=createRoomFurniture(kit,room);assert.ok(meshes.length<=20,room.name);
  let count=0;
  for(const m of meshes){const n=m.positions.length/3;count+=m.indices.length/3;assert.ok(n<=60000);assert.equal(m.colors.length,n*4);assert.equal(m.uvs.length,n*2);assert.equal(m.normals.length,n*3);
   assert.ok(m.indices.every(i=>i>=0&&i<n));
   for(let i=0;i<n;i++){
    const [x,y,z]=m.positions.slice(i*3,i*3+3);assert.ok([x,y,z].every(Number.isFinite));assert.ok(y>=room.centerM[1]-.005&&y<room.centerM[1]+2.8,room.name+' floor');
    assert.ok(Math.abs(Math.hypot(...m.normals.slice(i*3,i*3+3))-1)<1e-4);
    const ao=m.colors[i*4];assert.ok(ao>=.279&&ao<=1);
    if(room.shape==='rectangle'){
     assert.ok(Math.abs(x-room.centerM[0])<room.widthM!/2-.04&&Math.abs(z-room.centerM[2])<room.depthM!/2-.04,room.name+' rectangle walls');
    }else{
     const dx=x-room.centerX!,r=Math.hypot(dx,z);let a=Math.atan2(z,dx);if(a<room.angleRange![0])a+=Math.PI*2;
     assert.ok(r>room.innerRadiusM!+.02&&r<room.outerRadiusM!-.04,room.name+' annulus');
     assert.ok(a>room.angleRange![0]+.002&&a<room.angleRange![1]-.002,room.name+' partition');
    }
   }
  }
  assert.ok(count<160000);
 }
});
test('streaming bounds active detail to the current floor and restores distant rooms',()=>{
 for(const room of rooms)for(const eyeHeight of [.98,1.7]){const p=[room.centerM[0],room.centerM[1]+eyeHeight,room.centerM[2]],selected=nearbyFurnitureRooms(rooms,p);
  assert.ok(selected.length<=2);assert.ok(selected.every(r=>r.floor===room.floor));if(room.name!=='1S08')assert.ok(selected.includes(room),room.name);
 }
 assert.deepEqual(nearbyFurnitureRooms(rooms,[0,1,100]),[]);
});

test('new furniture leaves the existing second-floor B-C bridge opening clear',()=>{
 const cut={min:[-32.29655121145939-1.82,3.9-.23,14.6],max:[-32.29655121145939+1.82,3.9+2.9,24.3]};
 let removed=0;
 for(const room of rooms.filter(r=>r.floor===1)){
  const before=createRoomFurnitureBoxes(kit,room),after=createRoomFurnitureBoxes(kit,room,[cut]);removed+=before.length-after.length;
  for(const b of after){const a=b.yaw*Math.PI/180,x=(Math.abs(Math.cos(a))*b.size[0]+Math.abs(Math.sin(a))*b.size[2])/2,z=(Math.abs(Math.sin(a))*b.size[0]+Math.abs(Math.cos(a))*b.size[2])/2;
   assert.ok(b.center[0]+x<=cut.min[0]||b.center[0]-x>=cut.max[0]||b.center[1]+b.size[1]/2<=cut.min[1]||b.center[1]-b.size[1]/2>=cut.max[1]||b.center[2]+z<=cut.min[2]||b.center[2]-z>=cut.max[2],room.name+' bridge collision clearance');
  }
  if(room.name==='2L01'||room.name==='2S01')for(const m of createRoomFurniture(kit,room,[cut]))for(let i=0;i<m.positions.length;i+=3){const p=m.positions.slice(i,i+3);assert.ok(p.some((v,k)=>v<=cut.min[k]||v>=cut.max[k]),room.name+' bridge visual clearance');}
 }
 assert.equal(removed,62,'bridge adaptation omits 13 complete seat pairs and the two fronts');
});
