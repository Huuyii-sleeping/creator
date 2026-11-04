import {_decorator,Color,Component,gfx,Material,Mesh,MeshCollider,MeshRenderer,Node,utils,Vec3} from "cc";
import {DORMITORY_BAMBOO_GROUND_REGIONS,DORMITORY_DRYING_LINES,DORMITORY_DRYING_PLANTERS,DORMITORY_DRYING_PLANTER_BOXES,DORMITORY_YARD_BAMBOO,DORMITORY_YARD_SPEC as s} from "./CampusDormitoryYardLayout";
import {createRuntimeBox,createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
import {meshNormals} from "./CampusRoundPlanterLayout";
import {splitIndexedGeometry} from "./MeshGeometryChunks";

const {ccclass}=_decorator;
type Point=[number,number,number];
interface Geometry {positions:number[];indices:number[];}
const geometry=():Geometry=>({positions:[],indices:[]});
function tube(g:Geometry,start:Point,end:Point,radius:number,sides=6):void {
  const direction=new Vec3(end[0]-start[0],end[1]-start[1],end[2]-start[2]).normalize();
  const side=Vec3.cross(new Vec3(),direction,Math.abs(direction.y)>.9?Vec3.RIGHT:Vec3.UP).normalize();
  const up=Vec3.cross(new Vec3(),direction,side).normalize(),base=g.positions.length/3;
  for(const p of [start,end])for(let i=0;i<sides;i++){
    const angle=i*2*Math.PI/sides;
    g.positions.push(p[0]+radius*(side.x*Math.cos(angle)+up.x*Math.sin(angle)),
      p[1]+radius*(side.y*Math.cos(angle)+up.y*Math.sin(angle)),p[2]+radius*(side.z*Math.cos(angle)+up.z*Math.sin(angle)));
  }
  for(let i=0;i<sides;i++){const j=(i+1)%sides;g.indices.push(base+i,base+j,base+sides+j,base+i,base+sides+j,base+sides+i);}
}
function leaf(g:Geometry,p:Point,angle:number,length:number):void {
  const n=g.positions.length/3,dx=Math.cos(angle),dz=Math.sin(angle),w=.06;
  g.positions.push(...p,p[0]+dx*length*.45-dz*w,p[1]+.025,p[2]+dz*length*.45+dx*w,
    p[0]+dx*length,p[1]-.13,p[2]+dz*length,p[0]+dx*length*.45+dz*w,p[1]+.025,p[2]+dz*length*.45-dx*w);
  g.indices.push(n,n+1,n+2,n,n+2,n+3);
}
function box(g:Geometry,position:Point,size:Point):void {
  const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  for(const face of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]){
    const n=g.positions.length/3;
    for(const index of face)g.positions.push(position[0]+corners[index][0]*size[0]/2,position[1]+corners[index][1]*size[1]/2,position[2]+corners[index][2]*size[2]/2);
    g.indices.push(n,n+1,n+2,n,n+2,n+3);
  }
}

