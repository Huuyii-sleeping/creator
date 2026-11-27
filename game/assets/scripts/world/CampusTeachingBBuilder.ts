import {subtractMeshBoxes} from "./MeshBoxCut";
import {teachingBridgeCuts,teachingBridgeDoorRemoved,type BridgeBuilding} from "./CampusTeachingBridgeLayout";
import {_decorator,Color,Component,EventKeyboard,game,gfx,input,Input,KeyCode,Material,Mesh,MeshCollider,MeshRenderer,Node,Prefab,instantiate,sys,utils} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {createRuntimeMaterial} from "./RuntimeAssets";
import {TEACHING_B_ORIGIN,TEACHING_B_SITE_REGIONS} from "./CampusTeachingBLayout";
import {groundSurfaceMeshData,tileGroundRegions} from "./GroundSurfaceGeometry";
const {ccclass}=_decorator;
export interface TeachingBMesh {name:string;material:string;positions:number[];normals:number[];indices:number[];collision?:boolean;}
export interface TeachingBDoor {id:string;label:string;floor:number;position:number[];center:number[];width:number;angle:number;parts:TeachingBMesh[];}
export interface TeachingBuildingPlacement {origin:{x:number;z:number};yawDeg:number;label:string;siteGround:{positions:number[];normals:number[];indices:number[]};hideCourtyard:boolean;bridgeBuilding?:BridgeBuilding;}
export interface TeachingBPhysics {sourceSha256:string;colors:Record<string,string>;batches:TeachingBMesh[];doors:TeachingBDoor[];}
interface DoorGroup {label:string;floor:number;x:number;y:number;z:number;width:number;normalX:number;normalZ:number;open:boolean;progress:number;direction:number;leaves:Array<{pivot:Node;angle:number}>;}
@ccclass("CampusTeachingBBuilder")
export class CampusTeachingBBuilder extends Component {
  private meshes:Mesh[]=[];
  private replacedBatches=new Set<string>();
  private removedDoors=new Set<string>();
  private materials=new Map<string,Material>();
  private doors:DoorGroup[]=[];
  private actor:Node|null=null;
  private motor:PlayerController|null=null;
  private nearest:DoorGroup|null=null;
  private hint:HTMLDivElement|null=null;
  private held=false;
  private blockedTime=0;
  private colors:Record<string,string>={};
  private origin=TEACHING_B_ORIGIN;
  private yawDeg=0;
  private buildingLabel="教学B楼";
  private hideCourtyard=true;
  private localActor():{x:number;z:number}{
    const p=this.actor!.worldPosition,dx=p.x-this.origin.x,dz=p.z-this.origin.z,a=this.yawDeg*Math.PI/180;
    return {x:Math.cos(a)*dx-Math.sin(a)*dz,z:Math.sin(a)*dx+Math.cos(a)*dz};
  }
  private readonly blur=():void=>{this.held=false;};
  private readonly down=(event:EventKeyboard):void=>{
    if(event.keyCode!==KeyCode.KEY_E||this.held)return;this.held=true;
    const d=this.nearest;if(!d||!this.actor||this.motor?.isMovementPaused)return;
    const local=this.localActor(),x=local.x-d.x,z=local.z-d.z;
    const normal=x*d.normalX+z*d.normalZ,along=x*d.normalZ-z*d.normalX;
    if(d.open&&Math.abs(normal)<.95&&Math.abs(along)<d.width/2+.5){this.blockedTime=2;return;}
    if(!d.open)d.direction=normal>0?-1:1;
    d.open=!d.open;
  };
  private readonly up=(event:EventKeyboard):void=>{if(event.keyCode===KeyCode.KEY_E)this.held=false;};
  public build(prefab:Prefab|null,data:TeachingBPhysics,placement?:TeachingBuildingPlacement):void {
    if(placement){this.origin=placement.origin;this.yawDeg=placement.yawDeg;this.buildingLabel=placement.label;this.hideCourtyard=placement.hideCourtyard;}
    this.colors={...data.colors,concrete:"#b9bcb5"};
    this.node.setPosition(this.origin.x,0,this.origin.z);
    const ground=placement?.siteGround??groundSurfaceMeshData(tileGroundRegions(TEACHING_B_SITE_REGIONS).map(b=>({west:b.west-TEACHING_B_ORIGIN.x,east:b.east-TEACHING_B_ORIGIN.x,north:b.north-TEACHING_B_ORIGIN.z,south:b.south-TEACHING_B_ORIGIN.z})));
    this.addMesh(this.node,{name:"TeachingBSiteGround",material:"concrete",...ground},true,true);
    const modelRoot=new Node("BuildingGeometry");this.node.addChild(modelRoot);modelRoot.setRotationFromEuler(0,this.yawDeg,0);
    const bridgeBuilding=placement?placement.bridgeBuilding:"B",cuts=bridgeBuilding?teachingBridgeCuts(bridgeBuilding):[];
    const adapted=data.batches.map(batch=>subtractMeshBoxes(batch,cuts));
    adapted.forEach((batch,i)=>{if(batch!==data.batches[i])this.replacedBatches.add(batch.name);});
    if(bridgeBuilding)for(const leaf of data.doors){
      if(teachingBridgeDoorRemoved(bridgeBuilding,[leaf.position[0]+leaf.center[0],leaf.position[1]+1.2,leaf.position[2]+leaf.center[2]]))this.removedDoors.add(leaf.id);
    }
    let visual:Node|null=null;
    const pivots=new Map<string,Node>();
    if(prefab){visual=instantiate(prefab);modelRoot.addChild(visual);this.configure(visual,pivots);}
    // Physics is exported from the same GLB, with long horizontal triangles subdivided.
    for(const batch of adapted)if(batch.indices.length&&(batch.collision!==false||!visual||this.replacedBatches.has(batch.name)))this.addMesh(modelRoot,batch,batch.collision!==false,!visual||this.replacedBatches.has(batch.name));
    const groups=new Map<string,TeachingBDoor[]>();
    for(const leaf of data.doors){if(this.removedDoors.has(leaf.id))continue;const group=groups.get(leaf.label)??[];group.push(leaf);groups.set(leaf.label,group);}
    for(const [label,leaves]of groups){
      const first=leaves[0],len=Math.hypot(first.center[0],first.center[2]);
      const d:DoorGroup={label,floor:first.floor,x:0,y:first.position[1],z:0,width:0,normalX:-first.center[2]/len,normalZ:first.center[0]/len,open:false,progress:0,direction:1,leaves:[]};
      for(const leaf of leaves){
        let pivot=pivots.get(leaf.id);
        if(!pivot){pivot=new Node(leaf.id);modelRoot.addChild(pivot);pivot.setPosition(leaf.position[0],leaf.position[1],leaf.position[2]);for(const part of leaf.parts)this.addMesh(pivot,part,false,true);}
        d.x+=(leaf.position[0]+leaf.center[0])/leaves.length;d.z+=(leaf.position[2]+leaf.center[2])/leaves.length;d.width+=leaf.width;
        const merged:TeachingBMesh={name:"DoorCollision",material:"frame",positions:[],normals:[],indices:[]};
        for(const part of leaf.parts){const offset=merged.positions.length/3;merged.positions.push(...part.positions);merged.normals.push(...part.normals);merged.indices.push(...part.indices.map(i=>i+offset));}
        this.addMesh(pivot,merged,true,false);d.leaves.push({pivot,angle:leaf.angle});
      }
      this.doors.push(d);
    }
  }
  private addMesh(parent:Node,data:TeachingBMesh,collision:boolean,visible:boolean):void {
    const mesh=utils.createMesh(data,undefined,{calculateBounds:true});this.meshes.push(mesh);
    const n=new Node(data.name+(collision?"-physics":""));parent.addChild(n);
    if(collision){const c=n.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;}
    if(visible){const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(data.material);r.shadowCastingMode=/glass|floor|yard|concrete/.test(data.material)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;}
  }
  private configure(n:Node,pivots:Map<string,Node>):void {
    if(this.removedDoors.has(n.name)){n.active=false;return;}
    if(this.replacedBatches.has(n.name)){const r=n.getComponent(MeshRenderer);if(r)r.enabled=false;}
    if(this.hideCourtyard&&n.name==="Courtyard_yard"){n.active=false;return;}
    if(n.name.startsWith("Door_"))pivots.set(n.name,n);
    const r=n.getComponent(MeshRenderer);
    if(r){r.shadowCastingMode=/_glass$|_roofglass$|_floor$/.test(n.name)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;if(n.name.endsWith("_glass"))r.material=this.material("glass");if(n.name.endsWith("_roofglass")){r.material=this.material("roofglass");r.getMaterialInstance(0)?.overridePipelineStates({rasterizerState:{cullMode:gfx.CullMode.NONE}});}}
    n.children.forEach(child=>this.configure(child,pivots));
  }
  private material(key:string):Material {
    const existing=this.materials.get(key);if(existing)return existing;
    const glass=key==="glass"||key==="roofglass";
    const hex=this.colors[key]??"#c7c8c0",color=new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),key==="roofglass"?48:glass?100:255);
    const m=createRuntimeMaterial({name:"TeachingB-"+key,color,transparent:glass,roughness:glass?.18:.78,metallic:key==="metal"?.5:0});
    this.materials.set(key,m);return m;
  }
  public bindPlayer(actor:Node,motor:PlayerController):void {
    this.actor=actor;this.motor=motor;
    if(sys.isBrowser&&game.canvas?.parentElement){this.hint=document.createElement("div");this.hint.setAttribute("aria-live","polite");Object.assign(this.hint.style,{position:"absolute",left:"50%",bottom:"24px",transform:"translateX(-50%)",padding:"9px 15px",borderRadius:"8px",background:"rgba(250,249,242,.94)",color:"#294f53",font:"14px/1.5 system-ui,sans-serif",pointerEvents:"none",zIndex:"12",display:"none"});game.canvas.parentElement.appendChild(this.hint);}
  }
  public setDoorOpen(label:string,open:boolean):void {const d=this.doors.find(d=>d.label===label);if(d){d.open=open;d.progress=open?1:0;d.direction=1;this.pose(d);}}
  public getDoorState(label:string):{open:boolean;progress:number}|null {const d=this.doors.find(d=>d.label===label);return d?{open:d.open,progress:d.progress}:null;}
  private pose(d:DoorGroup):void {for(const leaf of d.leaves)leaf.pivot.setRotationFromEuler(0,leaf.angle*d.direction*d.progress,0);}
  protected update(dt:number):void {
    if(!this.actor)return;
    const p=this.actor.worldPosition,{x,z}=this.localActor(),paused=this.motor?.isMovementPaused;
    this.nearest=null;let distance=Infinity;
    for(const d of this.doors){
      const dd=Math.hypot(x-d.x,z-d.z);
      if(!paused&&Math.abs(p.y-(d.y+.98))<.9&&dd<d.width/2+1.65&&dd<distance){this.nearest=d;distance=dd;}
      if(!paused){const next=Math.max(0,Math.min(1,d.progress+(d.open?1:-1)*dt*2));if(next!==d.progress){d.progress=next;this.pose(d);}}
    }
    if(!paused)this.blockedTime=Math.max(0,this.blockedTime-dt);
    if(this.hint){this.hint.style.display=this.nearest&&!paused?"block":"none";if(this.nearest)this.hint.textContent=this.blockedTime>0?"请先离开门口，再关门":`E · ${this.nearest.open?"关门":"开门"} · ${this.buildingLabel} · ${this.doorLabel(this.nearest.label)}`;}
  }
  private doorLabel(label:string):string {
    if(label.startsWith("Office_"))return label.slice(7)+"办公室";
    if(label.startsWith("Classroom_")){const room=label.slice(10).replace(/_(Front|Rear)$/,"");return room+"教室"+(label.endsWith("_Front")?" · 前门":label.endsWith("_Rear")?" · 后门":"");}
    if(label.startsWith("SouthUpperGlass_"))return "二层南入口玻璃门";
    if(label.startsWith("SouthwestCorridor_"))return "西南通口侧门";
    if(label==="MainEntrance")return "西侧正门";
    if(label.startsWith("RearLeft"))return "北端后门";
    if(label.startsWith("RearRight"))return "南端后门";
    return "庭院玻璃门";
  }
  protected onEnable():void {input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.addEventListener("blur",this.blur);}
  protected onDisable():void {input.off(Input.EventType.KEY_DOWN,this.down,this);input.off(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.removeEventListener("blur",this.blur);if(this.hint)this.hint.style.display="none";}
  protected onDestroy():void {this.hint?.remove();this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
