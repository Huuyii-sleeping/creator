import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,Node,utils,Vec3} from "cc";
import {OFFICE_D_GARDEN_SPEC as s,OFFICE_D_GARDEN_BOUNDS as b,OFFICE_D_GARDEN_CENTER,OFFICE_D_GARDEN_STOOLS,
  OFFICE_D_GARDEN_SHRUBS,createOfficeDGardenGround,createOfficeDGardenPebbleMeshes} from "./CampusOfficeDGardenLayout";
import {createRuntimeBoxCollider,createRuntimeCylinder,createRuntimeMaterial} from "./RuntimeAssets";
import {groundSurfaceMeshData,tileGroundRegions} from "./GroundSurfaceGeometry";
import {splitIndexedGeometry,type IndexedGeometry} from "./MeshGeometryChunks";
import {meshNormals} from "./CampusRoundPlanterLayout";
const {ccclass}=_decorator;
type ColorKey=keyof typeof s.colors;
@ccclass("CampusOfficeDGardenBuilder")
export class CampusOfficeDGardenBuilder extends Component {
  private meshes:Mesh[]=[];private materials=new Map<ColorKey,Material>();
  public build():void {
    this.node.setPosition(b.west,0,b.north);
    const surfaces=createOfficeDGardenGround();
    for(const key of ["grass","bedding"] as const)this.render(`OfficeDGarden-${key}`,surfaces[key],key,false);
    const pebbles=createOfficeDGardenPebbleMeshes();
    for(const [i,key]of (["pebbleGray","pebbleLight","pebbleBrown","pebbleDark"] as const).entries())
      this.render(`OfficeDGarden-${key}`,pebbles[i],key,false);
    const mesh=utils.createMesh(groundSurfaceMeshData(tileGroundRegions([{west:0,east:s.widthM,north:0,south:s.depthM}],4)),undefined,{calculateBounds:true});
    this.meshes.push(mesh);const ground=new Node("OfficeDGarden-LevelGroundCollision");this.node.addChild(ground);
    const collider=ground.addComponent(MeshCollider);collider.mesh=mesh;collider.convex=false;
    const cylinder=(name:string,x:number,z:number,y:number,d:number,h:number)=>createRuntimeCylinder({name:`OfficeDGarden-${name}`,
      parent:this.node,position:new Vec3(x,y,z),diameter:d,height:h,material:this.material("stone")});
    const [x,z]=OFFICE_D_GARDEN_CENTER;
    cylinder("TablePedestal",x,z,.35,.34,.7);cylinder("StoneTable",x,z,.74,1.1,.08);
    createRuntimeBoxCollider("OfficeDGarden-TableCollision",this.node,new Vec3(x,.39,z),new Vec3(.76,.78,.76));
    OFFICE_D_GARDEN_STOOLS.forEach(([sx,sz],i)=>{
      cylinder(`StoolBase-${i}`,sx,sz,.20,.38,.4);cylinder(`StoneStool-${i}`,sx,sz,.42,.54,.08);
      createRuntimeBoxCollider(`OfficeDGarden-StoolCollision-${i}`,this.node,new Vec3(sx,.23,sz),new Vec3(.38,.46,.38));
    });
    const leaves=Array.from({length:3},()=>({positions:[],indices:[]} as IndexedGeometry));
    OFFICE_D_GARDEN_SHRUBS.forEach((p,i)=>{
      const [sx,sz]=p.point;
      for(let j=0;j<3;j++)this.clump(leaves[(i+j)%3],sx+Math.cos(j*2.094)*.12,sz+Math.sin(j*2.094)*.12,
        p.height*.48,p.radius*.8,p.height*.48,i+j);
    });
    for(const [i,key]of (["leaf","leafLight","leafDark"] as const).entries())this.render(`OfficeDGarden-${key}`,leaves[i],key,true);
    const flowers=Array.from({length:2},()=>({positions:[],indices:[]} as IndexedGeometry));
    for(const [fx,fz]of [[5.65*s.widthM/7.5,1.7],[.65*s.widthM/7.5,12.3],[6.65*s.widthM/7.5,10.5]]){
      for(let j=0;j<5;j++)this.clump(flowers[j%2],fx+.17*Math.cos(j*2.4),fz+.17*Math.sin(j*2.4),.32,.065,.045,j);
    }
    // Flower bases have their own small batch; do not duplicate the existing shrub geometry.
    const bases:IndexedGeometry={positions:[],indices:[]};
    for(const [fx,fz]of [[5.65*s.widthM/7.5,1.7],[.65*s.widthM/7.5,12.3],[6.65*s.widthM/7.5,10.5]])this.clump(bases,fx,fz,.16,.25,.16,1);
    this.render("OfficeDGarden-FlowerLeaves",bases,"leaf",true);
    for(const [i,key]of (["flowerPink","flowerYellow"] as const).entries())this.render(`OfficeDGarden-${key}`,flowers[i],key,true);
  }
  private clump(g:IndexedGeometry,x:number,z:number,y:number,r:number,ry:number,seed:number):void {
    const rings=5,sides=10,base=g.positions.length/3;
    for(let j=0;j<=rings;j++)for(let i=0;i<=sides;i++){
      const a=Math.PI*j/rings,t=2*Math.PI*i/sides,bulge=1+.05*Math.sin(i*7+j*3+seed);
      g.positions.push(x+r*Math.sin(a)*Math.cos(t)*bulge,y+ry*Math.cos(a),z+r*Math.sin(a)*Math.sin(t)*bulge);
    }
    for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){const a=base+j*(sides+1)+i,c=a+sides+1;g.indices.push(a,a+1,c,a+1,c+1,c);}
  }
  private material(key:ColorKey):Material {
    let m=this.materials.get(key);if(m)return m;
    const hex=s.colors[key];m=createRuntimeMaterial({name:`OfficeDGarden-${key}`,roughness:1,color:new Color(
      parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});
    this.materials.set(key,m);return m;
  }
  private render(name:string,g:IndexedGeometry,key:ColorKey,shadow:boolean):void {
    for(const [i,chunk]of splitIndexedGeometry(g).entries()){
      if(!chunk.indices.length)continue;
      const mesh=utils.createMesh({...chunk,normals:meshNormals({name,...chunk})},undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`${name}-${i}`);this.node.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=this.material(key);
      r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;r.shadowCastingMode=shadow?MeshRenderer.ShadowCastingMode.ON:MeshRenderer.ShadowCastingMode.OFF;
    }
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