@ccclass("CampusDormitoryYardBuilder")
export class CampusDormitoryYardBuilder extends Component {
  private meshes:Mesh[]=[];
  private materials:Material[]=[];
  public build():void {
    const palette=new Map<keyof typeof s.colors,Material>();
    for(const key of Object.keys(s.colors) as Array<keyof typeof s.colors>){const hex=s.colors[key];
      const m=createRuntimeMaterial({name:`DormYard-${key}`,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)),
        roughness:key==="metal"?.62:1,metallic:key==="metal"?.55:0});palette.set(key,m);this.materials.push(m);
    }
    for(const group of DORMITORY_BAMBOO_GROUND_REGIONS)for(const [i,area] of group.regions.entries())createRuntimeBox({name:`DormYardPlanting-${group.id}-${i}`,parent:this.node,
      position:new Vec3((area.west+area.east)/2,.008,(area.north+area.south)/2),size:new Vec3(area.east-area.west,.016,area.south-area.north),
      material:palette.get("ground")!,castShadow:false});
    const planterWalls=geometry(),planterSoil=geometry();
    for(const b of DORMITORY_DRYING_PLANTER_BOXES){
      box(b.material==="planterWall"?planterWalls:planterSoil,b.position,b.size);
      if(b.collision){const axis=b.size[0]>b.size[2]?0:2,count=Math.ceil(b.size[axis]/10);
        for(let i=0;i<count;i++){const position=new Vec3(...b.position),size=new Vec3(...b.size),segment=b.size[axis]/count;
          if(axis===0){position.x=b.position[0]-b.size[0]/2+segment*(i+.5);size.x=segment;}
          else {position.z=b.position[2]-b.size[2]/2+segment*(i+.5);size.z=segment;}
          createRuntimeBoxCollider(`${b.name}-collision-${i}`,this.node,position,size);
        }
      }
    }
    this.render("DormYardGreenPlanterWalls",planterWalls,palette.get("planterWall")!);
    this.render("DormYardGreenPlanterSoil",planterSoil,palette.get("planterSoil")!);
    const planterLeaves=geometry(),planterBranches=geometry();
    for(const p of DORMITORY_DRYING_PLANTERS){
      const alongX=p.east-p.west>p.south-p.north,lo=alongX?p.west:p.north,hi=alongX?p.east:p.south;
      const count=Math.max(1,Math.floor((hi-lo-.7)/.34)+1),base=s.planterWallHeightM-.045,top=s.planterPlantTopM-.025;
      for(let n=0;n<count;n++){
        const at=count===1?(lo+hi)/2:lo+.35+(hi-lo-.7)*n/(count-1);
        const x=alongX?at:(p.west+p.east)/2,z=alongX?(p.north+p.south)/2:at;
        tube(planterBranches,[x,base,z],[x,top-.08,z],.012,5);
        for(let level=0;level<6;level++)for(let branch=0;branch<6;branch++){
          const angle=branch*Math.PI/3+level*.73+n*.37,y=base+.18+(top-base-.18)*level/5;
          const end:Point=[x+Math.cos(angle)*.09,y-.02,z+Math.sin(angle)*.09];
          tube(planterBranches,[x,y-.14,z],end,.004,4);
          for(let k=0;k<3;k++)leaf(planterLeaves,[x+(end[0]-x)*(k+1)/3,y-.02,z+(end[2]-z)*(k+1)/3],angle+(k-1)*.72,.19);
        }
        for(let i=0;i<6;i++)leaf(planterLeaves,[x,top,z],i*Math.PI/3+n*.37,.17);
      }
    }
    this.render("DormYardPlanterBranches",planterBranches,palette.get("stem")!);
    this.render("DormYardPlanterLeaves",planterLeaves,palette.get("leaf")!,false,true);
    const poles=geometry(),ropes=geometry(),stems=geometry(),nodes=geometry(),leaves=geometry(),lightLeaves=geometry(),trunkCollision=geometry();
    for(const line of DORMITORY_DRYING_LINES){
      for(const z of line.poles)tube(poles,[line.x,0,z],[line.x,s.poleHeightM,z],s.poleRadiusM,8);
      for(let i=1;i<line.poles.length;i++){
        const north=line.poles[i-1],south=line.poles[i];
        // Sag each short span between the metal uprights, rather than stretching one rigid rail.
        for(let j=0;j<8;j++){
          const at=(t:number):Point=>[line.x,s.ropeHeightM-4*s.ropeSagM*t*(1-t),north+(south-north)*t];
          tube(ropes,at(j/8),at((j+1)/8),.008,4);
        }
      }
    }
    for(const tree of DORMITORY_YARD_BAMBOO){
      let seed=tree.seed;const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      tube(stems,[tree.x,0,tree.z],[tree.x,tree.height,tree.z],s.bambooRadiusM);
      tube(trunkCollision,[tree.x,0,tree.z],[tree.x,2,tree.z],s.bambooRadiusM);
      for(let y=.5;y<tree.height;y+=.5)tube(nodes,[tree.x,y-.013,tree.z],[tree.x,y+.013,tree.z],s.bambooRadiusM+.008);
      for(let j=0;j<5;j++){
        const y=2.4+(tree.height-2.55)*j/5,angle=random()*2*Math.PI,spread=.45+random()*.35;
        const end:Point=[tree.x+Math.cos(angle)*spread,y+.12,tree.z+Math.sin(angle)*spread];
        tube(stems,[tree.x,y,tree.z],end,.006,4);
        for(let k=0;k<8;k++){
          const t=.25+.09*k,p:Point=[tree.x+(end[0]-tree.x)*t,y+.12*t,tree.z+(end[2]-tree.z)*t];
          leaf(k%3?leaves:lightLeaves,p,angle+(k%2?1:-1)*(.7+random()*.45),.27+random()*.18);
        }
      }
    }
    this.render("DormYardMetalPoles",poles,palette.get("metal")!,true);
    this.render("DormYardClotheslines",ropes,palette.get("rope")!);
    this.render("DormYardBambooStems",stems,palette.get("stem")!);
    this.render("DormYardBambooNodes",nodes,palette.get("node")!);
    this.render("DormYardBambooLeaves",leaves,palette.get("leaf")!,false,true);
    this.render("DormYardBambooLeavesLight",lightLeaves,palette.get("leafLight")!,false,true);
    const n=new Node("DormYardBambooCollision");this.node.addChild(n);
    const mesh=this.mesh(trunkCollision),collider=n.addComponent(MeshCollider);collider.convex=false;collider.mesh=mesh;
  }
  private mesh(g:Geometry):Mesh {const mesh=utils.createMesh({...g,normals:meshNormals({name:"DormYardMesh",...g})},undefined,{calculateBounds:true});this.meshes.push(mesh);return mesh;}
  private render(name:string,g:Geometry,material:Material,collision=false,twoSided=false):void {
    const chunks=splitIndexedGeometry(g);
    for(const [i,chunk] of chunks.entries()){
      const n=new Node(chunks.length===1?name:`${name}-${i}`);this.node.addChild(n);const mesh=this.mesh(chunk),r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=material;
      r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;r.shadowCastingMode=MeshRenderer.ShadowCastingMode.ON;
      if(twoSided)r.getMaterialInstance(0)?.overridePipelineStates({rasterizerState:{cullMode:gfx.CullMode.NONE}});
      if(collision){const c=n.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;}
    }
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
