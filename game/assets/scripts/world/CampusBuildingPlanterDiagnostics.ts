import {_decorator,CapsuleCharacterController,Component,find,geometry,PhysicsSystem,Vec3} from 'cc';
import {PlayerController} from '../player/PlayerController';
import {ThirdPersonCamera} from '../player/ThirdPersonCamera';
import {CampusTeachingABuilder} from './CampusTeachingABuilder';
import {CampusTeachingBBuilder} from './CampusTeachingBBuilder';
import {CampusOfficeDBuilder} from './CampusOfficeDBuilder';
import {BUILDING_PLANTER_ENTRANCES,BUILDING_PLANTER_SEGMENTS} from './CampusBuildingPlanterLayout';
import {TEACHING_A_ORIGIN as a} from './CampusTeachingALayout';
import {TEACHING_B_ORIGIN as b} from './CampusTeachingBLayout';
import {OFFICE_D_ORIGIN as d} from './CampusOfficeDLayout';
import {CANTEEN_EAST_GARDEN} from './CampusCanteenEastLayout';
const {ccclass}=_decorator;
type Point=[number,number,number];
@ccclass('CampusBuildingPlanterDiagnostics')
export class CampusBuildingPlanterDiagnostics extends Component {
  private actor!:CapsuleCharacterController;private motor!:PlayerController;
  private routes:Array<{name:string;points:Point[]}>=[];private results:Array<{name:string;passed:boolean;detail?:unknown}>=[];
  private index=-1;private leg=1;private elapsed=0;private settle=0;private arrived=0;
  public begin():void {
    const p=find('PlayerRoot',this.node.scene)!;this.actor=p.getComponent(CapsuleCharacterController)!;this.motor=p.getComponent(PlayerController)!;
    this.motor.setPaused(false);this.motor.enabled=false;find('Main Camera',this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled=false;
    const aa=find('CampusTeachingARoot',this.node.scene)!.getComponent(CampusTeachingABuilder)!;
    aa.setDoorOpen('front',true);aa.setDoorOpen('rear',true);
    find('CampusTeachingBRoot',this.node.scene)!.getComponent(CampusTeachingBBuilder)!.setDoorOpen('SouthUpperGlass_2',true);
    find('CampusOfficeDRoot',this.node.scene)!.getComponent(CampusOfficeDBuilder)!.setDoorOpen('MainEntrance',true);
    const add=(name:string,points:Point[])=>{this.routes.push({name,points},{name:name+'-reverse',points:[...points].reverse()});};
    for(const e of BUILDING_PLANTER_ENTRANCES){
      if(e.id==='B-grand'){add(e.id,[[b.x,0,b.z+50],[b.x,1.875,b.z+41.3],[b.x,3.75,b.z+33]]);continue;}
      const point=(r:number,y:number):Point=>[e.center[0]+e.outward[0]*r,y,e.center[1]+e.outward[1]*r];
      add(e.id,[point(e.outside,0),point(-e.inside,e.insideY)]);
    }
    add('A-park-walk',[[CANTEEN_EAST_GARDEN.east+.55,0,a.z-8],[CANTEEN_EAST_GARDEN.east+.55,0,a.z+8]]);
    for(const [name,o,r]of [['A-east',a,31],['B-east',b,35]] as Array<[string,{x:number;z:number},number]>)add(name,[[o.x+r,0,o.z-6],[o.x+r,0,o.z+6]]);
    add('D-north-walk',[[d.x-10,0,d.z-24],[d.x+10,0,d.z-24]]);
    add('D-east-walk',[[d.x+25,0,d.z-8],[d.x+25,0,d.z+8]]);
    for(const sign of [-1,1])add(`B-stair-bed-${sign<0?'west':'east'}-gap`,[[b.x+sign*10.85,0,b.z+39.5],[b.x+sign*10.85,0,b.z+50.2]]);
    add('B-stair-beds-south',[[b.x-24,0,b.z+50.2],[b.x+24,0,b.z+50.2]]);
    const subset=new URLSearchParams(window.location.search).get('building');
    if(subset)this.routes=this.routes.filter(r=>r.name.startsWith(subset+'-'));
    this.publish();this.scheduleOnce(()=>{
      PhysicsSystem.instance.syncSceneToPhysics();
      for(const [i,s]of BUILDING_PLANTER_SEGMENTS.entries()){
        const x=(s.inner0[0]+s.inner1[0]+s.outer0[0]+s.outer1[0])/4,z=(s.inner0[1]+s.inner1[1]+s.outer0[1]+s.outer1[1])/4;
        const hit=PhysicsSystem.instance.raycastClosest(new geometry.Ray(x,1.6,z,0,-1,0),1,.5,false);
        this.results.push({name:`bed-${s.building}-${i}-collision`,passed:hit&&Math.abs(PhysicsSystem.instance.raycastClosestResult.hitPoint.y-1.35)<.02});
      }this.next();
    },1.5);
  }
  private publish():void {
    let m=document.querySelector<HTMLMetaElement>('meta[name="campus-building-planter-diagnostics"]');if(!m){m=document.createElement('meta');m.name='campus-building-planter-diagnostics';document.head.appendChild(m);}
    m.content=JSON.stringify({complete:this.index>=this.routes.length,current:this.routes[this.index]?.name,index:this.index,total:this.routes.length,results:this.results});
  }
  private next():void {
    this.index++;this.leg=1;this.elapsed=0;this.settle=.6;this.arrived=0;
    const cam=find('Main Camera',this.node.scene)!;
    if(this.index>=this.routes.length){
      const building=new URLSearchParams(window.location.search).get('building')||'A',o=building==='B'?b:building==='D'?d:a;
      if(building==='B'){cam.setWorldPosition(o.x+8,24,o.z+91);cam.lookAt(new Vec3(o.x,2,o.z+39));}
      else{cam.setWorldPosition(o.x-49,65,o.z+60);cam.lookAt(new Vec3(o.x,0,o.z));}this.publish();return;
    }
    const s=this.routes[this.index],p=s.points[0];
    if(!this.motor.teleportTo({x:p[0],y:p[1]+.98,z:p[2],yawDeg:0})){this.results.push({name:s.name,passed:false,detail:'teleport rejected'});this.next();return;}
    cam.setWorldPosition(p[0]+5,p[1]+5,p[2]+7);cam.lookAt(new Vec3(p[0],p[1]+1,p[2]));this.publish();
  }
  protected update(dt:number):void {
    if(this.index<0||this.index>=this.routes.length)return;
    const step=Math.min(dt,.05);if(this.settle>0){this.settle-=step;this.actor.move(new Vec3(0,-.03,0));return;}
    const s=this.routes[this.index],target=s.points[this.leg],p=this.actor.centerWorldPosition,dx=target[0]-p.x,dz=target[2]-p.z,d=Math.hypot(dx,dz);
    if(d<.14){
      this.arrived+=step;this.actor.move(new Vec3(0,-.03,0));if(this.arrived<.6)return;
      if(Math.abs(p.y-target[1]-.92)>.2){this.results.push({name:s.name,passed:false,detail:{height:p.y,target}});this.next();return;}
      this.leg++;this.arrived=0;this.elapsed=0;if(this.leg>=s.points.length){this.results.push({name:s.name,passed:true});this.next();}return;
    }
    this.elapsed+=step;this.actor.move(new Vec3(dx/d*Math.min(d,step*4),-.03,dz/d*Math.min(d,step*4)));this.actor.node.setWorldPosition(this.actor.centerWorldPosition);
    const prev=s.points[this.leg-1];if(this.elapsed>Math.hypot(target[0]-prev[0],target[2]-prev[2])/4+5){this.results.push({name:s.name,passed:false,detail:{position:[p.x,p.y,p.z],target}});this.next();}
  }
}
