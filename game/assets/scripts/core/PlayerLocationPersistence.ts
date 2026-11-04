import {_decorator,CapsuleCharacterController,Component,geometry,PhysicsSystem,sys} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {type Bounds2D,type SpawnPlacement} from "../world/CourtLayout";
import {MAP_BODY_OFFSET_M} from "../world/CampusMapModel";
import {PHYSICAL_DIMENSIONS} from "../world/PhysicalDimensions";
import {createSavedPlayerLocation,isPlayerLocationPersistenceEnabled,PlayerLocationStore,playerLocationCandidates,
  savedPlayerLocationFromFragment,type LocationStorage,type SavedPlayerLocation} from "../world/SavedPlayerLocation";
const {ccclass}=_decorator;

@ccclass("PlayerLocationPersistence")
export class PlayerLocationPersistence extends Component {
  private motor:PlayerController|null=null;
  private camera:ThirdPersonCamera|null=null;
  private bounds:Bounds2D|null=null;
  private store:PlayerLocationStore|null=null;
  private pending:SavedPlayerLocation|null=null;
  private ready=false;
  private restored=false;
  private savedAt=0;
  private elapsed=0;
  private lastSignature="";
  private readonly hide=():void=>this.save(true);
  private readonly visibility=():void=>{if(document.visibilityState==="hidden")this.save(true);};
  public initialize(motor:PlayerController,camera:ThirdPersonCamera,bounds:Bounds2D):void {
    if(!sys.isBrowser||!isPlayerLocationPersistenceEnabled(window.location.search)){this.enabled=false;return;}
    this.motor=motor;this.camera=camera;this.bounds=bounds;
    let local:LocationStorage|null=null,session:LocationStorage|null=null;
    try{local=window.localStorage;}catch{/* The game also works without browser storage. */}
    try{session=window.sessionStorage;}catch{/* Local storage remains a fallback. */}
    this.store=new PlayerLocationStore(local,session);
    this.pending=savedPlayerLocationFromFragment(window.location.hash,bounds)??this.store.load(bounds);
    if(window.location.hash.startsWith("#resume="))window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
    // Let newly-created collider transforms enter the physics world before restoring.
    // Saving stays disabled during this wait so the initial court spawn cannot replace the checkpoint.
    this.scheduleOnce(()=>this.restore(),.2);
  }
  public getStatus():{ready:boolean;restored:boolean;savedAt:number}{return {ready:this.ready,restored:this.restored,savedAt:this.savedAt};}
  private restore():void {
    if(!this.motor||!this.camera||!this.bounds)return;
    PhysicsSystem.instance.syncSceneToPhysics();
    if(this.pending)for(const p of playerLocationCandidates(this.pending.position,this.bounds)){
      if(this.bodySpaceClear(p)&&this.motor.teleportTo(p)){
        this.camera.restoreViewPose(this.pending.view.yawDeg,this.pending.view.pitchDeg);this.restored=true;break;
      }
    }
    this.ready=true;
    // The camera exposes its rendered pose on the following lateUpdate. Use the
    // restored pose for this first save so a quick second refresh cannot lose it.
    this.save(true,this.restored?this.pending?.view:undefined);
    this.pending=null;
  }
  private bodySpaceClear(p:SpawnPlacement):boolean {
    // A closed door can now occupy a checkpoint that was clear when it was saved.
    // Horizontal probes catch thin walls/doors even when the point lies inside a tall mesh.
    const actor=this.motor!.node.getComponent(CapsuleCharacterController)!,radius=actor.radius-.02;
    const d=Math.SQRT1_2,floor=p.y-MAP_BODY_OFFSET_M,physics=PhysicsSystem.instance;
    for(const h of [.45,.9,1.35])for(const [x,z]of [[1,0],[-1,0],[0,1],[0,-1],[d,d],[-d,d],[d,-d],[-d,-d]])
      if(physics.raycastClosest(new geometry.Ray(p.x,floor+h,p.z,x,0,z),1,radius,false))return false;
    return true;
  }
  private save(force=false,view?:SavedPlayerLocation["view"]):void {
    if(!this.ready||!this.motor?.node.isValid||!this.camera?.node.isValid||!this.bounds||!this.store)return;
    const p=this.motor.node.worldPosition,physics=PhysicsSystem.instance,feet=p.y-PHYSICAL_DIMENSIONS.playerHeightM/2;
    if(!physics.raycastClosest(new geometry.Ray(p.x,feet+.25,p.z,0,-1,0),1,.65,false))return;
    const hit=physics.raycastClosestResult;
    if(hit.hitNormal.y<.65||Math.abs(hit.hitPoint.y-feet)>.4)return;
    const saved=createSavedPlayerLocation({x:p.x,y:hit.hitPoint.y+MAP_BODY_OFFSET_M,z:p.z,yawDeg:-this.motor.node.eulerAngles.y},
      view??this.camera.getViewPose(),Date.now(),this.bounds);
    if(!saved)return;
    const signature=[saved.position.x,saved.position.y,saved.position.z,saved.position.yawDeg,saved.view.yawDeg,saved.view.pitchDeg]
      .map(n=>n.toFixed(3)).join(",");
    if(!force&&signature===this.lastSignature)return;
    if(this.store.save(saved,this.bounds)){this.lastSignature=signature;this.savedAt=saved.savedAt;}
  }
  protected lateUpdate(dt:number):void {this.elapsed+=dt;if(this.elapsed>=.75){this.elapsed=0;this.save();}}
  protected onEnable():void {if(sys.isBrowser){window.addEventListener("pagehide",this.hide);window.addEventListener("blur",this.hide);document.addEventListener("visibilitychange",this.visibility);}}
  protected onDisable():void {if(sys.isBrowser){this.save(true);window.removeEventListener("pagehide",this.hide);window.removeEventListener("blur",this.hide);document.removeEventListener("visibilitychange",this.visibility);}}
}
