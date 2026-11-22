import {_decorator,Color,Component,EventKeyboard,game,input,Input,KeyCode,Material,Mesh,MeshCollider,MeshRenderer,Node,PointLight,Prefab,instantiate,sys,utils,Vec3} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {CANTEEN_BASE_HEIGHT,CANTEEN_DOORS,CANTEEN_ORIGIN,CANTEEN_SHAPES,CANTEEN_SPEC,type CanteenDoor,type CanteenMaterial,type CanteenShape} from "./CampusCanteenLayout";
import {createCanteenBatches,type CanteenBatch} from "./CampusCanteenGeometry";
import {type Bounds2D} from "./CourtLayout";
import {createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
interface DoorState {spec:CanteenDoor;leaves:Array<{node:Node;sign:number}>;open:boolean;progress:number;direction:number;}
export interface CanteenBuildConfig {origin:{x:number;z:number};shapes:readonly CanteenShape[];doors:readonly CanteenDoor[];
  visualBatches?:readonly CanteenBatch[];lightPositions:readonly [number,number,number][];lightBounds:Bounds2D;}

@ccclass("CampusCanteenBuilder")
export class CampusCanteenBuilder extends Component {
  private readonly meshes:Mesh[]=[];
  private readonly palette=new Map<CanteenMaterial,Material>();
  private readonly doors:DoorState[]=[];
  private readonly lights:PointLight[]=[];
  private actor:Node|null=null;
  private motor:PlayerController|null=null;
  private hint:HTMLDivElement|null=null;
  private nearest:DoorState|null=null;
  private held=false;
  private messageTime=0;
  private origin=CANTEEN_ORIGIN;
  private lightBounds:Bounds2D={west:-6,east:76,north:-6,south:66};
  private local(x:number,z:number):{x:number;z:number}{return{x:x-this.origin.x,z:z-this.origin.z};}
  private readonly blur=():void=>{this.held=false;};
  private readonly down=(event:EventKeyboard):void=>{
    if(event.keyCode!==KeyCode.KEY_E||this.held)return;this.held=true;
    const d=this.nearest;if(!d||this.motor?.isMovementPaused||!this.actor)return;
    const p=this.local(this.actor.worldPosition.x,this.actor.worldPosition.z);
    const normal=d.spec.axis==="x"?Math.abs(p.z-d.spec.z):Math.abs(p.x-d.spec.x);
    if(d.open&&normal<1.8&&Math.hypot(p.x-d.spec.x,p.z-d.spec.z)<d.spec.width/2+.7){this.messageTime=2;return;}
    if(!d.open)d.direction=(p.x-d.spec.x)*d.spec.inward[0]+(p.z-d.spec.z)*d.spec.inward[2]>0?-1:1;
    d.open=!d.open;
  };
  private readonly up=(event:EventKeyboard):void=>{if(event.keyCode===KeyCode.KEY_E)this.held=false;};
  public build(prefab:Prefab|null,config?:CanteenBuildConfig):void{
    this.origin=config?.origin??CANTEEN_ORIGIN;this.lightBounds=config?.lightBounds??this.lightBounds;
    this.node.setPosition(this.origin.x,0,this.origin.z);
    for(const batch of createCanteenBatches(config?.shapes??CANTEEN_SHAPES,true)){
      const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(batch.name);this.node.addChild(n);const c=n.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;
    }
    if(prefab){const visual=instantiate(prefab);visual.name=config?"CampusCanteenEastVisual":"CampusCanteenVisual";this.node.addChild(visual);this.configure(visual);}
    else for(const batch of config?.visualBatches??createCanteenBatches(config?.shapes??CANTEEN_SHAPES)){
      const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(batch.name);this.node.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as CanteenMaterial);this.configure(n);
    }
    for(const spec of config?.doors??CANTEEN_DOORS){
      const state:DoorState={spec,leaves:[],open:false,progress:0,direction:1};this.doors.push(state);
      const w=spec.width/(spec.double?2:1);
      for(const sign of spec.double?[1,-1]:[1]){
        const pivot=new Node(`CanteenDoor-${spec.id}-${sign}`);this.node.addChild(pivot);
        pivot.setPosition(spec.x-(spec.axis==="x"?sign*spec.width/2:0),(spec.baseY??0)+spec.floor*4.2,spec.z-(spec.axis==="z"?sign*spec.width/2:0));
        state.leaves.push({node:pivot,sign});
        const parts:CanteenShape[]=[];
        const b=(name:string,u:number,y:number,width:number,height:number,m:CanteenMaterial):void=>{
          parts.push({name,kind:"box",position:spec.axis==="x"?[sign*u,y,0]:[0,y,sign*u],
            size:spec.axis==="x"?[width,height,m==="glass"?.018:.07]:[m==="glass"?.018:.07,height,width],material:m,floor:spec.floor,visual:true,collision:false});};
        for(const x of [.04,w-.04])b("DoorStile",x,spec.height/2,.08,spec.height,"frame");
        for(const y of [.05,.85,spec.height-.05])b("DoorRail",w/2,y,w,.10,"frame");
        b("DoorGlass",w/2,(spec.height+.14)/2,w-.16,spec.height-.22,"glass");
        b("DoorHandle",w-.16,1.14,.035,.40,"stainless");
        for(const batch of createCanteenBatches(parts)){
          const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
          const n=new Node(batch.name);pivot.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(batch.material as CanteenMaterial);this.configure(n);
        }
        const collision:CanteenShape={name:"DoorCollision",kind:"box",position:spec.axis==="x"?[sign*w/2,spec.height/2,0]:[0,spec.height/2,sign*w/2],
          size:spec.axis==="x"?[w,spec.height,.075]:[.075,spec.height,w],material:"frame",floor:0,visual:false,collision:true};
        const mesh=utils.createMesh(createCanteenBatches([collision],true)[0],undefined,{calculateBounds:true});this.meshes.push(mesh);
        const c=pivot.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;
      }
    }
    const positions:[number,number,number][]=config?[...config.lightPositions]:[];
    if(!config)for(let f=0;f<2;f++)for(const x of [29,48,64])for(const z of [16,44])positions.push([x,CANTEEN_BASE_HEIGHT+f*4.2+3.5,z]);
    for(const [x,y,z]of positions){
      const n=new Node(`CanteenLight-${x}-${y}-${z}`);this.node.addChild(n);n.setPosition(x,y,z);
      const light=n.addComponent(PointLight);light.range=23;light.luminousFlux=1400;light.color=new Color(246,241,225);this.lights.push(light);
    }
  }
  public bindPlayer(actor:Node,motor:PlayerController):void{
    this.actor=actor;this.motor=motor;
    if(sys.isBrowser&&game.canvas?.parentElement){this.hint=document.createElement("div");this.hint.setAttribute("aria-live","polite");
      Object.assign(this.hint.style,{position:"absolute",left:"50%",bottom:"24px",transform:"translateX(-50%)",background:"rgba(250,249,242,.94)",
        color:"#294f53",padding:"9px 15px",borderRadius:"8px",font:"14px/1.5 system-ui,sans-serif",pointerEvents:"none",zIndex:"12",display:"none"});game.canvas.parentElement.appendChild(this.hint);}
  }
  public getDoorState(id:string):{open:boolean;progress:number}|null{const d=this.doors.find(d=>d.spec.id===id);return d?{open:d.open,progress:d.progress}:null;}
  public setDoorOpen(id:string,open:boolean):void{const d=this.doors.find(d=>d.spec.id===id);if(d){d.open=open;d.progress=open?1:0;d.direction=1;this.pose(d);}}
  private pose(d:DoorState):void{for(const leaf of d.leaves)leaf.node.setRotationFromEuler(0,d.spec.openAngle*leaf.sign*d.direction*d.progress,0);}
  protected update(dt:number):void{
    if(!this.actor)return;const world=this.actor.worldPosition,p=this.local(world.x,world.z),paused=this.motor?.isMovementPaused;
    this.nearest=null;let nearest=Infinity;
    for(const d of this.doors){
      const distance=Math.hypot(p.x-d.spec.x,p.z-d.spec.z),normal=d.spec.axis==="x"?Math.abs(p.z-d.spec.z):Math.abs(p.x-d.spec.x);
      if(Math.abs(world.y-((d.spec.baseY??0)+d.spec.floor*4.2+.98))<1&&distance<d.spec.width/2+1.5&&normal<2.3&&distance<nearest){this.nearest=d;nearest=distance;}
      if(!paused){const next=Math.max(0,Math.min(1,d.progress+(d.open?1:-1)*dt*1.9));if(next!==d.progress){d.progress=next;this.pose(d);}}
    }
    const bounds=this.lightBounds,close=p.x>bounds.west&&p.x<bounds.east&&p.z>bounds.north&&p.z<bounds.south;for(const l of this.lights)l.node.active=close;
    if(!paused)this.messageTime=Math.max(0,this.messageTime-dt);
    if(this.hint){this.hint.style.display=this.nearest&&!paused?"block":"none";
      if(this.nearest)this.hint.textContent=this.messageTime>0?"请先离开门口，再关门":`E · ${this.nearest.open?"关门":"开门"} · ${this.nearest.spec.label}`;}
  }
  private configure(root:Node):void{
    const r=root.getComponent(MeshRenderer);if(r){r.shadowCastingMode=/_glass_|_tile_|_light_|^CanteenEast(Paving|Grass)$/.test(root.name)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
      r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;if(/_light_/.test(root.name))r.material=this.material("light");}
    root.children.forEach(n=>this.configure(n));
  }
  private material(key:CanteenMaterial):Material{
    const cached=this.palette.get(key);if(cached)return cached;const hex=CANTEEN_SPEC.colors[key],color=new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),key==="glass"?105:255);
    let m:Material;if(key==="light"){m=new Material();m.initialize({effectName:"builtin-unlit",defines:{USE_COLOR:true}});m.setProperty("mainColor",color);}
    else m=createRuntimeMaterial({name:"CanteenRuntime-"+key,color,metallic:key==="stainless"?.65:0,roughness:key==="stainless"?.24:key==="glass"?.18:.7,transparent:key==="glass"});
    this.palette.set(key,m);return m;
  }
  protected onEnable():void{input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.addEventListener("blur",this.blur);}
  protected onDisable():void{input.off(Input.EventType.KEY_DOWN,this.down,this);input.off(Input.EventType.KEY_UP,this.up,this);if(sys.isBrowser)window.removeEventListener("blur",this.blur);}
  protected onDestroy():void{this.hint?.remove();this.meshes.forEach(m=>m.destroy());this.palette.forEach(m=>m.destroy());}
}
