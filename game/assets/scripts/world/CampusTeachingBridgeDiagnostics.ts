import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {TEACHING_BRIDGES,teachingBridgeHeight,teachingBridgeApproachEnd} from "./CampusTeachingBridgeLayout";
const {ccclass}=_decorator;
type Point=[number,number,number];
interface Route {name:string;points:Point[];}
@ccclass("CampusTeachingBridgeDiagnostics")
export class CampusTeachingBridgeDiagnostics extends Component {
  private motor!:PlayerController;private actor!:CapsuleCharacterController;
  private routes:Route[]=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;this.motor=player.getComponent(PlayerController)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor.setPaused(false);this.motor.enabled=false;find("Main Camera",this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    for(const b of TEACHING_BRIDGES)for(const offset of [-.9,0,.9]){
      const points=[b.insideWest-.4,b.west-.6,b.east+.6,b.insideEast+.4].map(x=>[x,teachingBridgeHeight(b,x),b.z+offset] as Point);
      this.routes.push({name:`${b.id}-${offset}-east`,points},{name:`${b.id}-${offset}-west`,points:[...points].reverse()});
    }
    for(const b of TEACHING_BRIDGES)for(const end of ["west","east"] as const){
      const y=end==="west"?b.westY:b.eastY;
      // Walk across the junction along the original ring corridor, close to the room wall.
      const points:Point[]=Array.from({length:17},(_,i)=>{
        const z=b.z-4+i*.5;
        // Follow curved corridors rather than crossing their classroom-side arc on a chord.
        const x=teachingBridgeApproachEnd(b,end,z)+(end==="west"?-.62:.62);
        return [x,y,z];
      });
      this.routes.push({name:`${b.id}-${end}-ring-north-south`,points},{name:`${b.id}-${end}-ring-south-north`,points:[...points].reverse()});
    }
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const b of TEACHING_BRIDGES){
        for(let x=b.insideWest;x<=b.insideEast;x+=.7)for(const dz of [-1,0,1]){
          const y=teachingBridgeHeight(b,x),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,y+.12,b.z+dz,0,-1,0),1,.4,false);
          this.results.push({name:`${b.id}-deck-${x.toFixed(1)}-${dz}`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-y)<.025});
        }
        for(const x of [b.west+2,(b.west+b.east)/2,b.east-2]){
          const y=teachingBridgeHeight(b,x);
          for(const height of [.8,1.7,2.65])for(const side of [-1,1]){
            const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,y+height,b.z,0,0,side),1,2.2,false);
            this.results.push({name:`${b.id}-side-${x}-${height}-${side}`,passed:hit});
          }
        }
        // A vehicle-sized envelope remains open on the road underneath each bridge.
        const mid=(b.west+b.east)/2;
        for(const dx of [-1.25,0,1.25])for(const y of [.2,1,2.4]){
          const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(mid+dx,y,b.z-8,0,0,1),1,16,false);
          this.results.push({name:`${b.id}-road-${dx}-${y}`,passed:!hit,detail:hit?PhysicsSystem.instance.raycastClosestResult.collider.node.name:undefined});
        }
      }
      this.next();
    },1.5);
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.5;
    if(this.index<this.routes.length){
      const p=this.routes[this.index].points[0];
      if(!this.motor.teleportTo({x:p[0],y:p[1]+.98,z:p[2],yawDeg:90})){
        this.results.push({name:this.routes[this.index].name,passed:false,detail:'teleport rejected'});this.next();return;
      }
    }else{
      const camera=find("Main Camera",this.node.scene)!,b=TEACHING_BRIDGES[0],x=(b.west+b.east)/2;
      if(new URLSearchParams(window.location.search).get("view")==="corridor"){
        const c=TEACHING_BRIDGES[1];camera.setWorldPosition(c.insideEast+1,5.7,c.z+5);camera.lookAt(new Vec3(c.insideEast-.3,5.0,c.z-2));
      }else{camera.setWorldPosition(x,9,b.z+24);camera.lookAt(new Vec3(x,5.2,b.z));}
    }
    this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.routes.length)return;
    const step=Math.min(dt,.05),route=this.routes[this.index];
    if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.025,0));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);return;}
    const p=this.actor.centerWorldPosition,target=route.points[this.leg],dx=target[0]-p.x,dz=target[2]-p.z,d=Math.hypot(dx,dz);
    if(d<.15){
      if(Math.abs(p.y-(target[1]+.93))>.19){this.results.push({name:route.name,passed:false,detail:{height:p.y,target}});this.next();return;}
      if(++this.leg>=route.points.length){this.results.push({name:route.name,passed:true});this.next();}else this.elapsed=0;
      return;
    }
    this.elapsed+=step;
    if(this.elapsed>10||p.y<2.8){this.results.push({name:route.name,passed:false,detail:{position:[p.x,p.y,p.z],target}});this.next();return;}
    const amount=Math.min(d,step*4);this.actor.move(new Vec3(dx/d*amount,-.025,dz/d*amount));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-teaching-bridges-diagnostics"]');
    if(!meta){meta=document.createElement('meta');meta.name='campus-teaching-bridges-diagnostics';document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.routes.length,current:this.routes[this.index]?.name,total:this.routes.length,results:this.results});
  }
}
