import {_decorator,Color,Component,EventKeyboard,game,gfx,input,Input,KeyCode,Material,MeshRenderer,Node,PointLight,Prefab,resources,instantiate,sys,Vec3,warn} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {INDOOR_GYM_SPEC as s,INDOOR_GYM_ORIGIN,createIndoorGymCollisions} from "./CampusIndoorGymLayout";
import {createRuntimeBox,createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;

@ccclass("CampusIndoorGymBuilder")
export class CampusIndoorGymBuilder extends Component {
  public ready=false;
  public visualLoaded=false;
  private palette=new Map<string,Material>();
  private shutter!:Node;
  private shutterOpen=true;
  private progress=1;
  private actor:Node|null=null;
  private motor:PlayerController|null=null;
  private hint:HTMLDivElement|null=null;
  private held=false;
  private lights:PointLight[]=[];
  private readonly blur=():void=>{this.held=false;};
  private readonly down=(event:EventKeyboard):void=>{
    if(event.keyCode!==KeyCode.KEY_E||this.held)return;
    this.held=true;
    if(!this.nearShutter()||this.motor?.isMovementPaused)return;
    if(this.shutterOpen&&this.inDoorway())return;
    this.shutterOpen=!this.shutterOpen;
  };
  private readonly up=(event:EventKeyboard):void=>{if(event.keyCode===KeyCode.KEY_E)this.held=false;};

  public build():void {
    this.node.setPosition(INDOOR_GYM_ORIGIN.x,0,INDOOR_GYM_ORIGIN.z);
    for(const c of createIndoorGymCollisions())createRuntimeBoxCollider(c.name,this.node,new Vec3(...c.position),new Vec3(...c.size));
    this.shutter=new Node("GymNorthRollerDoor");this.node.addChild(this.shutter);
    // Closed panel bottom sits on the platform; raising moves the same collider and slats together.
    createRuntimeBoxCollider("Gym-NorthShutterCollision",this.shutter,new Vec3(0,0,0),new Vec3(s.northDoor.widthM,s.northDoor.heightM,.13));
    const rows=34,h=s.northDoor.heightM/rows;
    for(let i=0;i<rows;i++)createRuntimeBox({name:`GymShutterSlat-${i}`,parent:this.shutter,position:new Vec3(0,-s.northDoor.heightM/2+(i+.5)*h,0),size:new Vec3(s.northDoor.widthM,h-.008,.10),material:this.material("frame"),castShadow:false});
    this.poseShutter();
    for(const z of [16,34,52,64]){
      const n=new Node(`GymInteriorLight-${z}`);this.node.addChild(n);n.setPosition(10.5,s.floorY+6.8,z);
      const light=n.addComponent(PointLight);light.range=22;light.luminousFlux=3500;light.color=new Color(255,244,222);n.active=false;this.lights.push(light);
    }
    resources.load("models/CampusIndoorGymVisual/CampusIndoorGymVisual",Prefab,(error,prefab)=>{
      if(!this.isValid)return;
      if(error||!prefab?.validate()){
        warn("Indoor gym visual unavailable; using its structural fallback.",error);
        for(const c of createIndoorGymCollisions()){
          if(/StairRail|HoopSupport/.test(c.name))continue;
          createRuntimeBox({name:c.name+"-fallback",parent:this.node,position:new Vec3(...c.position),size:new Vec3(...c.size),material:this.material(c.material),castShadow:!c.name.includes("Floor")});
        }
      }else{
        const visual=instantiate(prefab);visual.name="CampusIndoorGymVisual";this.node.addChild(visual);
        this.configure(visual);this.visualLoaded=true;
      }
      this.ready=true;
    });
  }
  private configure(n:Node):void {
    const r=n.getComponent(MeshRenderer);
    if(r){
      const key=n.name.replace(/^IndoorGym_/,"");
      if(key in s.colors)r.material=this.material(key);
      r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
      r.shadowCastingMode=/glass|white|wood|paint/.test(key)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
      r.getMaterialInstance(0)?.overridePipelineStates({rasterizerState:{cullMode:gfx.CullMode.NONE}});
    }
    n.children.forEach(child=>this.configure(child));
  }
  private material(key:string):Material {
    let m=this.palette.get(key);if(m)return m;
    const hex=s.colors[key as keyof typeof s.colors]??s.colors.wall;
    const glass=key==="glass";
    m=createRuntimeMaterial({name:`IndoorGym-${key}`,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),glass?42:255),transparent:glass,
      roughness:glass?.15:key.startsWith("wood")?.42:.7,metallic:key==="black"||key==="steel"?.4:0});
    this.palette.set(key,m);return m;
  }
  public bindPlayer(actor:Node,motor:PlayerController):void {
    this.actor=actor;this.motor=motor;
    if(sys.isBrowser&&game.canvas?.parentElement){
      this.hint=document.createElement("div");this.hint.setAttribute("aria-live","polite");
      Object.assign(this.hint.style,{position:"absolute",left:"50%",bottom:"24px",transform:"translateX(-50%)",padding:"9px 15px",borderRadius:"8px",background:"rgba(250,249,242,.94)",color:"#294f53",font:"14px/1.5 system-ui,sans-serif",pointerEvents:"none",zIndex:"12",display:"none"});
      game.canvas.parentElement.appendChild(this.hint);
    }
  }
  private localActor():{x:number;y:number;z:number}|null {
    if(!this.actor)return null;
    const p=this.actor.worldPosition;return {x:p.x-INDOOR_GYM_ORIGIN.x,y:p.y,z:p.z-INDOOR_GYM_ORIGIN.z};
  }
  private nearShutter():boolean {
    const p=this.localActor();return !!p&&Math.abs(p.x-s.northDoor.x)<3.4&&Math.abs(p.z-s.northDoor.z)<2.6&&Math.abs(p.y-(s.floorY+.9))<1;
  }
  private inDoorway():boolean {
    const p=this.localActor();return !!p&&Math.abs(p.x-s.northDoor.x)<s.northDoor.widthM/2+.6&&Math.abs(p.z-s.northDoor.z)<.85&&p.y<s.floorY+3;
  }
  public setNorthDoorOpen(open:boolean):void {this.shutterOpen=open;this.progress=open?1:0;this.poseShutter();}
  public getNorthDoorState():{open:boolean;progress:number} {return {open:this.shutterOpen,progress:this.progress};}
  private poseShutter():void {this.shutter.setPosition(s.northDoor.x,s.floorY+s.northDoor.heightM/2+this.progress*s.northDoor.heightM,s.northDoor.z-.28);}
  protected update(dt:number):void {
    const paused=this.motor?.isMovementPaused;
    if(!paused){
      // Reverse a closing shutter if a player enters its path during the animation.
      if(!this.shutterOpen&&this.progress>0&&this.inDoorway())this.shutterOpen=true;
      const next=Math.max(0,Math.min(1,this.progress+(this.shutterOpen?1:-1)*Math.min(dt,.05)*.7));
      if(next!==this.progress){this.progress=next;this.poseShutter();}
    }
    const p=this.localActor();
    for(const light of this.lights)light.node.active=!!p&&p.x>-2&&p.x<22&&p.z>0&&p.z<72&&Math.abs(p.z-light.node.position.z)<19;
    if(this.hint){
      const near=this.nearShutter()&&!paused;this.hint.style.display=near?"block":"none";
      this.hint.textContent=this.shutterOpen&&this.inDoorway()?"请先离开门口，再关闭卷帘门":`E · ${this.shutterOpen?"降下":"升起"}篮球馆卷帘门`;
    }
  }
  protected onEnable():void {input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.addEventListener("blur",this.blur);}
  protected onDisable():void {input.off(Input.EventType.KEY_DOWN,this.down,this);input.off(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.removeEventListener("blur",this.blur);if(this.hint)this.hint.style.display="none";}
  protected onDestroy():void {this.hint?.remove();this.palette.forEach(m=>m.destroy());}
}
