import {subtractMeshBoxes} from "./MeshBoxCut";
import {teachingBridgeCuts,teachingBridgeDoorRemoved} from "./CampusTeachingBridgeLayout";
import {_decorator,Color,Component,EventKeyboard,game,input,Input,KeyCode,Material,Mesh,MeshCollider,MeshRenderer,Node,PointLight,Prefab,instantiate,sys,utils} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {createRuntimeMaterial} from "./RuntimeAssets";
import {createTeachingBatches,teachingBox,teachingPolar,type TeachingShape} from "./CampusTeachingAGeometry";
import {TEACHING_A_DOORS,TEACHING_A_ORIGIN,TEACHING_A_ROOMS,TEACHING_A_SPEC,teachingFloor,type TeachingDoor,type TeachingMaterial} from "./CampusTeachingALayout";
import {TEACHING_A_LOCAL_GROUND_TILES,TEACHING_A_SITE_SHAPES} from "./CampusTeachingASite";
import {groundSurfaceMeshData} from "./GroundSurfaceGeometry";
const {ccclass}=_decorator;
interface DoorState {spec:TeachingDoor;open:boolean;progress:number;direction:number;leaves:Array<{pivot:Node;visual:Node;sign:number}>;}

@ccclass("CampusTeachingABuilder")
export class CampusTeachingABuilder extends Component {
  private readonly meshes:Mesh[]=[];
  private readonly palette=new Map<TeachingMaterial,Material>();
  private readonly doors:DoorState[]=[];
  private readonly floors:Node[]=[];
  private readonly lights:PointLight[]=[];
  private actor:Node|null=null;
  private motor:PlayerController|null=null;
  private nearest:DoorState|null=null;
  private hint:HTMLDivElement|null=null;
  private held=false;
  private messageTime=0;
  private readonly blur=():void=>{this.held=false;};
  private readonly down=(event:EventKeyboard):void=>{
    if(event.keyCode!==KeyCode.KEY_E||this.held)return;this.held=true;
    const d=this.nearest;if(!d||!this.actor||this.motor?.isMovementPaused)return;
    const p=this.actor.worldPosition,x=p.x-TEACHING_A_ORIGIN.x-d.spec.x,z=p.z-TEACHING_A_ORIGIN.z-d.spec.z,a=d.spec.yaw*Math.PI/180;
    const along=x*Math.cos(a)-z*Math.sin(a),normal=x*Math.sin(a)+z*Math.cos(a);
    if(d.open&&Math.abs(normal)<.95&&Math.abs(along)<d.spec.width/2+.5){this.messageTime=2;return;}
    if(!d.open)d.direction=normal>0?-1:1;
    d.open=!d.open;
  };
  private readonly up=(event:EventKeyboard):void=>{if(event.keyCode===KeyCode.KEY_E)this.held=false;};
  public build(prefab:Prefab|null):void {
    this.node.setPosition(TEACHING_A_ORIGIN.x,0,TEACHING_A_ORIGIN.z);
    const cuts=teachingBridgeCuts("A");
    const buildingShapes=TEACHING_A_SITE_SHAPES.map(s=>s.floor===1?{...s,mesh:subtractMeshBoxes(s.mesh,cuts)}:s);
    const groundMesh=utils.createMesh(groundSurfaceMeshData(TEACHING_A_LOCAL_GROUND_TILES),undefined,{calculateBounds:true});
    this.meshes.push(groundMesh);
    const ground=new Node("TeachingASiteGround");this.node.addChild(ground);
    const groundRenderer=ground.addComponent(MeshRenderer);groundRenderer.mesh=groundMesh;groundRenderer.material=this.material("concrete");
    groundRenderer.shadowCastingMode=MeshRenderer.ShadowCastingMode.OFF;groundRenderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
    const groundCollider=ground.addComponent(MeshCollider);groundCollider.convex=false;groundCollider.mesh=groundMesh;
    for(const b of createTeachingBatches(buildingShapes,true)){
      const mesh=utils.createMesh(b,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(b.name);this.node.addChild(n);const c=n.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;
    }
    if(prefab){
      const visual=instantiate(prefab);this.node.addChild(visual);this.configure(visual,true);
      // Replace second-floor batches to cut the matching visible and physical passage.
      for(const batch of createTeachingBatches(buildingShapes.filter(s=>s.floor===1))){
        const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
        const n=new Node("BridgeAdapted-"+batch.name);this.node.addChild(n);
        const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as TeachingMaterial);this.configure(n);
      }
      // Rebuild the small terrain batches so only the duplicate standalone planter is omitted.
      for(const batch of createTeachingBatches(buildingShapes.filter(s=>s.role==="terrain"))){
        const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
        const n=new Node("Site-"+batch.name);this.node.addChild(n);
        const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as TeachingMaterial);this.configure(n);
      }
      const content=visual.getChildByName("CampusTeachingAVisual")??visual;
      for(let f=0;f<4;f++){const n=content.getChildByName(`Interior-${f}`);if(n)this.floors.push(n);}
    }else {
      const visual=new Node("CampusTeachingAVisual");this.node.addChild(visual);
      for(let f=0;f<4;f++){const n=new Node(`Interior-${f}`);visual.addChild(n);this.floors.push(n);}
      for(const batch of createTeachingBatches(buildingShapes)){
        const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
        const n=new Node(batch.role==="terrain"?"Site-"+batch.name:batch.name);(batch.role==="interior"?this.floors[batch.floor]:visual).addChild(n);
        const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as TeachingMaterial);this.configure(n);
      }
    }
    for(const spec of TEACHING_A_DOORS){
      if(teachingBridgeDoorRemoved("A",[spec.x,spec.y+1.2,spec.z]))continue;
      const state:DoorState={spec,open:false,progress:0,direction:1,leaves:[]};this.doors.push(state);
      const w=spec.width/(spec.double?2:1),a=spec.yaw*Math.PI/180;
      for(const sign of spec.double?[1,-1]:[1]){
        const pivot=new Node(`TeachingDoor-${spec.id}-${sign}`);this.node.addChild(pivot);
        const offset=-sign*spec.width/2;pivot.setPosition(spec.x+offset*Math.cos(a),spec.y,spec.z-offset*Math.sin(a));pivot.setRotationFromEuler(0,spec.yaw,0);
        const visual=new Node("DoorVisual");pivot.addChild(visual);state.leaves.push({pivot,visual,sign});
        const parts:TeachingShape[]=[];
        const part=(name:string,u:number,y:number,width:number,height:number,depth:number,material:TeachingMaterial):void=>{parts.push({name,mesh:teachingBox([sign*u,y,0],[width,height,depth]),material,floor:spec.floor,role:"interior",visual:true,collision:false});};
        for(const u of [.045,w-.045])part("Stile",u,spec.height/2,.09,spec.height,.075,spec.wood?"door":"frame");
        for(const y of [.05,1.15,spec.height-.05])part("Rail",w/2,y,w,.1,.075,spec.wood?"door":"frame");
        if(spec.wood)part("WoodPanel",w/2,.60,w-.18,1.1,.065,"door");
        part("Glass",w/2,spec.wood?(1.25+spec.height-.13)/2:spec.height/2,w-.18,spec.wood?spec.height-1.38:spec.height-.2,.018,"glass");
        part("Handle",w-.17,1.05,.034,.32,.135,"metal");
        for(const batch of createTeachingBatches(parts)){
          const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
          const n=new Node(batch.name);visual.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as TeachingMaterial);this.configure(n);
        }
        const mesh=utils.createMesh(teachingBox([sign*w/2,spec.height/2,0],[w,spec.height,.075]),undefined,{calculateBounds:true});this.meshes.push(mesh);
        const c=pivot.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;
      }
    }
    for(let i=0;i<4;i++){
      const n=new Node(`TeachingRoomLight-${i}`);this.node.addChild(n);n.active=false;
      const light=n.addComponent(PointLight);light.range=12;light.luminousFlux=1000;light.color=new Color(245,241,224);this.lights.push(light);
    }
  }
  public bindPlayer(actor:Node,motor:PlayerController):void {
    this.actor=actor;this.motor=motor;
    if(sys.isBrowser&&game.canvas?.parentElement){
      this.hint=document.createElement("div");this.hint.setAttribute("aria-live","polite");
      Object.assign(this.hint.style,{position:"absolute",left:"50%",bottom:"24px",transform:"translateX(-50%)",padding:"9px 15px",borderRadius:"8px",background:"rgba(250,249,242,.94)",color:"#294f53",font:"14px/1.5 system-ui,sans-serif",pointerEvents:"none",zIndex:"12",display:"none"});
      game.canvas.parentElement.appendChild(this.hint);
    }
  }
  public setDoorOpen(id:string,open:boolean):void {const d=this.doors.find(d=>d.spec.id===id);if(d){d.open=open;d.progress=open?1:0;d.direction=1;this.pose(d);}}
  public getDoorState(id:string):{open:boolean;progress:number}|null {const d=this.doors.find(d=>d.spec.id===id);return d?{open:d.open,progress:d.progress}:null;}
  private pose(d:DoorState):void {for(const leaf of d.leaves)leaf.pivot.setRotationFromEuler(0,d.spec.yaw+leaf.sign*d.direction*90*d.progress,0);}
  protected update(dt:number):void {
    if(!this.actor)return;
    const p=this.actor.worldPosition,x=p.x-TEACHING_A_ORIGIN.x,z=p.z-TEACHING_A_ORIGIN.z,r=Math.hypot(x,z),paused=this.motor?.isMovementPaused;
    const floor=Math.max(0,Math.min(3,Math.floor((p.y-.9-TEACHING_A_SPEC.firstFloor)/3.6)));
    this.floors.forEach((n,f)=>n.active=r<36&&Math.abs(f-floor)<=1);
    const rooms=TEACHING_A_ROOMS.filter(room=>room.floor===floor).sort((a,b)=>{
      const aa=teachingPolar(a.center,23.6),bb=teachingPolar(b.center,23.6);return Math.hypot(aa[0]-x,aa[2]-z)-Math.hypot(bb[0]-x,bb[2]-z);
    });
    this.lights.forEach((light,i)=>{light.node.active=r<33;if(rooms[i])light.node.setPosition(...teachingPolar(rooms[i].center,23.6,teachingFloor(floor)+3.18));});
    this.nearest=null;let distance=Infinity;
    for(const d of this.doors){
      const near=r<35&&Math.abs(d.spec.floor-floor)<=1;for(const leaf of d.leaves)leaf.visual.active=near;
      const dd=Math.hypot(x-d.spec.x,z-d.spec.z);
      if(!paused&&Math.abs(p.y-(d.spec.y+.98))<.9&&dd<d.spec.width/2+1.65&&dd<distance){this.nearest=d;distance=dd;}
      if(!paused){const next=Math.max(0,Math.min(1,d.progress+(d.open?1:-1)*dt*2));if(next!==d.progress){d.progress=next;this.pose(d);}}
    }
    if(!paused)this.messageTime=Math.max(0,this.messageTime-dt);
    if(this.hint){this.hint.style.display=this.nearest&&!paused?"block":"none";if(this.nearest)this.hint.textContent=this.messageTime>0?"请先离开门口，再关门":`E · ${this.nearest.open?"关门":"开门"} · ${this.nearest.spec.label}`;}
  }
  private configure(root:Node,packaged=false):void {
    // Replace packaged terrain with the site ground and retained central planter above.
    if(packaged&&(/^TeachingA_1_(shell|interior)_/.test(root.name)||/^TeachingA_-1_terrain_/.test(root.name))){root.active=false;return;}
    const r=root.getComponent(MeshRenderer);if(r){r.shadowCastingMode=/_glass_|_concrete_|_floor_/.test(root.name)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;if(/_concrete_/.test(root.name))r.material=this.material("concrete");if(/_glass_/.test(root.name))r.material=this.material("glass");}
    root.children.forEach(n=>this.configure(n,packaged));
  }
  private material(key:TeachingMaterial):Material {
    const cached=this.palette.get(key);if(cached)return cached;
    const hex=TEACHING_A_SPEC.colors[key],color=new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),key==="glass"?100:255);
    const m=createRuntimeMaterial({name:"TeachingA-"+key,color,metallic:key==="rail"||key==="metal"?.55:0,roughness:key==="glass"?.18:.7,transparent:key==="glass"});this.palette.set(key,m);return m;
  }
  protected onEnable():void {input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.addEventListener("blur",this.blur);}
  protected onDisable():void {input.off(Input.EventType.KEY_DOWN,this.down,this);input.off(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.removeEventListener("blur",this.blur);if(this.hint)this.hint.style.display="none";}
  protected onDestroy():void {this.hint?.remove();this.meshes.forEach(m=>m.destroy());this.palette.forEach(m=>m.destroy());}
}
