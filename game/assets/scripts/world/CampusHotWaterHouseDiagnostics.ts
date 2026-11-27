import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {HOT_WATER_HOUSE_SPEC as s,HOT_WATER_HOUSE_ORIGIN as o,HOT_WATER_HOUSE_DESTINATIONS,hotWaterHouseWorld} from "./CampusHotWaterHouseLayout";
import {DORMITORY_NORTH_PATH} from "./CampusDormitoryLayout";
const {ccclass}=_decorator;
type Point=[number,number];
interface Route {name:string;points:Point[];blocked?:boolean;}
@ccclass("CampusHotWaterHouseDiagnostics")
export class CampusHotWaterHouseDiagnostics extends Component {
  private motor!:PlayerController;private actor!:CapsuleCharacterController;
  private routes:Route[]=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;this.motor=player.getComponent(PlayerController)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor.setPaused(false);this.motor.enabled=false;find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const add=(name:string,points:Point[])=>this.routes.push({name,points},{name:name+'-return',points:[...points].reverse()});
    add('south-door',[[3.25,13.2],[3.25,9.5]]);
    add('east-water-queue',[[8.3,1],[8.3,11.5]]);
    add('north-road-both-sides',[[ -2,DORMITORY_NORTH_PATH.z-o.z],[11,DORMITORY_NORTH_PATH.z-o.z]]);
    add('north-road-to-taps',[[10,DORMITORY_NORTH_PATH.z-o.z],[10,6],[8.3,6]]);
    add('south-passage',[[ -1,13.7],[10,13.7]]);
    this.routes.push({name:'east-wall-solid',points:[[7.9,1],[6,1]],blocked:true},
      {name:'trough-solid',points:[[8.3,6],[6.8,6]],blocked:true});
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const [i,p]of [[8.3,6],[3.25,13.2],[3.25,10],[-1,6],[3.25,DORMITORY_NORTH_PATH.z-o.z]].entries()){
        const w=hotWaterHouseWorld({x:p[0],y:0,z:p[1]});
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,.4,w.z,0,-1,0),1,.8,false);
        this.results.push({name:`level-floor-${i}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y)<.02});
      }
      for(const p of HOT_WATER_HOUSE_DESTINATIONS){const w=hotWaterHouseWorld(p);this.results.push({name:`jump-${p.id}`,passed:this.motor.teleportTo({...w,y:.98,yawDeg:p.yaw})});}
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
      const camera=find("Main Camera",this.node.scene)!;camera.setWorldPosition(o.x+20,11,o.z+21);camera.lookAt(new Vec3(o.x+4,1.4,o.z+6));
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
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-hot-water-house-diagnostics"]');
    if(!meta){meta=document.createElement('meta');meta.name='campus-hot-water-house-diagnostics';document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.routes.length,current:this.routes[this.index]?.name,results:this.results});
  }
}
