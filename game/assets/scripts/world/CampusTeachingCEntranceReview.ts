import {_decorator,Camera,Component,find,game,MeshRenderer,PhysicsSystem,Vec3} from "cc";
import {CampusTeachingCBuilder} from "./CampusTeachingCBuilder";
import {CampusTeachingCEntranceAppearance} from "./CampusTeachingCEntranceAppearance";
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
    };
    const [eye,target]=views[view??"main"]??views.main;
    const world=(p:number[])=>{const v=teachingCWorld({x:p[0],y:p[1],z:p[2]});return new Vec3(v.x,v.y,v.z);};
    camera.setWorldPosition(world(eye));camera.lookAt(world(target));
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
    const position=teachingCWorld({x:0,y:.98,z:29});
    PhysicsSystem.instance.syncSceneToPhysics();
    motor.teleportTo({...position,yawDeg:90});follow.resetView(90);
    this.notice?.remove();this.notice=null;
    game.canvas?.focus({preventScroll:true});
  }
  protected onDestroy():void {this.notice?.remove();}
}
