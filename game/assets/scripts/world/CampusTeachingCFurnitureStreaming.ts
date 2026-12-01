import {_decorator,BoxCollider,Component,find,JsonAsset,Material,Mesh,MeshRenderer,Node,resources,utils,Vec3,warn}from'cc';
import {CampusTeachingCClassroomFurniture}from'./CampusTeachingCClassroomFurniture';
import {TEACHING_C_ORIGIN}from'./CampusTeachingCSiteLayout';
import {teachingBridgeCuts}from'./CampusTeachingBridgeLayout';
import {createRoomFurniture,createRoomFurnitureBoxes,nearbyFurnitureRooms,validateFurnitureKit,type CRoom,type FurnitureKit}from'./TeachingCFurnitureInstances';
const{ccclass}=_decorator;
interface RoomState{room:CRoom;node:Node;meshes:Mesh[];original:Node[];lastUsed:number;}
/** Shared kit/materials, room batches, and bounded near-room physics. */
@ccclass('CampusTeachingCFurnitureStreaming')
export class CampusTeachingCFurnitureStreaming extends Component{
 public ready=false;public totalRooms=0;public activeRooms:string[]=[];
 private rooms:CRoom[]=[];private kit:FurnitureKit|null=null;private cache=new Map<string,RoomState>();private materials=new Map<string,Material>();
 private originals=new Map<string,Node[]>();private parent:Node|null=null;private clock=0;private baseline=false;
 private shadowOptimized=false;
 public getRoom(name:string):CRoom|undefined{return this.rooms.find(r=>r.name===name);}
 public begin(rooms:CRoom[]):void{
  this.rooms=rooms;this.totalRooms=rooms.length;
  this.baseline=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('furniture')==='baseline';
  this.shadowOptimized=typeof window==='undefined'||new URLSearchParams(window.location.search).get('refine')!=='baseline';
  if(this.baseline)return;
  const visit=(n:Node):void=>{if(n.name==='BuildingGeometry')this.parent=n;const m=/^ClassroomInterior_(\d[NSLR]\d\d)_/.exec(n.name);if(m){const a=this.originals.get(m[1])??[];a.push(n);this.originals.set(m[1],a);}n.children.forEach(visit);};visit(this.node);
  // Far-room proxy furniture still receives building shadows. Only detailed
  // near rooms cast furniture shadows, avoiding distant hidden caster work.
  if(this.shadowOptimized)for(const nodes of this.originals.values())for(const n of nodes){const r=n.getComponent(MeshRenderer);if(r)r.shadowCastingMode=MeshRenderer.ShadowCastingMode.OFF;}
  resources.load('art/TeachingCClassroom/FurnitureKit',JsonAsset,(error,asset)=>{if(!this.isValid)return;if(error){warn('C furniture kit unavailable; retaining original classrooms.',error);return;}try{this.kit=validateFurnitureKit(asset.json);}catch(e){warn('C furniture kit invalid; retaining original classrooms.',e);}});
  this.schedule(this.refresh,.2);
 }
 private refresh():void{
  if(!this.kit||!this.parent||!this.node.getComponent(CampusTeachingCClassroomFurniture)?.ready)return;
  if(!this.materials.size){
   const source=this.node.getComponentsInChildren(MeshRenderer).filter(r=>r.node.name.startsWith('ClassroomV4_'));
   if(!source.length||!source.every(r=>r.sharedMaterials[0]?.name.startsWith('ClassroomV4-')))return;
   for(const r of source){const m=r.sharedMaterials[0];if(m)this.materials.set(m.name.replace(/^ClassroomV4-/,''),m);}
   if(!this.kit.parts.every(p=>this.materials.has(p.material)))return;
  }
  this.ready=true;this.clock++;
  const player=find('PlayerRoot',this.node.scene),camera=find('Main Camera',this.node.scene),anchor=player?.activeInHierarchy?player:camera;
  if(!anchor)return;const w=anchor.worldPosition,p=[w.z-TEACHING_C_ORIGIN.z,w.y,TEACHING_C_ORIGIN.x-w.x];
  const wanted=nearbyFurnitureRooms(this.rooms,p),names=new Set(wanted.map(r=>r.name));
  for(const state of this.cache.values())if(state.node.active&&!names.has(state.room.name)){state.node.active=false;this.original(state,true);}
  // At most one room allocation per tick; previous geometry remains until ready.
  const missing=wanted.find(r=>!this.cache.has(r.name));if(missing)this.buildRoom(missing);
  for(const room of wanted){const s=this.cache.get(room.name);if(s){s.node.active=true;s.lastUsed=this.clock;this.original(s,false);}}
  this.activeRooms=Array.from(this.cache.values()).filter(s=>s.node.active).map(s=>s.room.name);
  for(const s of Array.from(this.cache.values()).filter(s=>!s.node.active).sort((a,b)=>a.lastUsed-b.lastUsed)){
   if(this.cache.size<=4)break;s.node.destroy();s.meshes.forEach(m=>m.destroy());this.cache.delete(s.room.name);
  }
 }
 private original(s:RoomState,active:boolean):void{for(const n of s.original)n.active=active;}
 private buildRoom(room:CRoom):void{
  const node=new Node('RealisticFurniture_'+room.name);node.active=false;this.parent!.addChild(node);const meshes:Mesh[]=[];
  try{
   const cuts=room.floor===1?teachingBridgeCuts('C'):[];
   for(const part of createRoomFurniture(this.kit!,room,cuts)){
    const mesh=utils.createMesh(part,undefined,{calculateBounds:true});meshes.push(mesh);const n=new Node(room.name+'_'+part.material);node.addChild(n);
    const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.setMaterial(this.materials.get(part.material)!,0);r.shadowCastingMode=MeshRenderer.ShadowCastingMode.ON;r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
   }
   for(const [i,b]of createRoomFurnitureBoxes(this.kit!,room,cuts).entries()){
    const n=new Node(`FurnitureCollision_${room.name}_${i}`);node.addChild(n);n.setPosition(new Vec3(...b.center));n.setRotationFromEuler(0,b.yaw,0);n.addComponent(BoxCollider).size=new Vec3(...b.size);
   }
   const original=(this.originals.get(room.name)??[]).filter(n=>/_(board|chair|frame|metal|screen|screenText|wood)(-physics)?$/.test(n.name));
   this.cache.set(room.name,{room,node,meshes,original,lastUsed:this.clock});
  }catch(error){node.destroy();meshes.forEach(m=>m.destroy());warn('C room furniture failed; retaining original '+room.name,error);}
 }
 protected onDestroy():void{for(const s of this.cache.values()){this.original(s,true);s.node.destroy();s.meshes.forEach(m=>m.destroy());}this.cache.clear();}
}
