import {_decorator, Color, Component, EventKeyboard, game, input, Input, KeyCode, Material, Mesh, MeshCollider, MeshRenderer, Node, Prefab, instantiate, sys, utils, Vec3} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {DORMITORY_BOXES, DORMITORY_BUILDINGS, DORMITORY_PATH_BOXES, DORMITORY_ROOMS, DORMITORY_SPEC as s,
  DORMITORY_DOOR_SPEC,dormDoorBoxes,dormLocalPoint, type DormBox, type DormBuilding, type DormMaterial} from "./CampusDormitoryLayout";
import {createRuntimeBox, createRuntimeMaterial} from "./RuntimeAssets";
import {groundSurfaceMeshData, unionGroundRegions} from "./GroundSurfaceGeometry";
const {ccclass} = _decorator;
interface Door {node: Node; collider: Node; transom:Node;transomCollider:Node;windowTarget:boolean;windowProgress:number;
  room: number; side: number; floor: number; u: number; target: boolean; progress: number;}
interface Building {spec: DormBuilding; root: Node; visual: Node; floors: Node[]; doors: Door[];}

const corners = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const faces = [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];
function boxMesh(boxes: ReadonlyArray<Pick<DormBox, "position" | "size" | "rotationXDeg">>): Mesh {
  const positions: number[] = [], indices: number[] = [], normals: number[] = [], uvs: number[] = [];
  for (const b of boxes) for (const f of faces) {
    const base = positions.length / 3, [a, p, c] = f.map(i => corners[i]);
    const ux = p[0]-a[0], uy = p[1]-a[1], uz = p[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const n = new Vec3(uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx).normalize();
    f.forEach((i, j) => {
      const x=corners[i][0]*b.size[0]/2,y=corners[i][1]*b.size[1]/2,z=corners[i][2]*b.size[2]/2;
      const angle=(b.rotationXDeg??0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
      positions.push(b.position[0]+x,b.position[1]+y*cos-z*sin,b.position[2]+y*sin+z*cos);
      normals.push(n.x,n.y*cos-n.z*sin,n.y*sin+n.z*cos); uvs.push(j === 1 || j === 2 ? 1 : 0, j >= 2 ? 1 : 0);
    });
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  return utils.createMesh({positions, indices, normals, uvs}, undefined, {calculateBounds:true});
}

@ccclass("CampusDormitoryBuilder")
export class CampusDormitoryBuilder extends Component {
  private readonly meshes: Mesh[] = [];
  private readonly materials: Material[] = [];
  private buildings: Building[] = [];
  private actor: Node | null = null;
  private motor: PlayerController | null = null;
  private hint: HTMLDivElement | null = null;
  private held = false;
  private nearbyDoor: Door | null = null;
  private readonly blur = (): void => {this.held = false;};
  private readonly keyDown = (event: EventKeyboard): void => {
    if (event.keyCode!==KeyCode.KEY_E&&event.keyCode!==KeyCode.KEY_F || this.held) return;
    this.held = true;
    if (this.motor?.isMovementPaused || !this.nearbyDoor) return;
    // Closing onto a student would trap or push the capsule; leave it open in that case.
    const door = this.nearbyDoor;
    if(event.keyCode===KeyCode.KEY_F){door.windowTarget=!door.windowTarget;return;}
    if (door.target && this.actor) {
      const building = this.buildings.find(b => b.doors.indexOf(door)>=0)!;
      const p = dormLocalPoint(building.spec, this.actor.worldPosition.x, this.actor.worldPosition.z);
      if (Math.abs(p.u - door.u) < .85 && Math.abs(p.v - door.side * 1.3) < .75) return;
    }
    door.target = !door.target;
  };
  private readonly keyUp = (event: EventKeyboard): void => {if (event.keyCode===KeyCode.KEY_E||event.keyCode===KeyCode.KEY_F) this.held = false;};

  public build(prefab: Prefab | null): void {
    const collisionGroups = [DORMITORY_BOXES.filter(b => b.collision && b.exterior),
      ...Array.from({length:6}, (_, f) => DORMITORY_BOXES.filter(b => b.collision && !b.exterior && b.floor === f))];
    const collisionMeshes = collisionGroups.map(group => boxMesh(group)); this.meshes.push(...collisionMeshes);
    // Short triangles keep capsule contacts reliable on the long, narrow north path.
    const pathCollisionBoxes:Array<Pick<DormBox,"position"|"size">>=[];
    for(const b of DORMITORY_PATH_BOXES){
      const axis=b.size[0]>b.size[2]?0:2,count=Math.ceil(b.size[axis]/12);
      for(let i=0;i<count;i++){
        const position:[number,number,number]=[...b.position],size:[number,number,number]=[...b.size];
        size[axis]=b.size[axis]/count;position[axis]=b.position[axis]-b.size[axis]/2+size[axis]*(i+.5);
        pathCollisionBoxes.push({position,size});
      }
    }
    const pathMesh = boxMesh(pathCollisionBoxes); this.meshes.push(pathMesh);
    const ground = new Node("DormitoryAccessPaths"); this.node.addChild(ground);
    const groundCollider = ground.addComponent(MeshCollider); groundCollider.convex = false; groundCollider.mesh = pathMesh;
    const concrete = this.material("floor");
    // Keep the existing collision volumes, but merge their coplanar visual tops at turns.
    const regions = unionGroundRegions(DORMITORY_PATH_BOXES.map(b => ({
      west:b.position[0]-b.size[0]/2, east:b.position[0]+b.size[0]/2,
      north:b.position[2]-b.size[2]/2, south:b.position[2]+b.size[2]/2,
    })));
    const visualMesh = utils.createMesh(groundSurfaceMeshData(regions),undefined,{calculateBounds:true});
    this.meshes.push(visualMesh);
    const r = ground.addComponent(MeshRenderer); r.mesh = visualMesh; r.material = concrete;
    r.shadowCastingMode = MeshRenderer.ShadowCastingMode.OFF;
    for (const spec of DORMITORY_BUILDINGS) {
      const root = new Node("Dormitory-" + spec.id); this.node.addChild(root);
      root.setPosition(spec.x, 0, spec.z); root.setRotationFromEuler(0, spec.yaw, 0);
      for (let i=0;i<collisionMeshes.length;i++) {
        const n = new Node(`DormCollision-${i}`); root.addChild(n);
        const c = n.addComponent(MeshCollider); c.convex = false; c.mesh = collisionMeshes[i];
      }
      const visual = prefab ? instantiate(prefab) : this.fallback(); root.addChild(visual);
      visual.name = "DormitoryVisual-" + spec.id;
      const content = visual.getChildByName("CampusDormitoryVisual") ?? visual;
      const floors = Array.from({length:6}, (_, f) => content.getChildByName("Interior-" + f)!);
      const exterior = content.getChildByName("Exterior");
      if (exterior) for (const n of exterior.children) if (n.name.startsWith("DormLetter-")) n.active = n.name === "DormLetter-" + spec.id;
      const doors: Door[] = [];
      for (let floor=0;floor<6;floor++) for (const room of DORMITORY_ROOMS) {
        const number = (floor + 1) * 100 + room.number;
        let node = floors[floor]?.getChildByName("Door-" + number);
        if (!node) {
          node = new Node("Door-"+number); floors[floor].addChild(node);
          node.setPosition(room.u-.575,floor*3,room.side*1.3);
          for(const p of dormDoorBoxes())createRuntimeBox({name:p.name,parent:node,position:new Vec3(...p.position),size:new Vec3(...p.size),material:this.material(p.material)});
        }
        let transom=floors[floor].getChildByName("Transom-"+number);
        if(!transom){transom=new Node("Transom-"+number);floors[floor].addChild(transom);transom.setPosition(room.u,floor*3+DORMITORY_DOOR_SPEC.transomTopM,room.side*1.3);
          createRuntimeBox({name:"TransomGlass",parent:transom,position:new Vec3(0,-.275,0),size:new Vec3(1.1,.55,.025),material:this.material("doorGlass")});}
        const transomCollider=new Node("TransomCollision-"+number);root.addChild(transomCollider);transomCollider.setPosition(transom.position);
        const tc=transomCollider.addComponent(MeshCollider);tc.convex=false;tc.mesh=this.getTransomCollisionMesh();
        // Physics remains active even when interior visuals are hidden; map jumps can validate any floor.
        const collider = new Node("DoorCollision-" + number); root.addChild(collider);
        collider.setPosition(room.u-.575,floor*3,room.side*1.3);
        const mesh = this.getDoorCollisionMesh();
        const c = collider.addComponent(MeshCollider); c.convex = false; c.mesh = mesh;
        doors.push({node,collider,transom,transomCollider,windowTarget:false,windowProgress:0,
          room:number,side:room.side,floor,u:room.u,target:false,progress:0});
      }
      floors.forEach(f => f.active=false);
      this.buildings.push({spec,root,visual,floors,doors});
    }
  }

  public bindPlayer(actor: Node, motor: PlayerController): void {
    this.actor=actor;this.motor=motor;
    if (sys.isBrowser && game.canvas?.parentElement) {
      this.hint=document.createElement("div");this.hint.setAttribute("aria-live","polite");
      Object.assign(this.hint.style,{position:"absolute",left:"50%",bottom:"24px",transform:"translateX(-50%)",
        background:"rgba(250,249,242,.92)",color:"#294f53",padding:"9px 15px",borderRadius:"8px",
        font:"14px/1.5 system-ui,sans-serif",pointerEvents:"none",zIndex:"12",display:"none",whiteSpace:"nowrap"});
      game.canvas.parentElement.appendChild(this.hint);
    }
  }
  public getDoorState(building: string, room: number): {open: boolean; progress: number} | null {
    const d=this.buildings.find(b=>b.spec.id===building)?.doors.find(d=>d.room===room);
    return d ? {open:d.target,progress:d.progress} : null;
  }
  public setDoorOpen(building: string, room: number, open: boolean): void {
    const d=this.buildings.find(b=>b.spec.id===building)?.doors.find(d=>d.room===room);
    if (d) {d.target=open;d.progress=open?1:0;this.positionDoor(d);}
  }
  public setTransomOpen(building:string,room:number,open:boolean):void {
    const d=this.buildings.find(b=>b.spec.id===building)?.doors.find(d=>d.room===room);
    if(d){d.windowTarget=open;d.windowProgress=open?1:0;this.positionTransom(d);}
  }
  public getTransomState(building:string,room:number):{open:boolean;progress:number}|null {
    const d=this.buildings.find(b=>b.spec.id===building)?.doors.find(d=>d.room===room);
    return d?{open:d.windowTarget,progress:d.windowProgress}:null;
  }
  public showFloorsAt(x: number, y: number, z: number): void {
    for (const b of this.buildings) {
      const p=dormLocalPoint(b.spec,x,z), close=Math.abs(p.u)<36 && Math.abs(p.v)<24;
      const floor=Math.max(0,Math.min(5,Math.floor((y-.85)/3)));
      b.floors.forEach((node,f)=>node.active=close&&Math.abs(f-floor)<=1);
    }
  }
  protected update(dt: number): void {
    if (!this.actor) return;
    const p=this.actor.worldPosition;this.showFloorsAt(p.x,p.y,p.z);
    this.nearbyDoor=null;let closest=2.0;
    for (const b of this.buildings) {
      const local=dormLocalPoint(b.spec,p.x,p.z);
      if (Math.abs(local.u)>35 || Math.abs(local.v)>9) continue;
      for (const d of b.doors) {
        if (Math.abs(p.y-(d.floor*3+.98))>1) continue;
        const distance=Math.hypot(local.u-d.u,local.v-d.side*1.3);
        if (distance<closest) {closest=distance;this.nearbyDoor=d;}
        if (!this.motor?.isMovementPaused) {
          const next=Math.max(0,Math.min(1,d.progress+(d.target?1:-1)*dt*2.5));
          if (next!==d.progress) {d.progress=next;this.positionDoor(d);}
          const win=Math.max(0,Math.min(1,d.windowProgress+(d.windowTarget?1:-1)*dt*2));
          if(win!==d.windowProgress){d.windowProgress=win;this.positionTransom(d);}
        }
      }
    }
    if (this.hint) {
      this.hint.style.display=this.nearbyDoor && !this.motor?.isMovementPaused ? "block" : "none";
      if (this.nearbyDoor) this.hint.textContent=`E · ${this.nearbyDoor.target?"关门":"开门"} ${this.nearbyDoor.room}　F · ${this.nearbyDoor.windowTarget?"关闭":"打开"}上窗`;
    }
  }
  private positionDoor(d: Door): void {
    const angle=-d.side*90*d.progress;
    d.node.setRotationFromEuler(0,angle,0);d.collider.setRotationFromEuler(0,angle,0);
  }
  private positionTransom(d:Door):void {const angle=d.side*DORMITORY_DOOR_SPEC.transomOpenAngleDeg*d.windowProgress;d.transom.setRotationFromEuler(angle,0,0);d.transomCollider.setRotationFromEuler(angle,0,0);}
  private transomMesh:Mesh|null=null;
  private getTransomCollisionMesh():Mesh {if(!this.transomMesh){this.transomMesh=boxMesh([{position:[0,-.275,0],size:[1.1,.55,.025]}]);this.meshes.push(this.transomMesh);}return this.transomMesh;}
  private doorMesh: Mesh | null=null;
  private getDoorCollisionMesh(): Mesh {
    if (!this.doorMesh) {this.doorMesh=boxMesh([{position:[.575,1.1,0],size:[1.15,2.2,.055]}]);this.meshes.push(this.doorMesh);}
    return this.doorMesh;
  }
  private palette=new Map<DormMaterial,Material>();
  private material(key: DormMaterial): Material {
    let m=this.palette.get(key);if (m) return m;
    const color=s.colors[key];m=createRuntimeMaterial({name:"DormRuntime-"+key,color:new Color(parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16),key==="doorGlass"?105:255),roughness:key==="glass"||key==="doorGlass"?.3:.8,transparent:key==="doorGlass"});
    this.palette.set(key,m);this.materials.push(m);return m;
  }
  private fallback(): Node {
    const root=new Node("DormFallback"), exterior=new Node("Exterior");root.addChild(exterior);
    const floors=Array.from({length:6},(_,f)=>{const n=new Node("Interior-"+f);root.addChild(n);return n;});
    for (const key of Object.keys(s.colors) as DormMaterial[]) for (let floor=-1;floor<6;floor++) {
      const boxes=DORMITORY_BOXES.filter(b=>b.visual&&b.material===key&&(floor<0?b.exterior:!b.exterior&&b.floor===floor));
      if (!boxes.length) continue;
      const mesh=boxMesh(boxes);this.meshes.push(mesh);
      const node=new Node("DormFallback-"+key);(floor<0?exterior:floors[floor]).addChild(node);
      const r=node.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(key);
    }
    return root;
  }
  protected onEnable(): void {input.on(Input.EventType.KEY_DOWN,this.keyDown,this);input.on(Input.EventType.KEY_UP,this.keyUp,this);if (sys.isBrowser) window.addEventListener("blur",this.blur);}
  protected onDisable(): void {input.off(Input.EventType.KEY_DOWN,this.keyDown,this);input.off(Input.EventType.KEY_UP,this.keyUp,this);if (sys.isBrowser) window.removeEventListener("blur",this.blur);}
  protected onDestroy(): void {this.hint?.remove();this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
