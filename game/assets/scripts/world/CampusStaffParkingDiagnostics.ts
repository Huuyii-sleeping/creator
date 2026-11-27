import {NORTH_EAST_PLANTING_EAST_RETURN} from "./CampusNorthEastPlantingLayout";
import {STAFF_PARKING_PINES,STAFF_PARKING_PLANTING_BEDS} from "./CampusStaffParkingPlantingLayout";
import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {STAFF_PARKING_BOUNDS as b,STAFF_PARKING_ENTRANCES,STAFF_PARKING_BOUNDARY_SEGMENTS,staffParkingWorld} from "./CampusStaffParkingLayout";
import {CAMPUS_ENTRANCE_LAYOUT} from "./CampusEntranceLayout";
import {CAMPUS_WORLD_BOUNDS} from "./CampusWorldBounds";
import {EAST_BOUNDARY_INNER_X,EAST_BOUNDARY_SOUTH,createEastBoundaryWall,createNorthBoundaryWall,createWestBoundaryWalls,WEST_BOUNDARY_FENCE_JOIN,EAST_BOUNDARY_SPEC} from "./CampusEastBoundaryLayout";
import {DORMITORY_NORTH_PATH} from "./CampusDormitoryLayout";
const {ccclass}=_decorator;
type Point=[number,number];
interface Scenario {name:string;points:Point[];blocked?:boolean;}
@ccclass("CampusStaffParkingDiagnostics")
export class CampusStaffParkingDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;
  private scenarios:Scenario[]=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;
  public begin(boundary:"east"|"north"|"west"|null=null):void {
    const player=find("PlayerRoot",this.node.scene)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const w=(x:number,z:number):Point=>{const p=staffParkingWorld(x,z);return[p.x,p.z];};
    if(boundary==="west"){
      const bounds=CAMPUS_WORLD_BOUNDS,x=bounds.west+EAST_BOUNDARY_SPEC.thicknessM,join=WEST_BOUNDARY_FENCE_JOIN;
      const add=(name:string,points:Point[])=>this.scenarios.push({name,points},{name:name+"-reverse",points:[...points].reverse()});
      for(const [i,z]of [bounds.north+5,-112,join.z-5].entries())
        this.scenarios.push({name:`west-wall-${i}-blocks`,points:[[x+1.5,z],[x-.8,z]],blocked:true});
      add("west-side-lane",[[x+1.3,bounds.north+3],[x+1.3,join.z-2]]);
      add("northwest-road-junction",[[x+1.3,DORMITORY_NORTH_PATH.z+5],[x+1.3,DORMITORY_NORTH_PATH.z],[DORMITORY_NORTH_PATH.west+5,DORMITORY_NORTH_PATH.z]]);
      add("southwest-playground-lane",[[join.x-2,join.z-12],[join.x-2,join.z-2]]);
      this.scenarios.push({name:"southwest-return-blocks",points:[[x+1.3,join.z-1.5],[x+1.3,join.z+.8]],blocked:true});
      this.scheduleOnce(()=>{
        PhysicsSystem.instance.syncSceneToPhysics();
        for(const wall of createWestBoundaryWalls(bounds)){
          const axis=wall.name==="CampusWestConcreteWall"?2:0;
          for(let v=wall.position[axis]-wall.size[axis]/2+.1;v<wall.position[axis]+wall.size[axis]/2;v+=4){
            const ray=axis===2?new geometry.Ray(x+1,1.4,v,-1,0,0):new geometry.Ray(v,1.4,join.z+.8,0,0,-1);
            const hit=PhysicsSystem.instance.raycastClosest(ray,1,2,false);
            this.results.push({name:`${wall.name}-ray-${v.toFixed(1)}`,passed:hit&&/Campus(West|Southwest)ConcreteWall/.test(PhysicsSystem.instance.raycastClosestResult.collider.node.name)});
          }
        }
        for(let z=bounds.north+3;z<join.z-2;z+=4){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x+1.3,.5,z,0,-1,0),1,1,false);
          this.results.push({name:`west-lane-ground-${z.toFixed(1)}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.01});
        }
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(join.x-.05,1.4,join.z+.8,0,0,-1),1,2,false);
        this.results.push({name:"southwest-fence-wall-end",passed:hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name.startsWith("CampusSouthwestConcreteWall")});
        const beyond=PhysicsSystem.instance.raycastClosest(new geometry.Ray(join.x+1,.8,join.z-1,0,0,1),1,2,false);
        this.results.push({name:"southwest-existing-fence",passed:beyond&&!PhysicsSystem.instance.raycastClosestResult.collider.node.name.includes("ConcreteWall"),detail:beyond?PhysicsSystem.instance.raycastClosestResult.collider.node.name:null});
        this.next();
      },1.5);
      return;
    }
    if(boundary==="north"){
      const bounds=CAMPUS_WORLD_BOUNDS,wall=createNorthBoundaryWall(bounds),z=bounds.north+EAST_BOUNDARY_SPEC.thicknessM;
      const xs=[bounds.west+5,(bounds.west+bounds.east)/2,bounds.east-5],road=DORMITORY_NORTH_PATH;
      const add=(name:string,points:Point[])=>this.scenarios.push({name,points},{name:name+"-reverse",points:[...points].reverse()});
      for(const [i,x]of xs.entries()){
        this.scenarios.push({name:`north-wall-${i}-blocks`,points:[[x,z+1.5],[x,z-.8]],blocked:true});
        add(`north-inner-${i}-walk`,[[x-2,z+1.2],[x+2,z+1.2]]);
      }
      add("existing-north-road",[[road.west+.5,road.z],[road.east-.5,road.z]]);
      for(const [id,x]of [["c",road.bambooX],["ab",road.abBambooX]] as Array<[string,number]>)
        add(`north-road-${id}-junction`,[[x,road.z+7],[x,road.z],[x+4,road.z]]);
      this.scheduleOnce(()=>{
        PhysicsSystem.instance.syncSceneToPhysics();
        // Sample the full wall; probe the northeast corner separately below.
        for(let x=bounds.west+.1;x<bounds.east;x+=4){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,1.4,z+1,0,0,-1),1,2,false);
          this.results.push({name:`north-wall-ray-${x.toFixed(1)}`,passed:hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name.startsWith(wall.name)});
        }
        for(let x=road.west+.5;x<road.east;x+=4){
          const level=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,.5,road.z,0,-1,0),1,1,false);
          this.results.push({name:`north-road-level-${x.toFixed(1)}`,passed:level&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.01});
        }
        const corner=PhysicsSystem.instance.raycastClosest(new geometry.Ray(EAST_BOUNDARY_INNER_X-1,1.4,z+.1,Math.SQRT1_2,0,-Math.SQRT1_2),1,2,false);
        this.results.push({name:"northeast-wall-junction",passed:corner&&/Campus(North|East)ConcreteWall/.test(PhysicsSystem.instance.raycastClosestResult.collider.node.name)});
        this.next();
      },1.5);
      return;
    }
    if(boundary==="east"){
      const bounds=CAMPUS_WORLD_BOUNDS,x=EAST_BOUNDARY_INNER_X,zs=[NORTH_EAST_PLANTING_EAST_RETURN.south+6,(bounds.north+CAMPUS_ENTRANCE_LAYOUT.guard.north)/2,-2];
      for(const [i,z]of zs.entries()){
        this.scenarios.push({name:`east-wall-${i}-blocks`,points:[[x-1.5,z],[x+.8,z]],blocked:true});
        const route:Point[]=[[x-2,z-4],[x-2,z+4]];
        this.scenarios.push({name:`east-strip-${i}-walk`,points:route},{name:`east-strip-${i}-reverse`,points:[...route].reverse()},
          {name:`east-strip-${i}-cross`,points:[[x-1.5,z],[x-EAST_BOUNDARY_SPEC.clearWidthM+1,z]]});
      }
      this.scheduleOnce(()=>{
        PhysicsSystem.instance.syncSceneToPhysics();
        const wall=createEastBoundaryWall(bounds);
        for(const [i,z]of zs.entries()){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x-1,1.4,z,1,0,0),1,2,false);
          this.results.push({name:`east-wall-ray-${i}`,passed:hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name.startsWith(wall.name)});
          const ground=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x-EAST_BOUNDARY_SPEC.clearWidthM/2,.5,z,0,-1,0),1,2,false);
          const y=ground?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:null;
          this.results.push({name:`east-strip-level-${i}`,passed:ground&&Math.abs(y!)<.01,detail:y});
        }
        const fence=STAFF_PARKING_BOUNDARY_SEGMENTS[4],end=staffParkingWorld(fence.end[0],fence.end[1]);
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x-.25,1.4,end.z-1,0,0,1),1,2,false);
        this.results.push({name:"east-wall-fence-junction",passed:Math.abs(end.x-x)<.001&&hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name===fence.name});
        const beyond=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x-1,1.4,EAST_BOUNDARY_SOUTH+1,1,0,0),1,2,false);
        this.results.push({name:"east-wall-no-south-overhang",passed:!beyond});
        const tip=STAFF_PARKING_PLANTING_BEDS[1],ground=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x-.8,.5,b.north+tip.north+.7,0,-1,0),1,2,false);
        const y=ground?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:null;
        this.results.push({name:"extended-planting-level",passed:ground&&Math.abs(y!)<.01,detail:y});
        this.next();
      },1.5);
      return;
    }
    for(const entry of STAFF_PARKING_ENTRANCES){
      const x=(entry.west+entry.east)/2,route=[w(x,-2),w(x,2),w(x,7.6),w(14,7.6)];
      this.scenarios.push({name:`north-${entry.id}-in`,points:route},{name:`north-${entry.id}-out`,points:[...route].reverse()});
    }
    this.scenarios.push({name:"central-aisle-both-directions",points:[w(2,7.6),w(26,7.6),w(2,7.6)]},
      {name:"north-inner-crossing",points:[w(2,2),w(26,2)]},
      {name:"west-short-wall-blocks",points:[w(1.5,6),w(-1.3,6)],blocked:true},
      {name:"east-short-wall-blocks",points:[w(26.5,6),w(29.3,6)],blocked:true},
      {name:"south-wall-blocks",points:[w(2,10.5),w(2,13.3)],blocked:true},
      {name:"north-center-wall-blocks",points:[w(14,-1.5),w(14,1.3)],blocked:true},
      {name:"parked-bike-blocks",points:[w(5.1,7.6),w(5.1,5)],blocked:true});
    for(const [i,f]of STAFF_PARKING_BOUNDARY_SEGMENTS.entries()){
      const x=(f.start[0]+f.end[0])/2,z=(f.start[1]+f.end[1])/2;
      const dx=f.end[0]-f.start[0],dz=f.end[1]-f.start[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
      // Probe above the low retaining walls, independently of their colliders.
      this.scheduleOnce(()=>{
        PhysicsSystem.instance.syncSceneToPhysics();
        const a=staffParkingWorld(x-nx*1.5,z-nz*1.5);
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(a.x,1.4,a.z,nx,0,nz),1,3,false);
        this.results.push({name:`boundary-fence-ray-${i}`,passed:hit&&PhysicsSystem.instance.raycastClosestResult.collider.node.name===f.name});
      },1.4);
    }
    // Actual character crossing attempts on the two unobstructed outward extensions.
    for(const i of [0,4]){const f=STAFF_PARKING_BOUNDARY_SEGMENTS[i],x=(f.start[0]+f.end[0])/2,z=f.start[1];
      this.scenarios.push({name:`boundary-extension-${i}-blocks`,points:[w(x,z-1.5),w(x,z+1.3)],blocked:true});}
    const plantingRoutes:Scenario[]=[
      {name:"planting-north-approach",points:[w(-13,-1.5),w(STAFF_PARKING_PLANTING_BEDS[1].east-.8,-1.5)]},
      {name:"planting-west-lawn",points:[w(-13,.7),w(-1.8,.7)]},
      {name:"planting-east-lawn",points:[w(30,.7),w(STAFF_PARKING_PLANTING_BEDS[1].east-.8,.7)]},
    ];
    for(const route of plantingRoutes)this.scenarios.push(route,{name:route.name+"-reverse",points:[...route.points].reverse()});
    for(const i of [1,8]){const tree=STAFF_PARKING_PINES[i];
      this.scenarios.push({name:`planting-pine-${tree.id}-blocks`,points:[w(tree.x,tree.z-1.5),w(tree.x,tree.z+1.3)],blocked:true});}
    const g=CAMPUS_ENTRANCE_LAYOUT.guard,cx=(g.west+g.east)/2;
    const guard:Point[]=[[cx,g.north-1.5],[cx,g.north+2]];
    this.scenarios.push({name:"enlarged-guard-door-in",points:guard},{name:"enlarged-guard-door-out",points:[...guard].reverse()},
      {name:"guard-to-parking-open-gap",points:[[g.east+2,g.north-1.5],w(2,-1.5)]});
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const [i,p]of [w(2,0),w(26,0),w(14,7.6),w(14,2),[g.east+7,g.north+2] as Point,...STAFF_PARKING_PLANTING_BEDS.map(q=>w((q.west+q.east)/2,q.north+.8))].entries()){
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(p[0],.5,p[1],0,-1,0),1,2,false);
        const y=hit?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:null;
        this.results.push({name:`level-ground-${i}`,passed:hit&&Math.abs(y!)<.01,detail:y});
      }this.next();
    },1.5);
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.6;
    if(this.index<this.scenarios.length){const p=this.scenarios[this.index].points[0];
      const ok=this.motor.teleportTo({x:p[0],y:.98,z:p[1],yawDeg:180});
      if(!ok){this.results.push({name:this.scenarios[this.index].name,passed:false,detail:"teleport rejected"});this.next();return;}
    }else{
      const camera=find("Main Camera",this.node.scene)!;
      const view=new URLSearchParams(window.location.search).get("view");
      if(new URLSearchParams(window.location.search).get("qa")==="west-boundary"){
        camera.setWorldPosition(CAMPUS_WORLD_BOUNDS.west+35,22,WEST_BOUNDARY_FENCE_JOIN.z+26);camera.lookAt(new Vec3(CAMPUS_WORLD_BOUNDS.west+11,1,WEST_BOUNDARY_FENCE_JOIN.z-14));
      }else if(new URLSearchParams(window.location.search).get("qa")==="north-boundary"){
        camera.setWorldPosition(-143,62,CAMPUS_WORLD_BOUNDS.north+75);camera.lookAt(new Vec3(-143,0,CAMPUS_WORLD_BOUNDS.north+8));
      }else if(view==="junction"){
        camera.setWorldPosition(EAST_BOUNDARY_INNER_X-12,9,b.north-13);camera.lookAt(new Vec3(EAST_BOUNDARY_INNER_X-9,1,b.north+3));
      }else if(new URLSearchParams(window.location.search).get("qa")==="east-boundary"){
        camera.setWorldPosition(EAST_BOUNDARY_INNER_X-10,62,b.north+58);camera.lookAt(new Vec3(EAST_BOUNDARY_INNER_X-16,0,-62));
      }else if(view==="boundary-east"){
        camera.setWorldPosition(b.east+18,58,b.north+42);camera.lookAt(new Vec3(b.east+10,0,b.north-19));
      }else if(view==="planting"){
        camera.setWorldPosition(b.west+5,8,b.north-17);camera.lookAt(new Vec3(b.west-7,1.2,b.north+3));
      }else if(view==="east-planting"){
        camera.setWorldPosition(b.east-5,8,b.north-17);camera.lookAt(new Vec3(b.east+14,1.2,b.north+3));
      }else if(view==="detail"){
        camera.setWorldPosition(b.west+7,2.5,b.north-8);camera.lookAt(new Vec3(b.west+15,1,b.north+7));
      }else{camera.setWorldPosition(b.west+2,29,b.south+43);camera.lookAt(new Vec3(b.west+2,0,b.north+5));}
      const p=staffParkingWorld(2,-1.5);this.motor.teleportTo({x:p.x,y:.98,z:p.z,yawDeg:180});
    }
    this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),s=this.scenarios[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);return;}
    const p=this.actor.centerWorldPosition,target=s.points[this.leg],dx=target[0]-p.x,dz=target[1]-p.z,d=Math.hypot(dx,dz);
    if(d<.16){
      if(s.blocked){this.results.push({name:s.name,passed:false,detail:"obstacle crossed"});this.next();return;}
      if(Math.abs(p.y-.92)>.2){this.results.push({name:s.name,passed:false,detail:{height:p.y}});this.next();return;}
      this.leg++;this.elapsed=0;if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}return;
    }
    this.elapsed+=step;this.actor.move(new Vec3(dx/d*Math.min(d,step*4),-.03,dz/d*Math.min(d,step*4)));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    const start=s.points[this.leg-1],limit=s.blocked?2.2:Math.hypot(target[0]-start[0],target[1]-start[1])/4+4;
    if(this.elapsed>limit){this.results.push({name:s.name,passed:!!s.blocked&&d>.6&&d<2.6,detail:{position:[p.x,p.y,p.z],target}});this.next();}
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-staff-parking-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-staff-parking-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,index:this.index,total:this.scenarios.length,results:this.results});
  }
}
