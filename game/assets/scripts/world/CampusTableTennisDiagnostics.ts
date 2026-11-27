import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {TABLE_TENNIS_TABLES as tables,TABLE_TENNIS_SPEC as s,TABLE_TENNIS_DESTINATION as destination} from "./CampusTableTennisLayout";
const {ccclass}=_decorator;
type Point=[number,number];
interface Route {name:string;points:Point[];blocked?:boolean;}
@ccclass("CampusTableTennisDiagnostics")
export class CampusTableTennisDiagnostics extends Component {
  private motor!:PlayerController;private actor!:CapsuleCharacterController;
  private routes:Route[]=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;this.motor=player.getComponent(PlayerController)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor.setPaused(false);this.motor.enabled=false;find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const add=(name:string,points:Point[])=>this.routes.push({name,points},{name:name+'-return',points:[...points].reverse()});
    const north=tables[0].z-4,south=tables[tables.length-1].z+8;
    for(const [name,x]of [['building-side',destination.x],['wall-side',tables[0].x+1.85]] as const)
      add(name,Array.from({length:9},(_,i)=>[x,north+(south-north)*i/8] as Point));
    for(const t of tables){
      add(`table-${t.id}-north-end`,[[t.x-2,t.z-2.3],[t.x+1.85,t.z-2.3]]);
      add(`table-${t.id}-south-end`,[[t.x-2,t.z+2.3],[t.x+1.85,t.z+2.3]]);
      this.routes.push({name:`table-${t.id}-solid`,points:[[t.x-2,t.z],[t.x,t.z]],blocked:true});
    }
    add('southern-empty-ground',[[destination.x,south],[tables[0].x+1.85,south]]);
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      const ray=(name:string,x:number,y:number,z:number,targetY:number)=>{
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,y,z,0,-1,0),1,3,false);
        this.results.push({name,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-targetY)<.02});
      };
      for(const t of tables){
        ray(`table-${t.id}-top`,t.x,1.5,t.z+.4,s.heightM);
        for(const z of [t.z-2.3,t.z+2.3])ray(`table-${t.id}-level-play-end-${z}`,t.x,.4,z,0);
      }
      for(let z=north;z<=south;z+=2)ray(`lane-level-${z}`,destination.x,.4,z,0);
      ray('south-empty-level',tables[0].x,.4,south,0);
      this.results.push({name:'map-teleport',passed:this.motor.teleportTo({x:destination.x,y:.98,z:destination.z,yawDeg:destination.yaw})});
      this.next();
    },1.5);
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.35;
    if(this.index<this.routes.length){
      const [x,z]=this.routes[this.index].points[0];
      if(!this.motor.teleportTo({x,y:.98,z,yawDeg:0})){
        this.results.push({name:this.routes[this.index].name,passed:false,detail:'teleport rejected'});this.next();return;
      }
    }else{
      this.motor.teleportTo({x:destination.x,y:.98,z:destination.z,yawDeg:90});
      const camera=find("Main Camera",this.node.scene)!,middle=tables[Math.floor(tables.length/2)];
      if(new URLSearchParams(window.location.search).get('view')==='detail'){
        camera.setWorldPosition(middle.x-4,3.1,middle.z+5);camera.lookAt(new Vec3(middle.x,.65,middle.z));
      }else{camera.setWorldPosition(tables[0].x+14,35,tables[tables.length-1].z+25);camera.lookAt(new Vec3(tables[0].x-6,.7,middle.z));}
    }
    this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.routes.length)return;
    const step=Math.min(dt,.05),route=this.routes[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.025,0));return;}
    const p=this.actor.centerWorldPosition,[x,z]=route.points[this.leg],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(d<.15){
      if(route.blocked){this.results.push({name:route.name,passed:false,detail:'walked through table'});this.next();return;}
      if(++this.leg>=route.points.length){this.results.push({name:route.name,passed:Math.abs(p.y-.93)<.15});this.next();}else this.elapsed=0;
      return;
    }
    this.elapsed+=step;
    if(this.elapsed>(route.blocked?1.8:12)||p.y<-.5){this.results.push({name:route.name,passed:!!route.blocked&&d>.6&&p.y>0,detail:{position:[p.x,p.y,p.z],distance:d}});this.next();return;}
    const amount=Math.min(d,step*5);this.actor.move(new Vec3(dx/d*amount,-.025,dz/d*amount));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-table-tennis-diagnostics"]');
    if(!meta){meta=document.createElement('meta');meta.name='campus-table-tennis-diagnostics';document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.routes.length,current:this.routes[this.index]?.name,results:this.results});
  }
}
