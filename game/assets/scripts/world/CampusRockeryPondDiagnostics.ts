import {TEACHING_C_PLAZA} from "./CampusTeachingCLandscapeLayout";
import {NORTH_EAST_PLANTING_BOUNDS as planting,NORTH_EAST_PLANTING_EAST_RETURN as eastReturn,NORTH_EAST_PINES} from "./CampusNorthEastPlantingLayout";
import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {ROCKERY_POND_ORIGIN as o,ROCKERY_POND_DESTINATIONS,ROCKERY_POND_ENTRANCES,pondWalkPoint,rockeryPondWorld} from "./CampusRockeryPondLayout";
const {ccclass}=_decorator;
type Point=[number,number];
interface Route {name:string;points:Point[];blocked?:boolean;}
@ccclass("CampusRockeryPondDiagnostics")
export class CampusRockeryPondDiagnostics extends Component {
  private motor!:PlayerController;private actor!:CapsuleCharacterController;
  private routes:Route[]=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;this.motor=player.getComponent(PlayerController)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor.setPaused(false);this.motor.enabled=false;find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const add=(name:string,points:Point[])=>this.routes.push({name,points},{name:name+'-return',points:[...points].reverse()});
    for(const {x}of ROCKERY_POND_ENTRANCES)add(`south-entrance-${x}`,[[x,4.5],[x,1.95]]);
    const ring:Point[]=Array.from({length:49},(_,i)=>{const t=Math.PI/2+i*Math.PI/24;return pondWalkPoint(t);});
    add('inner-walkway-full-loop',ring);
    add('entrance-to-entrance',[[-2.8,4.5],[-2.8,1.95],[-1.7,2.35],[0,2.35],[1.7,2.35],[2.8,1.95],[2.8,4.5]]);
    add('south-through-road',[[-6.5,4.5],[6.5,4.5]]);
    if(new URLSearchParams(window.location.search).get("qa")==="north-east-planting"){
      const laneZ=planting.south+.8;
      add('planting-south-road',Array.from({length:10},(_,i)=>[planting.west-1+(eastReturn.west-planting.west)*i/9-.6*i/9-o.x,laneZ-o.z] as Point));
      add('plaza-east-edge',[[eastReturn.west-.8-o.x,planting.south+1-o.z],[eastReturn.west-.8-o.x,eastReturn.south+.8-o.z]]);
      add('return-south-edge',[[eastReturn.west-1-o.x,eastReturn.south+.8-o.z],[eastReturn.east-.8-o.x,eastReturn.south+.8-o.z]]);
      this.routes.push({name:'east-return-plants-solid',points:[[eastReturn.west-1-o.x,(eastReturn.north+eastReturn.south)/2-o.z],[eastReturn.west+1-o.x,(eastReturn.north+eastReturn.south)/2-o.z]],blocked:true});
      add('plaza-west-approach' ,[[TEACHING_C_PLAZA.west-2-o.x,laneZ-o.z],[TEACHING_C_PLAZA.west+3-o.x,laneZ+3-o.z]]);
    }
    this.routes.push({name:'north-boundary-solid' ,points:[[-6.5,-2],[-6.5,-6]],blocked:true});
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const [i,p]of [...ring.slice(0,-1),[-2.8,3.05],[2.8,3.05],[-2.8,3.7],[2.8,3.7]].entries()){
        const w=rockeryPondWorld(p as Point);
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,.4,w.z,0,-1,0),1,.8,false);
        this.results.push({name:`level-floor-${i}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.02});
      }
      if(new URLSearchParams(window.location.search).get("qa")==="north-east-planting"){
        for(let x=planting.west;x<eastReturn.west-.6;x+=2){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,.4,planting.south+.8,0,-1,0),1,1,false);
          this.results.push({name:`planting-lane-floor-${x.toFixed(1)}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.02});
        }
        for(const p of NORTH_EAST_PINES){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(p.x,18,p.z,0,-1,0),1,20,false);
          this.results.push({name:`planting-${p.id}-trunk-solid`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-p.heightM)<.02});
        }
      }
      const w=rockeryPondWorld([-2.3,0]);
      const waterHit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,.1,w.z,0,-1,0),1,1,false);
      this.results.push({name:'basin-recessed-no-solid-water',passed:waterHit&&PhysicsSystem.instance.raycastClosestResult.hitPoint.y<-.2});
      for(const p of ROCKERY_POND_DESTINATIONS){const w=rockeryPondWorld([p.x,p.z]);this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({...w,y:.98,yawDeg:0})});}
      this.next();
    },1.5);
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.5;
    if(this.index<this.routes.length){
      const p=this.routes[this.index].points[0];
      if(!this.motor.teleportTo({x:o.x+p[0],y:.98,z:o.z+p[1],yawDeg:270})){
        this.results.push({name:this.routes[this.index].name,passed:false,detail:'teleport rejected'});this.next();return;
      }
    }else{
      const camera=find("Main Camera",this.node.scene)!;
      if(new URLSearchParams(window.location.search).get("qa")==="north-east-planting"){
        if(new URLSearchParams(window.location.search).get("view")==="east-return"){
          camera.setWorldPosition(eastReturn.east-3,20,eastReturn.south+13);camera.lookAt(new Vec3(eastReturn.west+3,.5,(eastReturn.north+eastReturn.south)/2));
        }else{const x=(planting.west+planting.east)/2;camera.setWorldPosition(x,47,planting.south+87);camera.lookAt(new Vec3(x,6,(planting.north+planting.south)/2));}
      }else{camera.setWorldPosition(o.x+7,8,o.z+7);camera.lookAt(new Vec3(o.x,.55,o.z));}
    }
    this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.routes.length)return;
    const step=Math.min(dt,.05),route=this.routes[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.025,0));return;}
    const p=this.actor.centerWorldPosition,target=route.points[this.leg],dx=o.x+target[0]-p.x,dz=o.z+target[1]-p.z,d=Math.hypot(dx,dz);
    if(d<.15){
      if(route.blocked){this.results.push({name:route.name,passed:false,detail:'walked through barrier'});this.next();return;}
      if(++this.leg>=route.points.length){this.results.push({name:route.name,passed:Math.abs(p.y-.93)<.15});this.next();}else this.elapsed=0;
      return;
    }
    this.elapsed+=step;
    if(this.elapsed>(route.blocked?2:12)||p.y<-.5){this.results.push({name:route.name,passed:!!route.blocked&&d>.6&&p.y>0,detail:{position:[p.x,p.y,p.z],distance:d}});this.next();return;}
    const amount=Math.min(d,step*4);this.actor.move(new Vec3(dx/d*amount,-.025,dz/d*amount));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-rockery-pond-diagnostics"]');
    if(!meta){meta=document.createElement('meta');meta.name='campus-rockery-pond-diagnostics';document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.routes.length,current:this.routes[this.index]?.name,results:this.results});
  }
}
