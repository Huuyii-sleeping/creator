import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusTeachingABuilder} from "./CampusTeachingABuilder";
import {TEACHING_A_COURTYARD_WINDOWS,TEACHING_A_PASSAGE_OUTER_EDGE,TEACHING_A_ORIGIN,TEACHING_A_GROUND_BOUNDS,TEACHING_A_DOORS,TEACHING_A_STAIRS,TEACHING_A_DESTINATIONS,teachingFloor,teachingWorld} from "./CampusTeachingALayout";
import {CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD} from "./CampusCanteenEastLayout";
import {teachingLocal,teachingPolar,type TeachingVec} from "./CampusTeachingAGeometry";
const {ccclass}=_decorator;
interface Scenario {name:string;points:TeachingVec[];door?:string;open?:boolean;blocked?:boolean;}
interface Result {name:string;passed:boolean;detail?:unknown;}
@ccclass("CampusTeachingADiagnostics")
export class CampusTeachingADiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;private builder!:CampusTeachingABuilder;
  private results:Result[]=[];private scenarios:Scenario[]=[];private index=-1;private leg=1;private elapsed=0;private settle=0;private arrival=0;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find("CampusTeachingARoot",this.node.scene)!.getComponent(CampusTeachingABuilder)!;
    for(const s of TEACHING_A_STAIRS){
      const route=s.id==="front"?[teachingLocal(135,-1.4,17.5,teachingFloor(s.floor)),...s.points,
        teachingLocal(135,1.4,17.5,teachingFloor(s.floor+1))]:s.points;
      const points=route.map(p=>teachingWorld(p));
      this.scenarios.push({name:`${s.id}-${s.floor+1}-up`,points},{name:`${s.id}-${s.floor+1}-down`,points:[...points].reverse()});
    }
    for(let f=0;f<4;f++){
      const points=Array.from({length:f===0?35:37},(_,i)=>teachingWorld(teachingPolar((f===0?235:0)+i*10,17.5,teachingFloor(f))));
      this.scenarios.push({name:f===0?"floor-1-corridor-arc":`floor-${f+1}-full-ring`,points});
    }
    for(const d of TEACHING_A_DOORS.filter(d=>!d.wood||/^class-[1-4]-1-[01]$/.test(d.id))){
      const a=d.yaw*Math.PI/180,n=[Math.sin(a),Math.cos(a)],p=(sign:number):TeachingVec=>teachingWorld([d.x+n[0]*sign*1.5,d.y,d.z+n[1]*sign*1.5]);
      this.scenarios.push({name:d.id+'-closed',points:[p(-1),p(1)],door:d.id,open:false,blocked:true},
        {name:d.id+'-open-in',points:[p(-1),p(1)],door:d.id,open:true},
        {name:d.id+'-open-out',points:[p(1),p(-1)],door:d.id,open:true});
    }
    for(const a of [100,170,315,205,245]){
      const points=[teachingWorld(teachingPolar(a,13.8)),teachingWorld(teachingPolar(a,17.5,.45))];
      this.scenarios.push({name:`courtyard-${a}-up`,points},{name:`courtyard-${a}-down`,points:[...points].reverse()});
    }
    this.scenarios.push({name:"southwest-direct-courtyard",points:[teachingWorld(teachingPolar(225,30.5)),teachingWorld(teachingPolar(225,10))]},
      {name:"courtyard-to-southwest",points:[teachingWorld(teachingPolar(225,10)),teachingWorld(teachingPolar(225,30.5))]});
    const garden=CANTEEN_EAST_GARDEN,gapX=(garden.east+TEACHING_A_ORIGIN.x-28)/2;
    const roadToPassage:TeachingVec[]=[[CANTEEN_EAST_ROAD.east-6,0,-150],[gapX,0,-150],[gapX,0,garden.south+2],
      teachingWorld(teachingPolar(225,30.5)),teachingWorld(teachingPolar(225,10))];
    this.scenarios.push({name:"site-road-to-courtyard",points:roadToPassage},
      {name:"site-courtyard-to-road",points:[...roadToPassage].reverse()});
    const parkGap:TeachingVec[]=[[gapX,0,garden.north-1],[gapX,0,(garden.north+garden.south)/2],
      [gapX,0,garden.south-1],[gapX,0,garden.south+2]];
    this.scenarios.push({name:"site-park-gap-south",points:parkGap},{name:"site-park-gap-north",points:[...parkGap].reverse()});
    for(let f=0;f<4;f++)this.scenarios.push({name:`enclosure-floor-${f+1}-blocked`,blocked:true,
      points:[teachingWorld(teachingPolar(0,17.5,teachingFloor(f))),teachingWorld(teachingPolar(0,14,teachingFloor(f)))]});
    for(const sign of [-1,1]){
      const points=[teachingWorld(teachingLocal(225,0,17.5)),teachingWorld(teachingLocal(225,sign*3.6,17.5,.45))];
      this.scenarios.push({name:`enclosure-southwest-side-${sign}-blocked`,blocked:true,points},
        {name:`enclosure-southwest-side-${sign}-reverse-blocked`,blocked:true,points:[points[1],teachingWorld(teachingLocal(225,sign*.4,17.5))]});
    }
    for(let f=0;f<4;f++)for(const a of [115,155])this.scenarios.push({
      name:`front-entry-side-${f+1}-${a}-blocked`,blocked:true,
      points:[teachingWorld(teachingPolar(a,17.5,teachingFloor(f))),teachingWorld(teachingPolar(a,14,teachingFloor(f)))]});
    const subset=new URLSearchParams(window.location.search).get("subset");
    if(subset==="stairs")this.scenarios=this.scenarios.filter(s=>/^front-|^rear-/.test(s.name));
    if(subset==="ring")this.scenarios=this.scenarios.filter(s=>s.name.includes("ring")||s.name==="floor-1-corridor-arc");
    if(subset==="doors")this.scenarios=this.scenarios.filter(s=>s.door);
    if(subset==="access")this.scenarios=this.scenarios.filter(s=>s.name==="floor-1-corridor-arc"||s.name.startsWith("courtyard-")||s.name.includes("southwest"));
    if(subset==="site")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("site-")||s.name.includes("southwest")||s.door&&!s.door.startsWith("class-"));
    if(subset==="enclosure")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("enclosure-")||s.name.startsWith("courtyard-")||s.name.includes("southwest"));
    this.publish();
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const p of TEACHING_A_DESTINATIONS){
        const w=teachingWorld([p.x,p.y,p.z]),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w[0],w[1]+.2,w[2],0,-1,0),1,.4,false);
        const height=hit?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:-99;
        this.results.push({name:`ground-${p.id}`,passed:hit&&Math.abs(height-w[1])<.025,detail:height});
        this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({x:w[0],y:w[1]+.98,z:w[2],yawDeg:p.yaw})});
      }
      this.results.push({name:"site-park-south-alignment",passed:Math.abs(Math.max(...TEACHING_A_PASSAGE_OUTER_EDGE.map(p=>teachingWorld(p)[2]))-garden.south)<1e-9});
      const b=TEACHING_A_GROUND_BOUNDS;
      for(const [x,z] of [[TEACHING_A_ORIGIN.x+32,b.south+4],[b.east-1,b.north-1],[b.east-1,b.south+1],[b.west-1,b.north-1],[b.west-1,b.south+1]]){
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,.25,z,0,-1,0),1,.6,false);
        this.results.push({name:`site-ground-${x}-${z}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.025});
        this.results.push({name:`site-jump-${x}-${z}`,passed:this.motor.teleportTo({x,y:.98,z,yawDeg:315})});
      }
      for(const window of TEACHING_A_COURTYARD_WINDOWS){
        const angle=(window.a+window.b)/2,w=teachingWorld(teachingPolar(angle,16.5,teachingFloor(window.floor)+2));
        const a=angle*Math.PI/180;
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w[0],w[1],w[2],-Math.sin(a),0,Math.cos(a)),1,1.5,false);
        this.results.push({name:`enclosure-window-${window.floor+1}-${angle}`,passed:hit});
      }
      for(const d of TEACHING_A_DOORS){
        const a=d.yaw*Math.PI/180,n=[Math.sin(a),Math.cos(a)],w=teachingWorld([d.x,d.y+1.35,d.z]);
        for(const open of [false,true]){
          this.builder.setDoorOpen(d.id,open);PhysicsSystem.instance.syncSceneToPhysics();
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w[0]+n[0]*.3,w[1],w[2]+n[1]*.3,-n[0],0,-n[1]),1,.6,false);
          this.results.push({name:`probe-${d.id}-${open?'open':'closed'}`,passed:hit===!open});
        }this.builder.setDoorOpen(d.id,false);
      }this.next();
    },1.2);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-teaching-a-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-teaching-a-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,index:this.index,total:this.scenarios.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.arrival=0;this.settle=.6;this.publish();if(this.index>=this.scenarios.length)return;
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
