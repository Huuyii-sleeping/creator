import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusOfficeDBuilder} from "./CampusOfficeDBuilder";
import {type TeachingBPhysics} from "./CampusTeachingBBuilder";
import {OFFICE_D_ORIGIN,OFFICE_D_DESTINATIONS,officeDWorld} from "./CampusOfficeDLayout";
const {ccclass}=_decorator;
type Point=[number,number,number];
interface Scenario {name:string;points:Point[];door?:string;open?:boolean;blocked?:boolean;}
interface Result {name:string;passed:boolean;detail?:unknown;}
const world=(x:number,y:number,z:number):Point=>{const p=officeDWorld({x,y,z});return[p.x,p.y,p.z];};

@ccclass("CampusOfficeDDiagnostics")
export class CampusOfficeDDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;private builder!:CampusOfficeDBuilder;
  private probes:Array<{label:string;open:boolean;position:Point;normal:[number,number]}>=[];private probeIndex=-1;private probeWait=0;
  private results:Result[]=[];private scenarios:Scenario[]=[];private index=-1;private leg=1;private elapsed=0;private settle=0;private arrival=0;
  public begin(data:TeachingBPhysics|null):void {
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;this.motor=player.getComponent(PlayerController)!;
    this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find("CampusOfficeDRoot",this.node.scene)!.getComponent(CampusOfficeDBuilder)!;
    if(!data){this.results.push({name:"physics-data",passed:false});this.index=0;this.publish();return;}
    const labels=Array.from(new Set(data.doors.map(d=>d.label)));
    for(const label of labels)this.builder.setDoorOpen(label,true);
    for(let f=0;f<2;f++)for(const [side,sign,cy]of [["west",-1,6.1],["east",1,-.3]] as const){
      const y=.08+f*3.6;
      const p=(u:number,v:number,h:number)=>world(sign*(13.8+u),h,-(cy+v));
      const points=[p(-1.55,-1.05,y),p(.3,-1.05,y),p(4.3,-1.05,y+1.8),
        p(4.3,1.05,y+1.8),p(.3,1.05,y+3.6),p(-1.55,1.05,y+3.6)];
      this.scenarios.push({name:`stairs-${side}-${f+1}-up`,points},{name:`stairs-${side}-${f+1}-down`,points:[...points].reverse()});
    }
    for(let f=0;f<3;f++){
      const y=.08+f*3.6;
      this.scenarios.push({name:`gallery-${f+1}-circuit`,points:[world(-11.65,y,-10.65),world(11.65,y,-10.65),world(11.65,y,10.65),world(-11.65,y,10.65),world(-11.65,y,-10.65)]});
    }
    const entrance=[world(-26,0,0),world(-20,.08,0),world(-12,.08,0),world(-4,.025,0)];
    this.scenarios.push({name:"main-entrance-in",points:entrance,door:"MainEntrance",open:true},
      {name:"main-entrance-out",points:[...entrance].reverse(),door:"MainEntrance",open:true});
    const pool=[world(-3.6,.025,-2.8),world(3.6,.025,-2.8),world(3.6,.025,2.8),world(-3.6,.025,2.8),world(-3.6,.025,-2.8)];
    this.scenarios.push({name:"pool-circuit",points:pool},{name:"pool-rim-blocks",points:[world(-4,.025,0),world(0,.025,0)],blocked:true});
    // Representative doors on all four sides and all three floors.
    const selected=new Set<string>();
    for(let f=0;f<3;f++)for(const side of ["north","south","west","east"]){
      const leaf=data.doors.find(d=>d.floor===f&&d.label.startsWith("Office_")&&
        (side==="north"?d.position[2]<-12:side==="south"?d.position[2]>12:side==="west"?d.position[0]<-13:d.position[0]>13));
      if(leaf)selected.add(leaf.label);
    }
    selected.add("MainEntrance");
    for(const label of selected){
      const leaves=data.doors.filter(d=>d.label===label),leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]);
      const nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
      const x=leaves.reduce((s,d)=>s+d.position[0]+d.center[0],0)/leaves.length;
      const z=leaves.reduce((s,d)=>s+d.position[2]+d.center[2],0)/leaves.length;
      const points=[world(x-nx*1.1,leaf.position[1],z-nz*1.1),world(x+nx*1.1,leaf.position[1],z+nz*1.1)];
      this.scenarios.push({name:`${label}-closed`,points,door:label,open:false,blocked:true},
        {name:`${label}-open`,points,door:label,open:true},{name:`${label}-reverse`,points:[...points].reverse(),door:label,open:true});
    }
    const site=[world(-27,0,-25),world(-27,0,25),world(26,0,25),world(26,0,-25),world(-27,0,-25)];
    this.scenarios.push({name:"site-circuit",points:site});
    const subset=new URLSearchParams(window.location.search).get("subset");
    if(subset==="access")this.scenarios=this.scenarios.filter(s=>!s.name.startsWith("stairs"));
    else if(subset)this.scenarios=this.scenarios.filter(s=>s.name.startsWith(subset));
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();this.checkStructure();
      for(const p of OFFICE_D_DESTINATIONS){
        const w=officeDWorld(p),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,w.y+.2,w.z,0,-1,0),1,.4,false);
        this.results.push({name:`ground-${p.id}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-w.y)<.025});
        this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({x:w.x,y:w.y+.98,z:w.z,yawDeg:p.yaw})});
      }
      for(const label of labels){
        const leaves=data.doors.filter(d=>d.label===label),leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]);
        const nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
        const x=leaves.reduce((s,l)=>s+l.position[0]+l.center[0],0)/leaves.length;
        const z=leaves.reduce((s,l)=>s+l.position[2]+l.center[2],0)/leaves.length;
        const w=officeDWorld({x,y:leaf.position[1]+1.2,z});
        for(const open of [false,true])this.probes.push({label,open,position:[w.x,w.y,w.z],normal:[nx,nz]});
      }
      this.nextProbe();
    },1.2);
  }
  private nextProbe():void {
    this.probeIndex++;this.probeWait=.15;
    if(this.probeIndex>=this.probes.length){this.next();return;}
    const p=this.probes[this.probeIndex];this.builder.setDoorOpen(p.label,p.open);this.publish();
  }
  private checkStructure():void {
    // Central court remains open through storeys 2 and 3; the only overhead hit is the skylight.
    const o=OFFICE_D_ORIGIN,ray=geometry.Ray.create(o.x,1,o.z,0,1,0);
    const hit=PhysicsSystem.instance.raycastClosest(ray,0xffffffff,20,true);
    this.results.push({name:"atrium-three-storey-void",passed:hit&&PhysicsSystem.instance.raycastClosestResult.distance>9.5,
      detail:hit?PhysicsSystem.instance.raycastClosestResult.distance:"no glass roof collider"});
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-office-d-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-office-d-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.probeIndex>=0&&this.probeIndex<this.probes.length?`probe-${this.probes[this.probeIndex].label}`:this.scenarios[this.index]?.name,index:this.index,total:this.scenarios.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.arrival=0;this.settle=.6;this.publish();
    if(this.index>=this.scenarios.length)return;
    const s=this.scenarios[this.index];if(s.door)this.builder.setDoorOpen(s.door,!!s.open);
    const p=s.points[0];
    if(!this.motor.teleportTo({x:p[0],y:p[1]+.98,z:p[2],yawDeg:90})){
      this.results.push({name:s.name,passed:false,detail:"start teleport rejected"});this.next();return;
    }
    const cam=find("Main Camera",this.node.scene)!;cam.setWorldPosition(p[0]+5,p[1]+5,p[2]+7);cam.lookAt(new Vec3(p[0],p[1]+1,p[2]));
  }
  protected update(dt:number):void {
    if(this.probeIndex>=0&&this.probeIndex<this.probes.length){
      this.probeWait-=Math.min(dt,.05);if(this.probeWait>0)return;
      const p=this.probes[this.probeIndex],[x,y,z]=p.position,[nx,nz]=p.normal;
      PhysicsSystem.instance.syncSceneToPhysics();
      const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x+nx*.3,y,z+nz*.3,-nx,0,-nz),1,.6,false);
      this.results.push({name:`probe-${p.label}-${p.open?"open":"closed"}`,passed:hit===!p.open});
      this.nextProbe();return;
    }
    if(this.index<0||this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),s=this.scenarios[this.index];
    const ground=()=>{this.actor.move(new Vec3(0,-.12,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);};
    if(this.settle>0){this.settle-=step;ground();return;}
    const target=s.points[this.leg],p=this.actor.centerWorldPosition,dx=target[0]-p.x,dz=target[2]-p.z,d=Math.hypot(dx,dz);
    if(d<.14){
      if(s.blocked){this.results.push({name:s.name,passed:false,detail:"solid obstacle traversed"});this.next();return;}
      this.arrival+=step;ground();if(this.arrival<.6)return;
      const q=this.actor.centerWorldPosition;
      if(Math.abs(q.y-(target[1]+.92))>.2){this.results.push({name:s.name,passed:false,detail:{leg:this.leg,height:q.y,target}});this.next();return;}
      this.leg++;this.elapsed=0;this.arrival=0;
      if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}return;
    }
    this.elapsed+=step;this.actor.move(new Vec3(dx/d*Math.min(d,step*3),-.12,dz/d*Math.min(d,step*3)));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    const previous=s.points[this.leg-1],limit=s.blocked?2.5:Math.hypot(target[0]-previous[0],target[2]-previous[2])/3+5;
    if(this.elapsed>limit){this.results.push({name:s.name,passed:!!s.blocked&&d>.6&&d<4,
      detail:{leg:this.leg,position:[p.x,p.y,p.z],target}});this.next();}
  }
}
