import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {OFFICE_D_GARDEN_BOUNDS as b,OFFICE_D_GARDEN_SPEC as s,OFFICE_D_GARDEN_PATHS,officeDGardenWorld} from "./CampusOfficeDGardenLayout";
const {ccclass}=_decorator;
type Result={name:string;passed:boolean;detail?:unknown};
@ccclass("CampusOfficeDGardenDiagnostics")
export class CampusOfficeDGardenDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;
  private paths:number[][][]=[];private index=-1;private leg=1;private elapsed=0;private results:Result[]=[];
  public begin():void {
    const player=find("PlayerRoot",this.node.scene)!;this.actor=player.getComponent(CapsuleCharacterController)!;
    this.motor=player.getComponent(PlayerController)!;this.motor.setPaused(false);this.motor.enabled=false;
    const camera=find("Main Camera",this.node.scene)!;camera.getComponent(ThirdPersonCamera)!.enabled=false;
    const target=officeDGardenWorld([3.6,8]);camera.setWorldPosition(b.west-9,12,b.south+7);camera.lookAt(new Vec3(target.x,.1,target.z));
    this.paths=[
      [[3.648,0],[3.648,1.15],[2.976,2.2],[1.584,3.7],[1.536,4.8],[2.3,5.9]],
      [[7.2,3.1],[5.616,3.1],[4.896,3.6],[3.6,5.5],[1.584,6.9],[0,6.9]],
      [[7.2,11.8],[5.376,11.8],[4.464,12.3],[2.544,13.1],[0,14.5]],
      [[4.704,16],[4.704,14.7],[2.544,13.1],[2.352,12.1],[3.6,10.5],[5.52,9.15],[5.856,7.8],[5.664,6.75],[3.6,5.5]],
      // The user marked the western side as the through road. Walk its garden
      // edge, centre and circle edge, in both directions, including the north turn.
      ...[-.65,-3,-5.5].map(x=>[[x,-1],[x,17],[x,-1]]),
      // South of the planting, the existing west entrance approach stays clear.
      [[3.6,17],[3.6,19],[s.widthM-1,19]],
    ];
    this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const [i,route]of OFFICE_D_GARDEN_PATHS.entries())for(const [j,p]of route.entries()){
        const w=officeDGardenWorld(p),hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(w.x,1,w.z,0,-1,0),1,2,false);
        const y=hit?PhysicsSystem.instance.raycastClosestResult.hitPoint.y:null;
        // Central furniture legitimately covers some points on the original centerline.
        if(Math.hypot(p[0]-3.6,p[1]-8)<1.45)continue;
        this.results.push({name:`level-path-${i}-${j}`,passed:hit&&Math.abs(y!)<.01,detail:y});
      }
      this.next();
    },1.5);
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;
    if(this.index<this.paths.length){const p=officeDGardenWorld(this.paths[this.index][0] as [number,number]);
      this.motor.teleportTo({x:p.x,y:.98,z:p.z,yawDeg:0});}
    this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.paths.length)return;
    this.elapsed+=dt;const path=this.paths[this.index],p=officeDGardenWorld(path[this.leg] as [number,number]);
    const pos=this.actor.node.worldPosition,dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
    if(d<.22){this.leg++;if(this.leg>=path.length){this.results.push({name:`walk-${this.index+1}`,passed:Math.abs(pos.y-.9)<.25,detail:pos.y});this.next();}return;}
    if(this.elapsed>25||pos.y<-.5){this.results.push({name:`walk-${this.index+1}`,passed:false,detail:{position:[pos.x,pos.y,pos.z],target:p}});this.next();return;}
    const move=Math.min(3.4*dt,d);this.actor.move(new Vec3(dx/d*move,-9.8*dt,dz/d*move));
  }
  private publish():void {
    let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-office-d-garden-diagnostics"]');
    if(!meta){meta=document.createElement("meta");meta.name="campus-office-d-garden-diagnostics";document.head.appendChild(meta);}
    meta.content=JSON.stringify({complete:this.index>=this.paths.length,current:this.index,results:this.results});
  }
}
