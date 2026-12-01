import {_decorator,Camera,Component,find,game,MeshRenderer,PhysicsSystem,Vec3} from "cc";
import {CampusTeachingCBuilder} from "./CampusTeachingCBuilder";
import {CampusTeachingCEntranceAppearance} from "./CampusTeachingCEntranceAppearance";
import {CampusTeachingCFurnitureStreaming} from "./CampusTeachingCFurnitureStreaming";
import {teachingCWorld} from "./CampusTeachingCLayout";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
const {ccclass}=_decorator;

/** Fixed reference cameras for DEBUG builds; normal play keeps its camera. */
@ccclass("CampusTeachingCEntranceReview")
export class CampusTeachingCEntranceReview extends Component {
  private notice:HTMLDivElement|null=null;
  public begin():void {
    const params=new URLSearchParams(window.location.search);
    // Shared preview links open playable. Screenshot-only behavior is explicit.
    if(params.get("mode")!=="still"){
      this.scheduleOnce(()=>this.enterPlay(),.2);
      return;
    }
    const scene=this.node.scene,player=find("PlayerRoot",scene)!,camera=find("Main Camera",scene)!;
    player.getComponent(PlayerController)!.setPaused(true);
    player.active=false;
    camera.getComponent(ThirdPersonCamera)!.enabled=false;
    camera.getComponent(Camera)!.fov=39.9;
    const root=find("CampusTeachingCRoot",scene)!;
    const view=new URLSearchParams(window.location.search).get("view");
    const views:Record<string,[number[],number[]]>={
      main:[[9,3.05,41],[.9,3.05,24]],detail:[[4.6,2,33],[1.2,1.85,24]],
      closed:[[4.6,2,33],[1.2,1.85,24]],interior:[[1.8,1.8,22.6],[0,1.7,13.5]],
      classroom:[[30.9,1.9,22.25],[24.5,1.6,18.9]],chair:[[26.98,1.18,23.75],[26.74,.89,22.5]],
      board:[[29.1,1.98,19.5],[24.37,1.8,19.5]],
      lobby:[[1.8,1.75,22.5],[0,1.7,14]],corridor:[[1.5,1.92,13.5],[28,1.8,13.6]],
      building:[[65,23,62],[0,6,0]],courtyard:[[22,8,-4],[0,8,13]],
      stairs:[[1.8,5.3,22.5],[0,5,11]],corridor4:[[2,12.7,13.5],[28,12.6,13.5]],
    };
    const [eye,target]=views[view??"main"]??views.main;
    if(view==="classroom")camera.getComponent(Camera)!.fov=53.13;
    else if(view==="chair")camera.getComponent(Camera)!.fov=29.25;
    else if(view==="board")camera.getComponent(Camera)!.fov=44.96;
    else if(view==="building"||view==="courtyard"||view==="corridor4")camera.getComponent(Camera)!.fov=55;
    const world=(p:number[])=>{const v=teachingCWorld({x:p[0],y:p[1],z:p[2]});return new Vec3(v.x,v.y,v.z);};
    camera.setWorldPosition(world(eye));camera.lookAt(world(target));
    const room=root.getComponent(CampusTeachingCFurnitureStreaming)?.getRoom(params.get("room")??"");
    if(room){
      const f=room.interior.boardFrame,pose=(u:number,y:number,v:number)=>world([f[0]+u*f[2]+v*f[4],room.centerM[1]+y,f[1]+u*f[3]+v*f[5]]);
      camera.setWorldPosition(pose(room.shape==="rectangle"?-2.7:-1.9,1.7,room.shape==="rectangle"?6.5:7.8));
      camera.lookAt(pose(0,1.45,room.shape==="rectangle"?1:2));camera.getComponent(Camera)!.fov=60;
    }
    root.getComponent(CampusTeachingCBuilder)!.setDoorOpen("MainEntrance",view!=="closed");
    this.notice=document.createElement("div");
    Object.assign(this.notice.style,{position:"absolute",bottom:"20px",left:"20px",padding:"12px",background:"#fffdf2",color:"#294f53",borderRadius:"8px",zIndex:"20",font:"14px system-ui"});
    this.notice.textContent="固定画面预览 · 人物和移动暂时关闭　";
    const play=document.createElement("button");play.textContent="进入校园漫游";
    play.onclick=()=>{this.enterPlay();const url=new URL(window.location.href);url.searchParams.delete("mode");window.history.replaceState(null,"",url);};
    this.notice.appendChild(play);game.canvas?.parentElement?.appendChild(this.notice);
    this.schedule(()=>{
      let meta=document.querySelector<HTMLMetaElement>('meta[name="campus-teaching-c-art"]');
      if(!meta){meta=document.createElement("meta");meta.name="campus-teaching-c-art";document.head.appendChild(meta);}
      meta.content=JSON.stringify({ready:root.getComponent(CampusTeachingCEntranceAppearance)?.ready,
        view:view??"main",materials:root.getComponentsInChildren(MeshRenderer).filter(r=>r.sharedMaterials.some(m=>m?.name.startsWith("TeachingCEntrance-"))).length});
    },.5);
  }
  private enterPlay():void {
    const scene=this.node.scene,player=find("PlayerRoot",scene)!,camera=find("Main Camera",scene)!;
    const motor=player.getComponent(PlayerController)!,follow=camera.getComponent(ThirdPersonCamera)!;
    player.active=true;motor.enabled=true;motor.setPaused(false);follow.enabled=true;follow.setPaused(false);
    camera.getComponent(Camera)!.fov=55;
    const classroom=["classroom","chair","board"].indexOf(new URLSearchParams(window.location.search).get("view")??"")>=0;
    const position=teachingCWorld(classroom?{x:29.3,y:1.28,z:19.5}:{x:0,y:.98,z:29});
    const view=new URLSearchParams(window.location.search).get("view");
    if(view==="lobby")Object.assign(position,teachingCWorld({x:0,y:1.28,z:22}));
    if(view==="corridor")Object.assign(position,teachingCWorld({x:3,y:1.28,z:13.5}));
    let yaw=classroom?0:view==="corridor"?180:90;
    if(view==="corridor4")Object.assign(position,teachingCWorld({x:3,y:12.08,z:13.5}));
    const room=find("CampusTeachingCRoot",scene)?.getComponent(CampusTeachingCFurnitureStreaming)?.getRoom(new URLSearchParams(window.location.search).get("room")??"");
    if(room){const f=room.interior.boardFrame;Object.assign(position,teachingCWorld({x:f[0]+4*f[4],y:room.centerM[1]+.98,z:f[1]+4*f[5]}));yaw=Math.atan2(f[5],f[4])*180/Math.PI;}
    PhysicsSystem.instance.syncSceneToPhysics();
    motor.teleportTo({...position,yawDeg:yaw});follow.resetView(yaw);
    this.notice?.remove();this.notice=null;
    game.canvas?.focus({preventScroll:true});
  }
  protected onDestroy():void {this.notice?.remove();}
}
