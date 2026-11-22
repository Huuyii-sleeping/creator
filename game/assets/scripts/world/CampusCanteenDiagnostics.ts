import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusCanteenBuilder} from "./CampusCanteenBuilder";
import {CANTEEN_BASE_HEIGHT,CANTEEN_EXTERIOR_DOORS,CANTEEN_WRAP_ENTRANCES,CANTEEN_ENTRANCE_SPEC,CANTEEN_DOORS,CANTEEN_MAP_POINTS,CANTEEN_STAIRS,CANTEEN_BOOTHS,CANTEEN_BOOTH_ROWS,CANTEEN_SERVING_WINDOWS,CANTEEN_SPEC,CANTEEN_A_PLANTER,CANTEEN_A_PLANTER_NORTH,CANTEEN_THERMOS_RACK,canteenWorld,canteenLocal} from "./CampusCanteenLayout";
import {CANTEEN_EAST_DOORS,CANTEEN_EAST_MAP_POINTS,CANTEEN_EAST_PATHS,CANTEEN_EAST_WINDOWS} from "./CampusCanteenEastLayout";
const {ccclass}=_decorator;
interface Waypoint {x:number;y:number;z:number;}
interface Scenario {name:string;points:Waypoint[];door?:string;open?:boolean;blocked?:boolean;blockedAt?:Waypoint;}
interface Result {name:string;passed:boolean;detail?:unknown;}

