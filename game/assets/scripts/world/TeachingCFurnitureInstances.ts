/** Approved furniture in a reusable right-handed u/y/v classroom frame. */
export interface CSeat {deskM:number[];chairM:number[];frame:number[];}
export interface CRoom {name:string;floor:number;shape:string;centerM:number[];widthM?:number;depthM?:number;centerX?:number;angleRange?:number[];innerRadiusM?:number;outerRadiusM?:number;doorLabels:string[];interior:{seats:CSeat[];boardFrame:number[];boardScale:number};}
export interface KitPart {kind:'seat'|'front';material:string;positions:number[];normals:number[];uvs:number[];colors:number[];indices:number[];}
export interface KitBox {kind:'seat'|'front';name:string;center:number[];size:number[];}
export interface FurnitureKit {version:number;sourceSha256:string;parts:KitPart[];boxes:KitBox[];}
export interface RoomMesh {material:string;positions:number[];normals:number[];uvs:number[];colors:number[];indices:number[];}
export interface RoomBox {name:string;center:number[];size:number[];yaw:number;}
export interface FurniturePassage {min:readonly number[];max:readonly number[];}
export function validateFurnitureKit(data:unknown):FurnitureKit {
 const k=data as FurnitureKit;
 if(!k||k.version!==1||!Array.isArray(k.parts)||k.parts.length<8||k.parts.length>32||!Array.isArray(k.boxes)||k.boxes.length!==9)throw Error('Invalid C furniture kit');
 for(const p of k.parts){const n=p.positions?.length/3;
  if(['seat','front'].indexOf(p.kind)<0||!p.material||!Number.isInteger(n)||n<1||n>10000||p.normals?.length!==n*3||p.uvs?.length!==n*2||p.colors?.length!==n*4||!p.indices?.length||p.indices.length%3||
   ![p.positions,p.normals,p.uvs,p.colors].every(a=>a.every(Number.isFinite))||!p.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw Error('Invalid C furniture kit geometry');
 }
 for(const b of k.boxes)if(['seat','front'].indexOf(b.kind)<0||!b.name||b.center?.length!==3||b.size?.length!==3||!b.center.every(Number.isFinite)||!b.size.every(v=>Number.isFinite(v)&&v>0&&v<6))throw Error('Invalid C furniture kit collision');
 return k;
}
function instances(room:CRoom,kind:'seat'|'front') {
 const y=room.centerM[1];
 return kind==='seat'?room.interior.seats.map(s=>({origin:[s.deskM[0],y,s.deskM[2]],frame:s.frame,scale:1})):
 [{origin:[room.interior.boardFrame[0],y,room.interior.boardFrame[1]],frame:room.interior.boardFrame,scale:room.interior.boardScale}];
}
function clearInstances(kit:FurnitureKit,room:CRoom,kind:'seat'|'front',passages:readonly FurniturePassage[]){
 const all=instances(room,kind);if(!passages.length)return all;
 if(passages.every(c=>room.centerM[0]+10<c.min[0]||room.centerM[0]-10>c.max[0]||room.centerM[2]+10<c.min[2]||room.centerM[2]-10>c.max[2]||room.centerM[1]+3<c.min[1]||room.centerM[1]>c.max[1]))return all;
 return all.filter(instance=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const part of kit.parts.filter(p=>p.kind===kind)){
   const scale=kind==='front'&&Math.max(...part.positions.filter((_,i)=>i%3===2))<.6?instance.scale:1;
   for(let i=0;i<part.positions.length;i+=3){const p=furniturePoint(part.positions.slice(i,i+3),instance.origin,instance.frame,scale);for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}}
  }
  // Existing bridge passages take priority. Remove complete props touching the
  // cut, avoiding half desks and mismatched collision fragments at the bridge.
  return passages.every(c=>[0,1,2].some(k=>max[k]<=c.min[k]||min[k]>=c.max[k]));
 });
}
export function furniturePoint(p:number[],origin:number[],f:number[],scale=1):number[]{
 return [origin[0]+p[0]*scale*f[2]+p[2]*f[4],origin[1]+p[1],origin[2]+p[0]*scale*f[3]+p[2]*f[5]];
}
export function createRoomFurniture(kit:FurnitureKit,room:CRoom,passages:readonly FurniturePassage[]=[]):RoomMesh[]{
 const out:RoomMesh[]=[],current=new Map<string,RoomMesh>();
 const seatInstances=clearInstances(kit,room,'seat',passages),frontInstances=clearInstances(kit,room,'front',passages);
 for(const part of kit.parts){
  const count=part.positions.length/3;
  const board=part.kind==='front'&&part.positions.every((v,i)=>i%3!==2||v<.6);
  for(const instance of part.kind==='seat'?seatInstances:frontInstances){
   let mesh=current.get(part.material);
   if(!mesh||mesh.positions.length/3+count>60000){mesh={material:part.material,positions:[],normals:[],uvs:[],colors:[],indices:[]};current.set(part.material,mesh);out.push(mesh);}
   const base=mesh.positions.length/3,f=instance.frame,scale=board?instance.scale:1,o=instance.origin;
   // Write scalar streams directly: avoid two temporary arrays per vertex.
   for(let i=0;i<count;i++){
    const j=i*3,u=part.positions[j]*scale,v=part.positions[j+2];
    mesh.positions.push(o[0]+u*f[2]+v*f[4],o[1]+part.positions[j+1],o[2]+u*f[3]+v*f[5]);
    const x=part.normals[j]/scale,y=part.normals[j+1],z=part.normals[j+2],length=Math.hypot(x,y,z);
    mesh.normals.push((x*f[2]+z*f[4])/length,y/length,(x*f[3]+z*f[5])/length);
   }
   for(const value of part.uvs)mesh.uvs.push(value);
   for(const value of part.colors)mesh.colors.push(value);
   for(const index of part.indices)mesh.indices.push(base+index);
  }
 }

 return out;
}
export function createRoomFurnitureBoxes(kit:FurnitureKit,room:CRoom,passages:readonly FurniturePassage[]=[]):RoomBox[]{
 const boxes:RoomBox[]=[];
 const seatInstances=clearInstances(kit,room,'seat',passages),frontInstances=clearInstances(kit,room,'front',passages);
 for(const b of kit.boxes)for(const i of b.kind==='seat'?seatInstances:frontInstances){
  const scale=b.kind==='front'&&b.center[2]<.6?i.scale:1;
  boxes.push({name:b.name,center:furniturePoint(b.center,i.origin,i.frame,scale),size:[b.size[0]*scale,b.size[1],b.size[2]],yaw:-Math.atan2(i.frame[3],i.frame[2])*180/Math.PI});
 }return boxes;
}
/** Includes visible furniture before reaching a doorway; never eagerly builds 104 rooms. */
export function nearbyFurnitureRooms(rooms:CRoom[],p:number[],limit=2):CRoom[]{
 const floor=Math.max(0,Math.min(3,Math.floor((p[1]-.3)/3.6)));
 return rooms.filter(r=>r.name!=='1S08'&&r.floor===floor)
 .map(r=>({r,d:Math.hypot(r.centerM[0]-p[0],r.centerM[2]-p[2])}))
 .filter(v=>v.d<23).sort((a,b)=>a.d-b.d).slice(0,limit).map(v=>v.r);
}
