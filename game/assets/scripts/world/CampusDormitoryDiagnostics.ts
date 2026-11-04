import {_decorator, CapsuleCharacterController, Component, find, geometry, MeshRenderer, PhysicsSystem, Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusDormitoryBuilder} from "./CampusDormitoryBuilder";
import {DORMITORY_BUILDINGS, DORMITORY_STAIRS, DORMITORY_PATHS, DORMITORY_SPEC as spec, DORMITORY_FURNITURE_SPEC as furniture,
  dormWorldPoint, type DormBuilding} from "./CampusDormitoryLayout";
import {createMapDestinations} from "./CampusMapModel";
import {createCourtLayout} from "./CourtLayout";
import {MAIN_AVENUE_LAYOUT as avenue} from "./CampusMainAvenueLayout";
import {CAMPUS_GROUND_REGIONS} from "./CampusGroundLayout";
import {DORMITORY_DRYING_AREAS,DORMITORY_DRYING_ENTRANCES,DORMITORY_YARD_SPEC as yardSpec} from "./CampusDormitoryYardLayout";
const {ccclass}=_decorator;
interface Waypoint {x:number;z:number;floor:number;}
interface Scenario {name:string;points:Waypoint[];}
interface Result {name:string;passed:boolean;detail?:unknown;}
@ccclass("CampusDormitoryDiagnostics")
export class CampusDormitoryDiagnostics extends Component {
  private actor!:CapsuleCharacterController;
  private builder!:CampusDormitoryBuilder;
  private results:Result[]=[];
  private scenarios:Scenario[]=[];
  private index=-1;
  private leg=1;
  private elapsed=0;
  private settle=.5;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;
    const motor=player.getComponent(PlayerController)!;motor.setPaused(false);motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find("CampusDormitoryRoot",this.node.scene)!.getComponent(CampusDormitoryBuilder)!;
    const local=(b:DormBuilding,u:number,v:number,floor=0):Waypoint=>({...dormWorldPoint(b,u,v),floor});
    for (const b of DORMITORY_BUILDINGS) {
      this.scenarios.push({name:`${b.id}-entry-to-hall`,points:[local(b,0,spec.depthM/2+1.2),local(b,0,4)]});
    }
    const b=DORMITORY_BUILDINGS[2];
    this.scenarios.push({name:"hall-to-washroom",points:[local(b,1.8,1),local(b,1.8,-4.2)]});
    this.scenarios.push({name:"washroom-left-door-to-toilet",points:[local(b,1.8,-2.58),local(b,-3.6,-2.58)]});
    this.builder.setDoorOpen("B",101,true);
    this.builder.setDoorOpen("B",201,true);
    this.builder.setDoorOpen("B",107,true);
    const woodX=avenue.dormAccessX;
    const abCrossing=avenue.corridorCrossings.find(c=>c.id==="ab")!;
    const abRoute=[{x:woodX,z:avenue.corridor.south+1.8,floor:0},{x:woodX,z:avenue.corridorZ,floor:0},{x:woodX,z:avenue.corridor.north-1.1,floor:0}];
    this.scenarios.push({name:"map62-central-south-to-north-flat",points:abRoute},{name:"map62-central-north-to-south-flat",points:[...abRoute].reverse()});
    for(const side of [-1,1]){
      const name=side<0?"west":"east",edge=side<0?abCrossing.platformWestEdge:abCrossing.platformEastEdge;
      const points=[{x:woodX,z:avenue.corridorZ,floor:0},{x:edge+side*.8,z:avenue.corridorZ,floor:.1}];
      this.scenarios.push({name:`map62-${name}-stairs-up`,points},{name:`map62-${name}-stairs-down`,points:[...points].reverse()});
    }
    this.scenarios.push({name:"wood-west-extension-two-steps",points:[{x:woodX,z:avenue.corridorZ,floor:0},
      {x:avenue.corridor.west+1,z:avenue.corridorZ,floor:.1},
      {x:avenue.corridor.west-.85,z:avenue.corridorZ,floor:0},
      {x:avenue.corridor.west-2.1,z:avenue.corridorZ,floor:0}]});
    this.scenarios.push({name:"wood-north-exit-toward-C",points:[{x:avenue.cAccessX,z:avenue.corridorZ,floor:0},{x:avenue.cAccessX,z:avenue.corridor.north-1.1,floor:0}]});
    const crossing=[{x:avenue.cAccessX,z:avenue.corridor.south+1.1,floor:0},
      {x:avenue.cAccessX,z:avenue.corridorZ,floor:0},{x:avenue.cAccessX,z:avenue.corridor.north-1.1,floor:0}];
    this.scenarios.push({name:"drying-wood-C-south-to-north",points:crossing},{name:"drying-wood-C-north-to-south",points:[...crossing].reverse()});
    for(const side of [-1,1]){
      const name=side<0?"west":"east",edge=side<0?avenue.corridorCrossing.platformWestEdge:avenue.corridorCrossing.platformEastEdge;
      const points=[{x:avenue.cAccessX,z:avenue.corridorZ,floor:0},{x:edge+side*.8,z:avenue.corridorZ,floor:.1}];
      this.scenarios.push({name:`drying-wood-C-${name}-stairs-up`,points},{name:`drying-wood-C-${name}-stairs-down`,points:[...points].reverse()});
    }
    for(const e of DORMITORY_DRYING_ENTRANCES){const area=DORMITORY_DRYING_AREAS.find(a=>a.id===e.id)!,width=area.east-area.west;
      const aisleX=e.side==="east"?area.east-width*.375:area.west+width*.375;
      // Pass the first support row before turning into an aisle between the clotheslines.
      const points=[{x:e.x,z:e.z-1.2,floor:0},{x:e.x,z:e.z+2.1,floor:0},{x:aisleX,z:e.z+2.1,floor:0},
        {x:aisleX,z:(area.north+area.south)/2,floor:0}];
      this.scenarios.push({name:`drying-${e.id}-entrance-in`,points},{name:`drying-${e.id}-entrance-out`,points:[...points].reverse()});
    }
    const balconyV=spec.depthM/2-spec.balconyDepthM+.75;
    const cabinetGapV=1.3+furniture.firstCabinetOffsetM+(furniture.cabinetDepthM+furniture.cabinetGapM)/2;
    this.scenarios.push({name:"room101-open-door-and-aisle",points:[local(b,-7.2,0),local(b,-7.2,8.1)]});
    this.scenarios.push({name:"room101-between-two-cabinets",points:[local(b,-7.2,cabinetGapV),local(b,-8.34,cabinetGapV),local(b,-7.2,cabinetGapV)]});
    this.scenarios.push({name:"room107-mirrored-cabinet-gap",points:[local(b,-32.4,-cabinetGapV),local(b,-31.26,-cabinetGapV),local(b,-32.4,-cabinetGapV)]});
    this.scenarios.push({name:"room201-through-balcony-door",points:[local(b,-7.2,0,1),local(b,-7.2,balconyV,1)]});
    this.scenarios.push({name:"room201-return-from-balcony",points:[local(b,-7.2,balconyV,1),local(b,-7.2,0,1)]});
    for (const stair of DORMITORY_STAIRS) {
      const up:Waypoint[]=[local(b,stair.u-1.3,stair.startV-.75,0)];
      for (let f=0;f<5;f++) {
        up.push(local(b,stair.u-1.3,stair.landingV,f+.5),local(b,stair.u+1.3,stair.landingV,f+.5),local(b,stair.u+1.3,stair.startV-.75,f+1));
        if(f<4) up.push(local(b,stair.u-1.3,stair.startV-.75,f+1));
      }
      this.scenarios.push({name:`${stair.id}-stairs-all-six-floors-up`,points:up});
      this.scenarios.push({name:`${stair.id}-stairs-all-six-floors-down`,points:[...up].reverse()});
    }
    for (const path of DORMITORY_PATHS) this.scenarios.push({name:`path-${path.id}`,points:path.points.map(([x,z])=>({x,z,floor:0}))});
    for(const path of DORMITORY_PATHS.filter(p=>p.id==="north-cross-campus"||p.id==="c-bamboo-north-link"||p.id==="ab-bamboo-north-link"))
      this.scenarios.push({name:`path-${path.id}-return`,points:[...path.points].reverse().map(([x,z])=>({x,z,floor:0}))});
    if(new URLSearchParams(window.location.search).get("subset")==="north-paths")this.scenarios=this.scenarios.filter(s=>/^path-(north-cross-campus|c-bamboo-north-link|ab-bamboo-north-link)/.test(s.name));
    if(new URLSearchParams(window.location.search).get("subset")==="bamboo-links")this.scenarios=this.scenarios.filter(s=>/^path-(toC|c-bamboo-north-link|ab-bamboo-north-link)/.test(s.name));
    if(new URLSearchParams(window.location.search).get("subset")==="drying")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("drying-"));
    if(new URLSearchParams(window.location.search).get("subset")==="avenue-links")this.scenarios=this.scenarios.filter(s=>/^path-(from58|toD)$|^map62-|^drying-wood-C-/.test(s.name));
    if(new URLSearchParams(window.location.search).get("subset")==="ab-crossing")this.scenarios=this.scenarios.filter(s=>/^map62-|^path-(from62|toA|toB)$/.test(s.name));
    if (new URLSearchParams(window.location.search).get("subset")==="access") this.scenarios=this.scenarios.filter(s=>s.name.indexOf("map62-")===0||s.name.indexOf("path-")===0||s.name.indexOf("wood-")===0);
    if (new URLSearchParams(window.location.search).get("subset")==="rooms") this.scenarios=this.scenarios.filter(s=>s.name.indexOf("room")===0);
    this.scheduleOnce(()=>{
      const physics=PhysicsSystem.instance;
      const crossingHeights:Array<[string,number,number,number]>=[];
      for(const crossing of avenue.corridorCrossings){
        const label=crossing.id==="c"?"121":"62";
        for(const x of [crossing.x-1,crossing.x,crossing.x+1])for(const z of [avenue.corridor.north-.5,avenue.corridorZ,avenue.corridor.south+1.8])
          crossingHeights.push([`${label}-flat-${x}-${z}`,x,z,0]);
        for(const side of [-1,1]){
          const name=side<0?"west":"east",edge=side<0?crossing.platformWestEdge:crossing.platformEastEdge;
          crossingHeights.push([`${label}-${name}-first-step`,edge-side*.48,avenue.corridorZ,.15],
            [`${label}-${name}-second-step`,edge-side*.16,avenue.corridorZ,.3],[`${label}-${name}-platform`,edge+side*.8,avenue.corridorZ,.3]);
        }
      }
      for(const [name,x,z,expected] of crossingHeights){
        const hit=physics.raycastClosest(new geometry.Ray(x,.8,z,0,-1,0),1,1,false),height=hit?physics.raycastClosestResult.hitPoint.y:-99;
        this.results.push({name,passed:hit&&Math.abs(height-expected)<.025,detail:height});
      }
      const yard=find("CampusDormitoryYardRoot",this.node.scene)!;
      for(const [name,pattern,expected] of [["planter-plant-top",/^DormYardPlanterLeaves(?:-\d+)?$/,yardSpec.planterPlantTopM],
        ["planter-low-wall",/^DormYardGreenPlanterWalls(?:-\d+)?$/,yardSpec.planterWallHeightM]] as const){
        const tops=yard.children.filter(n=>pattern.test(n.name)).map(n=>n.getComponent(MeshRenderer)?.mesh?.struct.maxPosition?.y??-99);
        const top=Math.max(...tops);this.results.push({name,passed:Math.abs(top-expected)<.01,detail:top});
      }
      for(const b of DORMITORY_BUILDINGS) for(let f=0;f<6;f++) {
        const p=dormWorldPoint(b,0,0),expected=f*3;
        const hit=physics.raycastClosest(new geometry.Ray(p.x,expected+.3,p.z,0,-1,0),1,.6,false);
        const height=hit?physics.raycastClosestResult.hitPoint.y:-99;
        this.results.push({name:`${b.id}-floor-${f+1}-height`,passed:hit&&Math.abs(height-expected)<.02,detail:height});
      }
      for(const d of createMapDestinations(createCourtLayout()).filter(d=>d.group==="宿舍区")) this.results.push({name:`jump-${d.id}`,passed:motor.teleportTo(d.position)});
      for(const [i,region] of CAMPUS_GROUND_REGIONS.entries()){
        const x=(region.west+region.east)/2,z=(region.north+region.south)/2;
        const hit=physics.raycastClosest(new geometry.Ray(x,.2,z,0,-1,0),1,.4,false);
        this.results.push({name:`ground-infill-${i}`,passed:hit&&Math.abs(physics.raycastClosestResult.hitPoint.y)<.025});
      }
      this.builder.setTransomOpen("B",101,true);
      this.results.push({name:"room101-top-hinged-transom-open",passed:this.builder.getTransomState("B",101)?.progress===1});
      this.builder.setTransomOpen("B",101,false);
      this.results.push({name:"room101-top-hinged-transom-close",passed:this.builder.getTransomState("B",101)?.progress===0});
      this.next();
    },1);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-dormitory-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-dormitory-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.4;
    this.publish();if(this.index>=this.scenarios.length)return;
    const p=this.scenarios[this.index].points[0],pos=new Vec3(p.x,.98+p.floor*3,p.z);
    this.actor.centerWorldPosition=pos;this.actor.node.setWorldPosition(pos);
    const cam=find("Main Camera",this.node.scene)!;cam.setWorldPosition(p.x+4,pos.y+4,p.z+6);cam.lookAt(pos);
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),s=this.scenarios[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.02,0));return;}
    const target=s.points[this.leg],p=this.actor.centerWorldPosition,dx=target.x-p.x,dz=target.z-p.z;
    const distance=Math.hypot(dx,dz);
    if(distance<.14){
      const passed=Math.abs(p.y-(.92+target.floor*3))<.25;
      if(!passed){this.results.push({name:s.name,passed:false,detail:{leg:this.leg,position:[p.x,p.y,p.z],target}});this.next();return;}
      this.leg++;this.elapsed=0;
      if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}
      return;
    }
    this.elapsed+=step;
    this.actor.move(new Vec3(dx/distance*Math.min(distance,step*4),-.03,dz/distance*Math.min(distance,step*4)));
    this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    if(this.elapsed>Math.hypot(target.x-s.points[this.leg-1].x,target.z-s.points[this.leg-1].z)/4+5){
      this.results.push({name:s.name,passed:false,detail:{leg:this.leg,position:[p.x,p.y,p.z],target}});this.next();
    }
  }
}