// Opt-in build diagnostics. Exercise the same capsule, floor meshes and door colliders as play.
@ccclass("CampusCanteenDiagnostics")
export class CampusCanteenDiagnostics extends Component {
  private actor!:CapsuleCharacterController;
  private motor!:PlayerController;
  private builder!:CampusCanteenBuilder;
  private results:Result[]=[];
  private scenarios:Scenario[]=[];
  private index=-1;
  private leg=1;
  private elapsed=0;
  private settle=0;
  private arrival=0;
  private prepare(rootName:string):void {
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find(rootName,this.node.scene)!.getComponent(CampusCanteenBuilder)!;
  }
  public beginEast():void{
    this.prepare("CampusCanteenEastRoot");
    for(const d of CANTEEN_EAST_DOORS){
      const point=(sign:number):Waypoint=>({x:d.x+d.inward[0]*sign*2.4,y:0,z:d.z+d.inward[2]*sign*2.4});
      this.scenarios.push({name:`east-${d.id}-closed-blocks`,door:d.id,open:false,blocked:true,blockedAt:{x:d.x,y:0,z:d.z},points:[point(-1),point(1)]},
        {name:`east-${d.id}-open-in`,door:d.id,open:true,points:[point(-1),point(1)]},
        {name:`east-${d.id}-open-out`,door:d.id,open:true,points:[point(1),point(-1)]});
    }
    for(const path of CANTEEN_EAST_PATHS){
      const points=path.points.filter((_,i)=>i%8===0||i===path.points.length-1).map(([x,z])=>({x,y:0,z}));
      this.scenarios.push({name:`east-garden-${path.id}-forward`,points},{name:`east-garden-${path.id}-return`,points:[...points].reverse()});
    }
    this.scenarios.push({name:"east-road-forward",points:[{x:-38,y:0,z:-150},{x:13,y:0,z:-150}]},
      {name:"east-road-return",points:[{x:13,y:0,z:-150},{x:-38,y:0,z:-150}]},
      {name:"east-planter-side-passage",points:[{x:-35,y:0,z:-178},{x:-35,y:0,z:-121}]},
      {name:"east-garden-north-entry",points:[{x:-25,y:0,z:-150},{x:-25,y:0,z:-141}]},
      {name:"east-garden-west-entry",points:[{x:-35,y:0,z:-129.45},{x:-31,y:0,z:-129.45}]},
      {name:"east-garden-south-entry",points:[{x:-25,y:0,z:-117},{x:-25,y:0,z:-120}]});
    for(const z of [-151.5,-148.5])this.scenarios.push(
      {name:`east-planter-door-clearance-${z}-out`,points:[{x:-40.4,y:CANTEEN_BASE_HEIGHT,z},{x:-33,y:0,z}]},
      {name:`east-planter-door-clearance-${z}-back`,points:[{x:-33,y:0,z},{x:-40.4,y:CANTEEN_BASE_HEIGHT,z}]});
    this.publish();
    this.scheduleOnce(()=>{
      const physics=PhysicsSystem.instance;
      for(const p of CANTEEN_EAST_MAP_POINTS){
        const hit=physics.raycastClosest(new geometry.Ray(p.x,.2,p.z,0,-1,0),1,.4,false);
        this.results.push({name:`east-ground-${p.id}`,passed:hit&&Math.abs(physics.raycastClosestResult.hitPoint.y)<.025});
        this.results.push({name:`east-jump-${p.id}`,passed:this.motor.teleportTo({x:p.x,y:.98,z:p.z,yawDeg:p.yaw})});
      }
      for(const [i,w]of CANTEEN_EAST_WINDOWS.entries()){
        const sign=w.wall.endsWith("north")||w.wall.endsWith("west")?-1:1;
        const x=w.axis==="x"?w.center:w.at+sign*.2,z=w.axis==="z"?w.center:w.at+sign*.2;
        const hit=physics.raycastClosest(new geometry.Ray(x,(w.bottom+w.top)/2,z,w.axis==="z"?-sign:0,0,w.axis==="x"?-sign:0),1,.4,false);
        this.results.push({name:`east-window-${i}-closed-glass`,passed:hit});
      }
      this.next();
    },1.2);
  }
  public begin():void {
    this.prepare("CampusCanteenRoot");
    const local=(x:number,z:number,y=0):Waypoint=>canteenWorld(x,z,y+CANTEEN_BASE_HEIGHT);
    const ground=(x:number,z:number):Waypoint=>canteenWorld(x,z);
    for(const d of CANTEEN_DOORS){
      const exterior=CANTEEN_EXTERIOR_DOORS.some(door=>door===d),distance=exterior?3:2.4;
      const p=(sign:number)=>canteenWorld(d.x+d.inward[0]*sign*distance,d.z+d.inward[2]*sign*distance,
        sign<0&&exterior?0:CANTEEN_BASE_HEIGHT+d.floor*4.2);
      this.scenarios.push({name:`door-${d.id}-closed-blocks`,door:d.id,open:false,blocked:true,points:[p(-1),p(1)]},
        {name:`door-${d.id}-open-in`,door:d.id,open:true,points:[p(-1),p(1)]},
        {name:`door-${d.id}-open-out`,door:d.id,open:true,points:[p(1),p(-1)]});
    }
    for(const s of CANTEEN_STAIRS){
      const sign=s.westSide?1:-1;
      const up=[local(s.innerX+sign*.8,s.firstZ),local(s.turnX,s.firstZ,2.1),
        local(s.turnX,s.returnZ,2.1),local(s.innerX+sign*.8,s.returnZ,4.2)];
      this.scenarios.push({name:`${s.id}-stairs-up`,points:up},{name:`${s.id}-stairs-down`,points:[...up].reverse()});
      const edge=s.westSide?s.hole.west:s.hole.east,out=s.westSide?-1:1;
      this.scenarios.push({name:`${s.id}-upper-outer-protection`,blocked:true,blockedAt:local(edge,s.returnZ,4.2),
        points:[local(edge+out*.85,s.returnZ,4.2),local(edge-out*.85,s.returnZ,4.2)]});
    }
    this.scenarios.push({name:"south-west-stall-platform-aisle",points:[local(26,55.2,4.2),local(31.15,55.2,4.2),local(31.15,51,4.2)]},
      {name:"north-west-stall-platform-aisle",points:[local(26.5,4.8,4.2),local(31.15,4.8,4.2),local(31.15,9.5,4.2)]});
    for(const y of [0,4.2]){
      this.scenarios.push({name:`floor-${y}-north-south-main-aisle`,points:[local(46,8,y),local(46,52,y)]},
        {name:`floor-${y}-counter-to-wash`,points:[local(26,30,y),local(66.5,30,y),local(66.5,42,y)]},
        {name:`floor-${y}-staff-open-divisions`,door:y?undefined:"teacher-kitchen",open:!y,
          points:y?[local(18.4,6,y),local(18.4,30,y),local(18.4,54.05,y)]:
            [local(18.4,6),local(18.4,30),local(3.2,30),local(3.2,54.3),local(18.4,54.3)]},
        {name:`floor-${y}-continuous-counter-aisle`,points:[local(24.1,y?3.5:11,y),local(24.1,y?51.5:31.5,y)]});
    }
    const eastWalk=canteenLocal(CANTEEN_A_PLANTER_NORTH.east+1.2,CANTEEN_A_PLANTER.north-2),southEnd=canteenLocal(CANTEEN_A_PLANTER_NORTH.east+1.2,CANTEEN_A_PLANTER.south+1.5);
    this.scenarios.push({name:"teacher-south-entry-aisle",door:"teacher",open:true,points:[ground(25.9,63),local(25.9,36)]},
      {name:"teacher-counter-cross-aisle",points:[local(25.9,44),local(8.1,44)]},
      {name:"hot-water-west-facade-walk",points:[ground(-3.1,33),ground(-3.1,58)]},
      {name:"a-east-planter-thermos-walk",points:[ground(eastWalk.x,eastWalk.z),ground(southEnd.x,southEnd.z)]},
      {name:"a-east-planter-thermos-return",points:[ground(southEnd.x,southEnd.z),ground(eastWalk.x,eastWalk.z)]},
      {name:"a-east-planter-north-end-access",points:[ground(canteenLocal(CANTEEN_A_PLANTER.west+1,CANTEEN_A_PLANTER.north-1).x,eastWalk.z),ground(eastWalk.x,eastWalk.z)]},
      {name:"a-east-planter-south-end-access",points:[ground(canteenLocal(CANTEEN_A_PLANTER.west+1,CANTEEN_A_PLANTER.south+1.5).x,southEnd.z),ground(southEnd.x,southEnd.z)]});
    // Pause on each tread in both directions, including both sides of every entrance.
    for(const d of CANTEEN_EXTERIOR_DOORS)for(const side of [-1,1]){
      const offset=side*(d.width/2-.5),x=d.x+(d.axis==="x"?offset:0),z=d.z+(d.axis==="z"?offset:0);
      const points=[ground(x-d.inward[0]*3,z-d.inward[2]*3)];
      for(let i=0;i<CANTEEN_ENTRANCE_SPEC.steps;i++){
        const distance=CANTEEN_ENTRANCE_SPEC.landingDepth+(CANTEEN_ENTRANCE_SPEC.steps-i-.5)*CANTEEN_ENTRANCE_SPEC.tread;
        points.push(canteenWorld(x-d.inward[0]*distance,z-d.inward[2]*distance,(i+1)*CANTEEN_ENTRANCE_SPEC.riser));
      }
      points.push(local(x-d.inward[0]*.3,z-d.inward[2]*.3),local(x+d.inward[0]*1.2,z+d.inward[2]*1.2));
      this.scenarios.push({name:`entrance-${d.id}-${side}-up`,door:d.id,open:true,points},
        {name:`entrance-${d.id}-${side}-down`,door:d.id,open:true,points:[...points].reverse()});
    }
    for(const d of CANTEEN_WRAP_ENTRANCES)for(const side of [-1,1]){
      const spec=CANTEEN_ENTRANCE_SPEC,half=d.width/2+spec.widthMargin;
      const at=(offset:number,y:number):Waypoint=>canteenWorld(
        d.x-d.inward[0]*.85+(d.axis==="x"?side*offset:0),
        d.z-d.inward[2]*.85+(d.axis==="z"?side*offset:0),y);
      const points=[at(half+(spec.steps-1)*spec.tread+.8,0)];
      for(let i=0;i<spec.steps;i++)points.push(at(half+(spec.steps-i-1.5)*spec.tread,(i+1)*spec.riser));
      points.push(at(0,CANTEEN_BASE_HEIGHT),local(d.x+d.inward[0]*1.2,d.z+d.inward[2]*1.2));
      this.scenarios.push({name:`wrap-${d.id}-${side}-up`,door:d.id,open:true,points},
        {name:`wrap-${d.id}-${side}-down`,door:d.id,open:true,points:[...points].reverse()});
    }
    const subset=new URLSearchParams(window.location.search).get("subset");
    if(subset==="wrap")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("wrap-")||CANTEEN_WRAP_ENTRANCES.some(d=>s.name.startsWith(`door-${d.id}-`)));
    if(subset==="entrances")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("entrance-")||s.name.startsWith("door-"));
    if(subset==="stairs")this.scenarios=this.scenarios.filter(s=>s.name.includes("stairs"));
    if(subset==="doors")this.scenarios=this.scenarios.filter(s=>s.door);
    if(subset==="service")this.scenarios=this.scenarios.filter(s=>s.door?.startsWith("service-")||s.name.includes("staff-open-divisions"));
    if(subset==="refinement")this.scenarios=this.scenarios.filter(s=>s.name.includes("stairs")||s.blockedAt||s.name.includes("platform-aisle")||s.name.includes("counter-to-wash"));
    if(subset==="continuous")this.scenarios=this.scenarios.filter(s=>s.door?.startsWith("service-")||s.name.includes("staff-open-divisions")||s.name.includes("platform-aisle")||s.name.includes("counter-to-wash")||s.name.includes("continuous-counter-aisle"));
    if(subset==="details")this.scenarios=this.scenarios.filter(s=>s.door==="teacher"||s.door==="teacher-kitchen"||s.door==="service-0"||s.door?.startsWith("staff-")||
      s.name.startsWith("teacher-")||s.name.startsWith("hot-water-")||s.name.startsWith("a-east-")||s.name.includes("stairs")||s.name.includes("counter-to-wash")||s.name.includes("continuous-counter-aisle"));
    if(subset==="a-east")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("a-east-"));
    this.publish();
    this.scheduleOnce(()=>{
      const physics=PhysicsSystem.instance;
      for(const p of CANTEEN_MAP_POINTS){
        const w=canteenWorld(p.x,p.z,p.y);
        const hit=physics.raycastClosest(new geometry.Ray(w.x,w.y+.2,w.z,0,-1,0),1,.4,false);
        const height=hit?physics.raycastClosestResult.hitPoint.y:-99;
        this.results.push({name:`ground-${p.id}`,passed:hit&&Math.abs(height-w.y)<.025,detail:height});
        this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({...w,y:w.y+.98,yawDeg:p.yaw})});
      }
      for(const win of CANTEEN_SERVING_WINDOWS){
        const point=(at:number,h:number)=>canteenWorld(win.axis==="z"?win.coord:at,win.axis==="z"?at:win.coord,CANTEEN_BASE_HEIGHT+win.floor*4.2+h);
        const probe=(name:string,at:number,h:number,expect:boolean):void=>{
          const p=point(at,h),n=win.normal;
          const hit=physics.raycastClosest(new geometry.Ray(p.x+n[0]*.18,p.y,p.z+n[2]*.18,-n[0],0,-n[2]),1,.36,false);
          this.results.push({name:`row-${win.id}-${name}`,passed:hit===expect});
        };
        probe("serving-opening",win.at,(win.bottom+win.top)/2,false);
        probe("end-enclosed",win.at+win.width/2+.04,(win.bottom+win.top)/2,true);
        probe("upper-enclosed",win.at,2.15,true);
        const row=CANTEEN_BOOTH_ROWS[win.id],lo=win.axis==="z"?row.north:row.west,hi=win.axis==="z"?row.south:row.east,samples:number[]=[];
        for(let at=lo+.08;at<hi-.07;at+=.75)samples.push(at);
        const members=CANTEEN_BOOTHS.filter(b=>b.floor===row.floor&&b.side===row.side&&b.west>=row.west-1e-6&&b.east<=row.east+1e-6&&b.north>=row.north-1e-6&&b.south<=row.south+1e-6);
        for(const b of members){const at=win.axis==="z"?b.south:b.east;if(at<hi-1e-6)samples.push(at);}
        samples.forEach((at,i)=>probe(`continuous-opening-${i}`,at,(win.bottom+win.top)/2,false));
        const p=point(win.at,CANTEEN_SPEC.boothHeight+.3);
        // Sample inward of the fascia, on the solid canopy rather than its front edge.
        const hit=physics.raycastClosest(new geometry.Ray(p.x-win.normal[0]*.3,p.y,p.z-win.normal[2]*.3,0,-1,0),1,.5,false);
        this.results.push({name:`row-${win.id}-canopy-enclosed`,passed:hit&&Math.abs(physics.raycastClosestResult.hitPoint.y-(CANTEEN_BASE_HEIGHT+win.floor*4.2+CANTEEN_SPEC.boothHeight+.04))<.025});
      }
      this.next();
    },1.2);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-canteen-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-canteen-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,
      index:this.index,total:this.scenarios.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.6;this.arrival=0;
    this.publish();if(this.index>=this.scenarios.length)return;
    const s=this.scenarios[this.index];if(s.door)this.builder.setDoorOpen(s.door,!!s.open);
    const p=s.points[0],placement={...p,y:p.y+.98,yawDeg:0};
    if(!this.motor.teleportTo(placement)){this.results.push({name:s.name,passed:false,detail:"start teleport rejected"});this.next();return;}
    const cam=find("Main Camera",this.node.scene)!;cam.setWorldPosition(p.x+4,p.y+4,p.z+6);cam.lookAt(new Vec3(p.x,p.y+1,p.z));
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.scenarios.length)return;
    const step=Math.min(dt,.05),s=this.scenarios[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);return;}
    const target=s.points[this.leg],p=this.actor.centerWorldPosition,dx=target.x-p.x,dz=target.z-p.z,distance=Math.hypot(dx,dz);
    if(distance<.14){
      if(s.blocked){this.results.push({name:s.name,passed:false,detail:"blocking surface was traversed"});this.next();return;}
      // Descending a tread needs time to settle before comparing the destination floor.
      this.arrival+=step;this.actor.move(new Vec3(0,-.03,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
      if(this.arrival<.6)return;
      const q=this.actor.centerWorldPosition,passed=Math.abs(q.y-(.92+target.y))<.2;
      if(!passed){this.results.push({name:s.name,passed:false,detail:{leg:this.leg,position:[q.x,q.y,q.z],target}});this.next();return;}
      this.leg++;this.elapsed=0;this.arrival=0;
      if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}return;
    }
    this.elapsed+=step;
    this.actor.move(new Vec3(dx/distance*Math.min(distance,step*4),-.03,dz/distance*Math.min(distance,step*4)));
    this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    const duration=s.blocked?2.5:Math.hypot(target.x-s.points[this.leg-1].x,target.z-s.points[this.leg-1].z)/4+5;
    if(this.elapsed>duration){
      const d=s.door?CANTEEN_DOORS.find(d=>d.id===s.door):null;
      const w=d?canteenWorld(d.x,d.z):s.blockedAt??null;
      const blockedHere=!!w&&Math.hypot(p.x-w.x,p.z-w.z)<.75&&Math.abs(p.y-(.92+target.y))<.2;
      this.results.push({name:s.name,passed:!!s.blocked&&blockedHere,detail:{leg:this.leg,position:[p.x,p.y,p.z],target}});this.next();
    }
  }
}
