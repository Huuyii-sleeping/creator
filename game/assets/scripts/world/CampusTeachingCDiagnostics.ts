import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusTeachingCBuilder} from "./CampusTeachingCBuilder";
import {type TeachingBPhysics} from "./CampusTeachingBBuilder";
import {TEACHING_C_DESTINATIONS,TEACHING_C_ORIGIN,TEACHING_C_SPEC,teachingCWorld} from "./CampusTeachingCLayout";
import {TEACHING_B_ORIGIN} from "./CampusTeachingBLayout";
import {TEACHING_C_PLAZA,TEACHING_C_PLANTERS,TEACHING_C_LANDSCAPE_SPEC,TEACHING_C_LANDSCAPE_DESTINATIONS} from "./CampusTeachingCLandscapeLayout";
const {ccclass}=_decorator;
type TeachingVec=[number,number,number];
interface Scenario {name:string;points:TeachingVec[];door?:string;open?:boolean;blocked?:boolean;}
interface Result {name:string;passed:boolean;detail?:unknown;}
const world=(x:number,y:number,z:number):TeachingVec=>{const p=teachingCWorld({x,y,z});return[p.x,p.y,p.z];};
interface RearStair {id:string;frame:number[];near:number;far:number;landingEnd:number;halfWidth:number;}
interface Classroom {name:string;floor:number;shape:string;centerM:TeachingVec;angleRange?:number[];centerX?:number;innerRadiusM?:number;outerRadiusM?:number;doorLabels:string[];interior:{boardFrame:number[];rows:number;columns:number};}
type CPhysics=TeachingBPhysics&{rooms:Classroom[];rearStairs:RearStair[];entranceSteps:Array<{id:string;outsideM:TeachingVec;insideM:TeachingVec}>};
const framed=(f:number[],u:number,y:number,v:number):TeachingVec=>world(f[0]+f[2]*u+f[4]*v,y,f[1]+f[3]*u+f[5]*v);
@ccclass("CampusTeachingCDiagnostics")
export class CampusTeachingCDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;private builder!:CampusTeachingCBuilder;
  private results:Result[]=[];private scenarios:Scenario[]=[];private index=-1;private leg=1;private elapsed=0;private settle=0;private arrival=0;
  public begin(source:TeachingBPhysics|null):void {
    const data=source as CPhysics|null;
    const player=find("PlayerRoot",this.node.scene)!;
    this.actor=player.getComponent(CapsuleCharacterController)!;this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    this.builder=find("CampusTeachingCRoot",this.node.scene)!.getComponent(CampusTeachingCBuilder)!;
    if(!data){this.results.push({name:"physics-data",passed:false});this.index=0;this.publish();return;}
    for(let f=0;f<3;f++){
      const y=TEACHING_C_SPEC.firstFloorM+f*3.6;
      for(const sign of [-1,1]){
        // Turn on the arrival platform, clear of the flight railing ends at z=10.6.
        const points=[world(0,y,13.5),world(0,y,11.5),world(0,y+1.8,4.5),world(sign*3.4,y+1.8,4.5),world(sign*3.4,y+3.6,11.5),world(0,y+3.6,11.5),world(0,y+3.6,13.5)];
        this.scenarios.push({name:`central-${f+1}-${sign}-up`,points},{name:`central-${f+1}-${sign}-down`,points:[...points].reverse()});
      }
      for(const rear of data.rearStairs){
        const r=rear.frame,d=1.225,v=(rear.far+rear.landingEnd)/2;
        const points=[framed(r,-d,y,14.4),framed(r,-d,y+1.8,v),framed(r,d,y+1.8,v),framed(r,d,y+3.6,14.4)];
        this.scenarios.push({name:`rear-${rear.id}-${f+1}-up`,points},{name:`rear-${rear.id}-${f+1}-down`,points:[...points].reverse()});
      }
    }
    // Open all doors for complete circulation before individual open/closed checks.
    const front=[world(0,0,27),world(0,TEACHING_C_SPEC.firstFloorM,17)];
    this.scenarios.push({name:"site-front-in",points:front},{name:"site-front-out",points:[...front].reverse()});
    for(const entry of data.entranceSteps){
      const points=[world(...entry.outsideM),world(...entry.insideM)];
      this.scenarios.push({name:`entry-${entry.id}-up`,points,door:entry.id,open:true},
        {name:`entry-${entry.id}-down`,points:[...points].reverse(),door:entry.id,open:true});
    }
    // Follow the open west side of both wall-attached beds, clear of the entrance steps.
    const passageX=TEACHING_C_PLANTERS[0].west-2.4;
    const site:TeachingVec[]=[[passageX,0,TEACHING_B_ORIGIN.z],[passageX,0,TEACHING_C_ORIGIN.z+TEACHING_C_SPEC.straightLengthM/2+TEACHING_C_SPEC.outerRadiusM-1.4]];
    this.scenarios.push({name:"site-west-passage",points:site},{name:"site-west-passage-reverse",points:[...site].reverse()});
    const plaza=TEACHING_C_PLAZA,band=TEACHING_C_LANDSCAPE_SPEC.grassWidthM;
    const nw:TeachingVec[]=[[plaza.west-1,0,plaza.north-1],[plaza.west+band+2,0,plaza.north+band+2]];
    const seX=plaza.east-band-TEACHING_C_LANDSCAPE_SPEC.entranceWidthM/2;
    const se:TeachingVec[]=[[seX,0,plaza.south+2],[seX,0,plaza.south-band-2]];
    const circuit:TeachingVec[]=[[plaza.west+band+1,0,plaza.north+band+1],[plaza.east-band-1,0,plaza.north+band+1],
      [plaza.east-band-1,0,plaza.south-band-1],[plaza.west+band+1,0,plaza.south-band-1],[plaza.west+band+1,0,plaza.north+band+1]];
    for(const [name,points]of [["nw",nw],["se",se],["circuit",circuit]] as Array<[string,TeachingVec[]]>)
      this.scenarios.push({name:`landscape-${name}`,points},{name:`landscape-${name}-reverse`,points:[...points].reverse()});
    const entrance:TeachingVec[]=[[TEACHING_C_PLANTERS[0].west-8,0,TEACHING_C_ORIGIN.z],[TEACHING_C_PLANTERS[0].west-1.3,0,TEACHING_C_ORIGIN.z]];
    this.scenarios.push({name:"landscape-front-clear",points:entrance},{name:"landscape-front-clear-reverse",points:[...entrance].reverse()},
      {name:"landscape-planter-blocks",points:[[passageX,0,TEACHING_C_ORIGIN.z-15.1],[TEACHING_C_PLANTERS[0].west+.8,0,TEACHING_C_ORIGIN.z-15.1]],blocked:true},
      {name:"landscape-side-passage",points:site},{name:"landscape-side-passage-reverse",points:[...site].reverse()});
    const outer=TEACHING_C_SPEC.outerRadiusM;
    this.scenarios.push({name:"landscape-wrap-east-blocks",points:worldRoute([[outer+3,-4],[outer+.7,-4]]),blocked:true});
    function worldRoute(points:number[][]):TeachingVec[]{return points.map(([x,dz])=>[TEACHING_C_ORIGIN.x+x,0,TEACHING_C_ORIGIN.z+dz]);}
    const eastPath=worldRoute([[outer+3,-8],[outer+3,8]]);
    this.scenarios.push({name:"landscape-wrap-east-walk",points:eastPath},{name:"landscape-wrap-east-reverse",points:[...eastPath].reverse()});
    for(const [id,cx,angle]of [["north",-TEACHING_C_SPEC.straightLengthM/2,Math.PI],["south",TEACHING_C_SPEC.straightLengthM/2,0]] as const){
      const r=outer+3,points=[-.16,.16].map(d=>world(cx+r*Math.cos(angle+d),0,r*Math.sin(angle+d)));
      this.scenarios.push({name:`landscape-wrap-${id}-walk`,points},{name:`landscape-wrap-${id}-reverse`,points:[...points].reverse()});
      this.scenarios.push({name:`landscape-wrap-${id}-blocks`,points:[world(cx+r*Math.cos(angle),0,r*Math.sin(angle)),world(cx+(outer+.7)*Math.cos(angle),0,(outer+.7)*Math.sin(angle))],blocked:true});
    }
    const l=TEACHING_C_SPEC.straightLengthM/2,r=13.5;
    for(let floor=0;floor<4;floor++){
      const points:TeachingVec[]=[];
      points.push(world(-l,(TEACHING_C_SPEC.firstFloorM+floor*3.6),-r),world(l,(TEACHING_C_SPEC.firstFloorM+floor*3.6),-r));
      for(let i=1;i<=12;i++){const a=-Math.PI/2+i*Math.PI/12;points.push(world(l+r*Math.cos(a),(TEACHING_C_SPEC.firstFloorM+floor*3.6),r*Math.sin(a)));}
      // Ground-floor courtyard door leaves swing into the corridor; pass on their outside.
      if(floor===0)points.push(world(l,TEACHING_C_SPEC.firstFloorM,14.2),world(-l,TEACHING_C_SPEC.firstFloorM,14.2));
      points.push(world(-l,(TEACHING_C_SPEC.firstFloorM+floor*3.6),r));
      for(let i=1;i<=12;i++){const a=Math.PI/2+i*Math.PI/12;points.push(world(-l+r*Math.cos(a),(TEACHING_C_SPEC.firstFloorM+floor*3.6),r*Math.sin(a)));}
      this.scenarios.push({name:`corridor-${floor+1}-circuit`,points});
    }
    const groups=new Map<string,typeof data.doors>();
    for(const leaf of data.doors){const leaves=groups.get(leaf.label)??[];leaves.push(leaf);groups.set(leaf.label,leaves);}
    for(const [label,leaves]of groups){
      if(!this.builder.getDoorState(label))continue; // Existing bridge openings have no door.
      const leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]);
      const nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
      const x=leaves.reduce((n,l)=>n+(l.position[0]+l.center[0])/leaves.length,0),z=leaves.reduce((n,l)=>n+(l.position[2]+l.center[2])/leaves.length,0);
      const offset=label.startsWith("Classroom_")?1.1:.65;
      const points=[world(x-nx*offset,leaf.position[1],z-nz*offset),world(x+nx*offset,leaf.position[1],z+nz*offset)];
      if(/^Classroom_[1-4]_(N01|L01|R03)_(Front|Rear)$/.test(label)||!label.startsWith("Classroom_"))this.scenarios.push(
        {name:label+"-closed",points,door:label,open:false,blocked:true},
        {name:label+"-open",points,door:label,open:true},
        {name:label+"-reverse",points:[...points].reverse(),door:label,open:true});
    }
    for(const room of data.rooms){
      if(!/^[1-4](N01|L01)$/.test(room.name))continue;
      const y=room.centerM[1],f=room.interior.boardFrame;
      const front=room.shape==="rectangle"?2:1.8,back=room.shape==="rectangle"?7.25:8.1;
      const points=[framed(f,0,y,front),framed(f,0,y,back)];
      this.scenarios.push({name:`classroom-${room.name}-aisle`,points},
        {name:`classroom-${room.name}-aisle-reverse`,points:[...points].reverse()});
      // Closed-loop route between the two room doors, behind the teaching zone for
      // rectangular rooms and inside the first desk row for curved rooms.
      const doorCenters=room.doorLabels.map(label=>{const leaves=groups.get(label)!;const d=leaves[0];
        return[d.position[0]+d.center[0],y,d.position[2]+d.center[2]] as TeachingVec;});
      if(room.shape==="rectangle"){
        const via=(p:TeachingVec):TeachingVec=>{const dx=p[0]-f[0],dz=p[2]-f[1],v=dx*f[4]+dz*f[5];return framed(f,3.95,y,v);};
        const path=[world(...doorCenters[0]),via(doorCenters[0]),via(doorCenters[1]),world(...doorCenters[1])];
        this.scenarios.push({name:`classroom-${room.name}-front-to-rear`,points:path});
      }else{
        const a=room.angleRange!,cx=room.centerX!,angles=[a[0]+.055,a[1]-.055];
        const path=[world(...doorCenters[0]),...angles.map(at=>world(cx+16.7*Math.cos(at),y,16.7*Math.sin(at))),world(...doorCenters[1])];
        this.scenarios.push({name:`classroom-${room.name}-front-to-rear`,points:path});
      }
    }
    const subset=new URLSearchParams(window.location.search).get("subset");
    if(subset==="classrooms")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("classroom-")||/^Classroom_/.test(s.name));
    if(subset==="landscape")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("landscape-")||s.name.startsWith("entry-"));
    if(subset==="landscape-wrap")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("landscape-wrap-")||s.name.startsWith("entry-"));
    if(subset==="landscape-planters")this.scenarios=this.scenarios.filter(s=>/^landscape-(front-clear|planter-blocks|side-passage)/.test(s.name));
    if(subset==="landscape-passage")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("landscape-side-passage"));
    if(subset==="corridor-floor1")this.scenarios=this.scenarios.filter(s=>s.name==="corridor-1-circuit");
    if(subset==="site")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("site-")||s.name.startsWith("entry-"));
    if(subset==="entrance")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("site-front-")||s.name.startsWith("entry-MainEntrance-")||s.name.startsWith("MainEntrance-"));
    if(subset==="stairs")this.scenarios=this.scenarios.filter(s=>/^central-|^rear-/.test(s.name));
    if(subset==="oblique-doors")this.scenarios=this.scenarios.filter(s=>/^Classroom_4_R03_/.test(s.name));
    if(subset==="access")this.scenarios=this.scenarios.filter(s=>!/^central-|^rear-/.test(s.name));
    this.publish();
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      if(subset?.startsWith("landscape")){
        const samples=[...nw,...se,...circuit,...TEACHING_C_LANDSCAPE_DESTINATIONS.map(p=>[p.x,0,p.z] as TeachingVec),
          [plaza.west+.8,0,plaza.north+6] as TeachingVec,[plaza.east-.8,0,plaza.south-6] as TeachingVec];
        for(const [i,p]of samples.entries()){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(p[0],2,p[2],0,-1,0),1,3,false);
          this.results.push({name:`landscape-level-ground-${i}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.005});
        }
      }
      for(const p of TEACHING_C_DESTINATIONS){const w=teachingCWorld(p),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,w.y+.2,w.z,0,-1,0),1,.4,false);
        this.results.push({name:`ground-${p.id}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-w.y)<.025});
        this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({x:w.x,y:w.y+.98,z:w.z,yawDeg:p.yaw})});}
      for(const [label,leaves]of groups){
        if(!this.builder.getDoorState(label))continue;
        const leaf=leaves[0],len=Math.hypot(leaf.center[0],leaf.center[2]),nx=-leaf.center[2]/len,nz=leaf.center[0]/len;
        const p=teachingCWorld({x:leaves.reduce((n,l)=>n+(l.position[0]+l.center[0])/leaves.length,0),y:0,z:leaves.reduce((n,l)=>n+(l.position[2]+l.center[2])/leaves.length,0)});
        const x=p.x,z=p.z,worldNx=-nz,worldNz=nx;
        for(const open of [false,true]){this.builder.setDoorOpen(label,open);PhysicsSystem.instance.syncSceneToPhysics();
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x+worldNx*.3,leaf.position[1]+1.2,z+worldNz*.3,-worldNx,0,-worldNz),1,.6,false);
          this.results.push({name:`probe-${label}-${open?'open':'closed'}`,passed:hit===!open});}
        this.builder.setDoorOpen(label,true);
      }
      this.next();
    },1.2);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-teaching-c-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-teaching-c-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.scenarios.length,current:this.scenarios[this.index]?.name,index:this.index,total:this.scenarios.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.arrival=0;this.settle=.6;this.publish();if(this.index>=this.scenarios.length){
      if(new URLSearchParams(window.location.search).get("subset")==="landscape-wrap"){
        const o=TEACHING_C_ORIGIN,cam=find("Main Camera",this.node.scene)!;
        cam.setWorldPosition(o.x+75,105,o.z+80);cam.lookAt(new Vec3(o.x,0,o.z));
      }
      if(new URLSearchParams(window.location.search).get("subset")==="landscape-planters"){
        const x=TEACHING_C_PLANTERS[0].east,z=TEACHING_C_ORIGIN.z,cam=find("Main Camera",this.node.scene)!;
        cam.setWorldPosition(x-48,50,z+20);cam.lookAt(new Vec3(x,1,z));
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
