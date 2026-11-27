import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusTeachingBBuilder,type TeachingBPhysics} from "./CampusTeachingBBuilder";
import {TEACHING_B_DESTINATIONS,TEACHING_B_ORIGIN,TEACHING_B_STAIR_UNDERPASS,teachingBStairUnderside,teachingBWorld} from "./CampusTeachingBLayout";
import {TEACHING_A_ORIGIN,TEACHING_A_DESTINATIONS} from "./CampusTeachingALayout";
import {TEACHING_C_WEST,TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";
import {ROUND_PLANTER_LAYOUT,ROUND_PLANTER_SPEC} from "./CampusRoundPlanterLayout";
const {ccclass}=_decorator;
type TeachingVec=[number,number,number];
interface Scenario {name:string;points:TeachingVec[];door?:string;open?:boolean;blocked?:boolean;}
interface Result {name:string;passed:boolean;detail?:unknown;}
const world=(x:number,y:number,z:number):TeachingVec=>[x+TEACHING_B_ORIGIN.x,y,z+TEACHING_B_ORIGIN.z];
@ccclass("CampusTeachingBDiagnostics")
export class CampusTeachingBDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;private builder!:CampusTeachingBBuilder;
  private results:Result[]=[];private scenarios:Scenario[]=[];private index=-1;private leg=1;private elapsed=0;private settle=0;private arrival=0;
  public begin(data:TeachingBPhysics|null):void {
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find("CampusTeachingBRoot",this.node.scene)!.getComponent(CampusTeachingBBuilder)!;
    if(!data){this.results.push({name:"physics-data",passed:false});this.index=0;this.publish();return;}
    for(let f=0;f<3;f++)for(const sign of [-1,1]){
      const base=.15+f*3.6;
      const points=[world(0,base,21.2),world(0,base,19.3),world(0,base+1.8,12.2),world(sign*3.4,base+1.8,12.2),world(sign*3.4,base+3.6,19.3),world(0,base+3.6,19.3),world(0,base+3.6,21.2)];
      this.scenarios.push({name:`inner-${f+1}-${sign}-up`,points},{name:`inner-${f+1}-${sign}-down`,points:[...points].reverse()});
    }
    const grand=[world(0,0,50),world(0,1.875,41.3),world(0,3.75,33)];
    this.scenarios.push({name:"grand-up",points:grand},{name:"grand-down",points:[...grand].reverse()});
    const tunnel=TEACHING_B_STAIR_UNDERPASS;
    for(const [id,z]of [["north",tunnel.northZ+.65],["center",(tunnel.northZ+tunnel.southZ)/2],["south",tunnel.southZ-.65]] as Array<[string,number]>){
      const points=[world(-10,0,z),world(10,0,z)];
      this.scenarios.push({name:`underpass-${id}-east`,points},{name:`underpass-${id}-west`,points:[...points].reverse()});
    }
    const passage=[world(-36,0,0),world(-26,0,0),world(-15,0,0)];
    this.scenarios.push({name:"west-passage-in",points:passage},{name:"west-passage-out",points:[...passage].reverse()});
    const roundApproach=ROUND_PLANTER_LAYOUT.center.z-ROUND_PLANTER_SPEC.radiusM-4;
    const axisToRound=[world(0,0,50),[TEACHING_B_ORIGIN.x,0,roundApproach] as TeachingVec];
    this.scenarios.push({name:"site-axis-south",points:axisToRound},{name:"site-axis-north",points:[...axisToRound].reverse()});
    const aSide=[world(-25,0,25),world(-15,0,35),world(-15,0,60),world(0,0,65)];
    this.scenarios.push({name:"site-between-buildings",points:aSide},{name:"site-between-buildings-reverse",points:[...aSide].reverse()});
    const aFront=TEACHING_A_DESTINATIONS.find(p=>p.id==="front-outside")!;
    // The relocated stair-side beds require the approach to pass their southern edge.
    const frontToFront:TeachingVec[]=[[TEACHING_A_ORIGIN.x+aFront.x,0,TEACHING_A_ORIGIN.z+aFront.z],
      [TEACHING_A_ORIGIN.x+aFront.x,0,TEACHING_B_ORIGIN.z+50.2],world(0,0,50.2),world(0,0,50)];
    this.scenarios.push({name:"site-front-markers",points:frontToFront},{name:"site-front-markers-reverse",points:[...frontToFront].reverse()});
    const groups=new Map<string,typeof data.doors>();
    for(const leaf of data.doors){const leaves=groups.get(leaf.label)??[];leaves.push(leaf);groups.set(leaf.label,leaves);}
    for(const [label,leaves]of groups){
      const leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]);
      const nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
      const x=leaves.reduce((n,l)=>n+(l.position[0]+l.center[0])/leaves.length,0),z=leaves.reduce((n,l)=>n+(l.position[2]+l.center[2])/leaves.length,0);
      const points=[world(x-nx*1.1,leaf.position[1],z-nz*1.1),world(x+nx*1.1,leaf.position[1],z+nz*1.1)];
      if(/^Classroom_[1-4]01$/.test(label)||label.startsWith("Courtyard_")||label.startsWith("WestCorridor_")||label==="SouthUpperGlass_2")this.scenarios.push(
        {name:label+"-closed",points,door:label,open:false,blocked:true},
        {name:label+"-open",points,door:label,open:true},
        {name:label+"-reverse",points:[...points].reverse(),door:label,open:true});
    }
    // Swept 2.5m-wide ordinary vehicle envelopes, tested against the actual scene colliders.
    const vehicleLanes=[
      {id:"ab",x:(TEACHING_A_ORIGIN.x+29.6+TEACHING_B_ORIGIN.x-33.6)/2,north:TEACHING_A_ORIGIN.z-38,south:TEACHING_A_ORIGIN.z+45},
      {id:"bc",x:(TEACHING_B_ORIGIN.x+33.6+TEACHING_C_WEST-1.59)/2,north:TEACHING_A_ORIGIN.z-38,south:TEACHING_C_ORIGIN.z+60},
    ];
    for(const lane of vehicleLanes){
      const points:TeachingVec[]=[[lane.x,0,lane.north],[lane.x,0,lane.south]];
      this.scenarios.push({name:`site-vehicle-${lane.id}`,points},{name:`site-vehicle-${lane.id}-return`,points:[...points].reverse()});
    }
    this.scenarios.push({name:"former-southwest-closed",points:[world(-26,0,26),world(-23,0,23)],blocked:true});
    const subset=new URLSearchParams(window.location.search).get("subset");
    if(subset==="west-passage")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("west-passage-")||s.name.startsWith("former-southwest-")||s.name.startsWith("WestCorridor_")||s.name.startsWith("Courtyard_5_"));
    if(subset==="alignment")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("site-vehicle-"));
    if(subset==="underpass")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("underpass-")||s.name.startsWith("grand-"));
    if(subset==="site")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("site-")||s.name.startsWith("west-passage-"));
    if(subset==="stairs")this.scenarios=this.scenarios.filter(s=>/^inner-|^grand-/.test(s.name));
    if(subset==="access")this.scenarios=this.scenarios.filter(s=>!s.name.startsWith("inner-"));
    this.publish();
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      if(subset==="west-passage")for(const u of [-1.5,0,1.5])for(const y of [1.8,2.5]){
        // Above the restored planting bed, probe the former opening's solid masonry itself.
        const start=world(-26+u*Math.SQRT1_2,y,26+u*Math.SQRT1_2);
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(start[0],start[1],start[2],Math.SQRT1_2,0,-Math.SQRT1_2),1,8,false);
        this.results.push({name:`former-southwest-wall-${u}-${y}`,passed:hit});
      }
      if(subset==="alignment")for(const lane of vehicleLanes){
        for(const dx of [-1.25,-.75,0,.75,1.25])for(const y of [.2,.9,1.8,2.4]){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(lane.x+dx,y,lane.north,0,0,1),1,lane.south-lane.north,false);
          this.results.push({name:`vehicle-envelope-${lane.id}-${dx}-${y}`,passed:!hit,
            detail:hit?PhysicsSystem.instance.raycastClosestResult.collider.node.name:undefined});
        }
        for(let z=lane.north;z<=lane.south;z+=2)for(const dx of [-1.25,0,1.25]){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(lane.x+dx,.3,z,0,-1,0),1,.6,false);
          this.results.push({name:`vehicle-floor-${lane.id}-${dx}-${z.toFixed(1)}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.02});
        }
      }
      if(subset==="underpass"){
        // Probe beneath the roof span; the side approaches are open to the sky.
        for(const x of [-5.5,-3,0,3,5.5])for(const z of [tunnel.northZ+.2,(tunnel.northZ+tunnel.southZ)/2,tunnel.southZ-.2]){
          const w=world(x,0,z),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w[0],.2,w[2],0,1,0),1,4,false);
          this.results.push({name:`underpass-height-${x}-${z}`,passed:hit&&PhysicsSystem.instance.raycastClosestResult.hitPoint.y>=tunnel.clearHeightM-.01});
        }
      }
      if(subset==="underpass")for(const z of [33,35,37,39,40.5,42,44,46]){
        const w=world(0,0,z),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w[0],.05,w[2],0,1,0),1,4,false);
        const height=hit?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:-1;
        this.results.push({name:`underpass-open-profile-${z}`,passed:hit&&Math.abs(height-teachingBStairUnderside(z))<.025,detail:height});
      }
      for(const p of TEACHING_B_DESTINATIONS){const w=teachingBWorld(p),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,w.y+.2,w.z,0,-1,0),1,.4,false);
        this.results.push({name:`ground-${p.id}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-w.y)<.025});
        this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({x:w.x,y:w.y+.98,z:w.z,yawDeg:p.yaw})});}
      for(const [label,leaves]of groups){
        const leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]),nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
        const x=leaves.reduce((n,l)=>n+(l.position[0]+l.center[0])/leaves.length,0)+TEACHING_B_ORIGIN.x,z=leaves.reduce((n,l)=>n+(l.position[2]+l.center[2])/leaves.length,0)+TEACHING_B_ORIGIN.z;
        for(const open of [false,true]){this.builder.setDoorOpen(label,open);PhysicsSystem.instance.syncSceneToPhysics();
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x+nx*.3,leaf.position[1]+1.2,z+nz*.3,-nx,0,-nz),1,.6,false);
          this.results.push({name:`probe-${label}-${open?'open':'closed'}`,passed:hit===!open});}
        this.builder.setDoorOpen(label,false);
      }
      this.next();
    },1.2);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-teaching-b-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-teaching-b-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,index:this.index,total:this.scenarios.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.arrival=0;this.settle=.6;this.publish();if(this.index>=this.scenarios.length){
      if(new URLSearchParams(window.location.search).get("subset")==="west-passage"){
        const cam=find("Main Camera",this.node.scene)!;
        cam.setWorldPosition(TEACHING_B_ORIGIN.x-40,5.2,TEACHING_B_ORIGIN.z+5);cam.lookAt(new Vec3(TEACHING_B_ORIGIN.x-24,1.4,TEACHING_B_ORIGIN.z));
      }
      if(new URLSearchParams(window.location.search).get("subset")==="alignment"){
        const cam=find("Main Camera",this.node.scene)!;
        cam.setWorldPosition(80,155,-20);cam.lookAt(new Vec3(80,0,TEACHING_A_ORIGIN.z+5));
      }
      if(new URLSearchParams(window.location.search).get("subset")==="underpass"){
        const cam=find("Main Camera",this.node.scene)!;
        cam.setWorldPosition(TEACHING_B_ORIGIN.x+23,4.7,TEACHING_B_ORIGIN.z+42);cam.lookAt(new Vec3(TEACHING_B_ORIGIN.x,1.8,TEACHING_B_ORIGIN.z+40));
      }return;
    }
    const s=this.scenarios[this.index];if(s.door)this.builder.setDoorOpen(s.door,!!s.open);
    const p=s.points[0];if(!this.motor.teleportTo({x:p[0],y:p[1]+.98,z:p[2],yawDeg:0})){this.results.push({name:s.name,passed:false,detail:"start teleport rejected"});this.next();return;}
    const cam=find("Main Camera",this.node.scene)!;cam.setWorldPosition(p[0]+5,p[1]+5,p[2]+7);cam.lookAt(new Vec3(p[0],p[1]+1,p[2]));
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),s=this.scenarios[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);return;}
    const target=s.points[this.leg],p=this.actor.centerWorldPosition,dx=target[0]-p.x,dz=target[2]-p.z,d=Math.hypot(dx,dz);
    if(d<.14){
      if(s.blocked){this.results.push({name:s.name,passed:false,detail:"closed door traversed"});this.next();return;}
      this.arrival+=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);if(this.arrival<.6)return;
      const q=this.actor.centerWorldPosition;if(Math.abs(q.y-(target[1]+.92))>.2){this.results.push({name:s.name,passed:false,detail:{leg:this.leg,height:q.y,target}});this.next();return;}
      this.leg++;this.elapsed=0;this.arrival=0;if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}return;
    }
    this.elapsed+=step;this.actor.move(new Vec3(dx/d*Math.min(d,step*4),-.03,dz/d*Math.min(d,step*4)));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    const previous=s.points[this.leg-1],limit=s.blocked?2.5:Math.hypot(target[0]-previous[0],target[2]-previous[2])/4+5;
    if(this.elapsed>limit){this.results.push({name:s.name,passed:!!s.blocked&&d>.6&&d<2.6,detail:{leg:this.leg,position:[p.x,p.y,p.z],target}});this.next();}
  }
}
