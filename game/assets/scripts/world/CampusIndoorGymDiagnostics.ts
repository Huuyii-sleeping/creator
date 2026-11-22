import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusIndoorGymBuilder} from "./CampusIndoorGymBuilder";
import {INDOOR_GYM_SPEC as s,INDOOR_GYM_ORIGIN,INDOOR_GYM_DESTINATIONS,indoorGymWorld} from "./CampusIndoorGymLayout";
import {DORMITORY_BUILDINGS} from "./CampusDormitoryLayout";
import {MAIN_AVENUE_LAYOUT as avenue} from "./CampusMainAvenueLayout";
import {MAP_BODY_OFFSET_M} from "./CampusMapModel";
const {ccclass}=_decorator;
type Point=[number,number,number];
interface Scenario {name:string;points:Point[];blocked?:boolean;closed?:boolean;}
interface Result {name:string;passed:boolean;detail?:unknown;}
@ccclass("CampusIndoorGymDiagnostics")
export class CampusIndoorGymDiagnostics extends Component {
  private gym!:CampusIndoorGymBuilder;
  private actor!:CapsuleCharacterController;
  private motor!:PlayerController;
  private scenarios:Scenario[]=[];
  private results:Result[]=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;private startup=0;
  public begin(gym:CampusIndoorGymBuilder):void {
    this.gym=gym;
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;this.motor=player.getComponent(PlayerController)!;
    this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const west:Point[]=[[4.1,0,2.75],[9.8,s.floorY,2.75],[9.8,s.floorY,5.6],[4,s.floorY,5.6],[4,s.floorY,22]];
    const east:Point[]=[[15.5,0,2.75],[9.8,s.floorY,2.75],[9.8,s.floorY,5.6],[17.8,s.floorY,5.6],[17.8,s.floorY,53]];
    for(const [name,points] of [["west",west],["east",east]] as const)this.scenarios.push({name:`north-${name}-stairs-in`,points},{name:`north-${name}-stairs-out`,points:[...points].reverse()});
    this.scenarios.push({name:"west-aisle-both-directions",points:[[4,s.floorY,8],[4,s.floorY,67],[4,s.floorY,8]]},
      {name:"east-aisle-both-directions",points:[[17.8,s.floorY,8],[17.8,s.floorY,67],[17.8,s.floorY,8]]});
    for(const [i,[a,b]] of s.roomSpans.entries()){
      const z=(a+b)/2,points:Point[]=[[4,s.floorY,z],[2.3,s.floorY,z],[2.3,s.floorY,z+1.4]];
      this.scenarios.push({name:`equipment-${i+1}-in`,points},{name:`equipment-${i+1}-out`,points:[...points].reverse()});
    }
    this.scenarios.push({name:"south-door-remains-blocked",points:[[17.8,s.floorY,68],[17.8,s.floorY,71]],blocked:true},
      {name:"east-windows-block",points:[[18,s.floorY,26],[20.5,s.floorY,26]],blocked:true},
      {name:"closed-north-shutter-blocks",points:[[9.8,s.floorY,2.75],[9.8,s.floorY,5.5]],blocked:true,closed:true});
    const d=DORMITORY_BUILDINGS.find(b=>b.id==="D")!;
    const local=(x:number,z:number):Point=>[x-INDOOR_GYM_ORIGIN.x,0,z-INDOOR_GYM_ORIGIN.z];
    const approach=d.east+2;
    const corridor:Point[]=[local(avenue.cAccessX,avenue.corridorZ),local(avenue.cAccessX,avenue.roadZ),
      local(approach,avenue.roadZ),local(approach,d.z),local(d.east+1.2,d.z)];
    const gymLink:Point[]=[local(d.east+1.2,d.z),local(approach,d.z),local(approach,INDOOR_GYM_ORIGIN.z+2.75),[15.5,0,2.75]];
    for(const [name,points] of [["wood-corridor-to-D",corridor],["D-to-gym",gymLink]] as const)
      this.scenarios.push({name,points},{name:name+"-return",points:[...points].reverse()});
    if(new URLSearchParams(window.location.search).get("subset")==="west-relocation")
      this.scenarios=this.scenarios.filter(v=>/^(wood-corridor-to-D|D-to-gym|north-east-stairs)/.test(v.name));
    this.view();this.publish();
  }
  private probes():void {
    PhysicsSystem.instance.syncSceneToPhysics();
    this.results.push({name:"glb-visual-loaded",passed:this.gym.visualLoaded});
    for(const p of INDOOR_GYM_DESTINATIONS){
      const w=indoorGymWorld(p.x,p.y,p.z);
      const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,w.y+.2,w.z,0,-1,0),1,.5,false);
      const y=hit?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:null;
      this.results.push({name:`floor-${p.id}`,passed:hit&&Math.abs(y!-p.y)<.015,detail:y});
      const ok=this.motor.teleportTo({x:w.x,y:p.y+MAP_BODY_OFFSET_M,z:w.z,yawDeg:p.yaw});
      this.results.push({name:`teleport-${p.id}`,passed:ok});
    }
    for(const [i,z] of s.benchZs.entries()){
      const w=indoorGymWorld(s.benchX-.8,s.floorY+.3,z);
      const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,w.y,w.z,1,0,0),1,1,false);
      this.results.push({name:`bench-${i+1}-solid`,passed:hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name===`Gym-Bench-${z}`});
    }
    this.next();
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.5;
    if(this.index<this.scenarios.length){
      const scenario=this.scenarios[this.index];this.gym.setNorthDoorOpen(!scenario.closed);
      const p=scenario.points[0],w=indoorGymWorld(...p);PhysicsSystem.instance.syncSceneToPhysics();
      if(!this.motor.teleportTo({x:w.x,y:w.y+MAP_BODY_OFFSET_M,z:w.z,yawDeg:180})){
        this.results.push({name:scenario.name,passed:false,detail:"start teleport rejected"});this.next();return;
      }
    }else{
      this.gym.setNorthDoorOpen(true);
      const p=indoorGymWorld(17.8,s.floorY,26);this.motor.teleportTo({...p,y:p.y+MAP_BODY_OFFSET_M,yawDeg:180});this.view();
    }
    this.publish();
  }
  private view():void {
    const camera=find("Main Camera",this.node.scene)!,view=new URLSearchParams(window.location.search).get("view");
    const eye=view==="entrance"?indoorGymWorld(20,7,-3):view==="overview"?indoorGymWorld(37,66,83):indoorGymWorld(17,3.4,6);
    const target=view==="entrance"?indoorGymWorld(9.8,3.5,6):view==="overview"?indoorGymWorld(9.8,2,35):indoorGymWorld(10,2.4,39);
    camera.setWorldPosition(eye.x,eye.y,eye.z);camera.lookAt(new Vec3(target.x,target.y,target.z));
  }
  protected update(dt:number):void {
    if(!this.gym)return;
    if(this.index<0){this.startup+=dt;if(this.gym.ready&&this.startup>1.5)this.probes();return;}
    if(this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),scenario=this.scenarios[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);return;}
    this.elapsed+=step;
    const target=indoorGymWorld(...scenario.points[this.leg]),p=this.actor.centerWorldPosition;
    const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
    if(d<.2){
      if(scenario.blocked){this.results.push({name:scenario.name,passed:false,detail:"walked through barrier"});this.next();return;}
      if(++this.leg>=scenario.points.length){this.results.push({name:scenario.name,passed:Math.abs(p.y-target.y-.9)<.25,detail:[p.x,p.y,p.z]});this.next();}return;
    }
    const timeout=scenario.blocked?2:50;
    if(this.elapsed>timeout||p.y<-.5){
      this.results.push({name:scenario.name,passed:!!scenario.blocked&&d>.65&&p.y>0,detail:{distance:d,position:[p.x,p.y,p.z],target}});this.next();return;
    }
    const move=Math.min(4*step,d);this.actor.move(new Vec3(dx/d*move,-.03,dz/d*move));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-indoor-gym-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-indoor-gym-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.index,scenario:this.scenarios[this.index]?.name,results:this.results});
  }
}
