import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,Node,utils,Vec3} from "cc";
import {TEACHING_C_LANDSCAPE_SPEC as s,TEACHING_C_PLAZA,TEACHING_C_PLANTERS,TEACHING_C_PLAZA_TREES,createTeachingCLandscapeSurfaces} from "./CampusTeachingCLandscapeLayout";
import {TEACHING_C_CURVED_PLANTERS,TEACHING_C_CURVED_PLANTER_SHRUBS,TEACHING_C_PLANTER_INNER_RADIUS,teachingCPlanterArcPoint} from "./CampusTeachingCLandscapeLayout";
import {createTeachingCCurvedPlanterGeometry} from "./CampusTeachingCPlanterGeometry";
import {createRuntimeBox,createRuntimeBoxCollider,createRuntimeCylinder,createRuntimeMaterial} from "./RuntimeAssets";
import {groundSurfaceMeshData,tileGroundRegions} from "./GroundSurfaceGeometry";
import {splitIndexedGeometry,type IndexedGeometry} from "./MeshGeometryChunks";
import {meshNormals} from "./CampusRoundPlanterLayout";
import {appendEntranceShrub} from "./CampusTeachingCEntranceFoliage";
import {TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";
const {ccclass}=_decorator;
type ColorKey=keyof typeof s.colors;

@ccclass("CampusTeachingCLandscapeBuilder")
export class CampusTeachingCLandscapeBuilder extends Component {
  private meshes:Mesh[]=[];private materials=new Map<ColorKey,Material>();private entranceMaterials:Material[]=[];
  public build():void {
    const surfaces=createTeachingCLandscapeSurfaces();
    for(const key of Object.keys(surfaces) as Array<keyof typeof surfaces>)
      this.render(`TeachingCPlaza-${key}`,surfaces[key],key,false);
    // One continuous, small-triangle collision surface for both grass and paving.
    const n=new Node("TeachingCPlazaGroundCollision");this.node.addChild(n);
    const mesh=utils.createMesh(groundSurfaceMeshData(tileGroundRegions([TEACHING_C_PLAZA],5)),undefined,{calculateBounds:true});
    this.meshes.push(mesh);const collider=n.addComponent(MeshCollider);collider.convex=false;collider.mesh=mesh;
    const foliage:IndexedGeometry[]=Array.from({length:3},()=>({positions:[],indices:[]}));
    const entranceFoliage:IndexedGeometry[]=Array.from({length:3},()=>({positions:[],indices:[]}));
    const entranceArt=typeof window==="undefined"||new URLSearchParams(window.location.search).get("art")!=="baseline";
    for(const [i,p]of TEACHING_C_PLANTERS.entries()){
      const w=s.planterWallM,h=s.planterHeightM;
      const box=(name:string,x:number,z:number,width:number,depth:number,height:number,key:ColorKey)=>createRuntimeBox({
        name:`TeachingCPlanter-${i}-${name}`,parent:this.node,position:new Vec3(x,height/2,z),size:new Vec3(width,height,depth),
        material:this.material(key),castShadow:true});
      box("west",p.west+w/2,(p.north+p.south)/2,w,p.south-p.north,h,"planter");
      box("east",p.east-w/2,(p.north+p.south)/2,w,p.south-p.north,h,"planter");
      box("north",(p.west+p.east)/2,p.north+w/2,p.east-p.west-2*w,w,h,"planter");
      box("south",(p.west+p.east)/2,p.south-w/2,p.east-p.west-2*w,w,h,"planter");
      box("soil",(p.west+p.east)/2,(p.north+p.south)/2,p.east-p.west-2*w,p.south-p.north-2*w,h-.04,"soil");
      // Low hedge volumes block walking through the planted bed, without obstructing the entrance gap.
      const segments=Math.ceil((p.south-p.north)/5),length=(p.south-p.north)/segments;
      for(let j=0;j<segments;j++)createRuntimeBoxCollider(`TeachingCPlanter-${i}-collision-${j}`,this.node,
        new Vec3((p.west+p.east)/2,s.plantTopM/2,p.north+length*(j+.5)),new Vec3(p.east-p.west,s.plantTopM,length));
      const margin=w+.42,nx=Math.ceil((p.east-p.west-2*margin)/.62),nz=Math.ceil((p.south-p.north-2*margin)/.62);
      for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
        const x=p.west+margin+(p.east-p.west-2*margin)*ix/nx,z=p.north+margin+(p.south-p.north-2*margin)*iz/nz;
        const seed=(ix*71+iz*43+i*19)%101,top=s.plantTopM-.055*(seed%5)/4;
        const px=x+Math.sin(seed*13.7)*.09,pz=z+Math.cos(seed*7.3)*.09;
        if(entranceArt&&i<2&&Math.abs(pz-TEACHING_C_ORIGIN.z)<14){
          appendEntranceShrub(entranceFoliage,px,(h+top)/2,pz,.42,(top-h)/2,seed);
          continue;
        }
        this.shrub(foliage[seed%3],px,pz,(h+top)/2,.42,(top-h)/2,seed);
        // Small leaf faces break up the clumps, including their exposed sides.
        for(let j=0;j<12;j++){
          const angle=j*2.399+seed,level=.2+((j*37+seed)%73)/100,a=Math.acos(level),radius=.425*Math.sin(a);
          const cx=px+radius*Math.cos(angle),cz=pz+radius*Math.sin(angle),cy=(h+top)/2+(top-h)*level/2;
          const leaves=foliage[(seed+j)%3],base=leaves.positions.length/3,dx=Math.cos(angle),dz=Math.sin(angle);
          const vertices=[cx-dz*.06,cy,cz+dx*.06,cx+dx*.08,cy+.055,cz+dz*.08,
            cx+dz*.06,cy,cz-dx*.06,cx-dx*.08,cy-.035,cz-dz*.08];
          // Separate back vertices preserve the normals on both sides of each leaf.
          leaves.positions.push(...vertices,...vertices);
          leaves.indices.push(base,base+1,base+2,base,base+2,base+3,base+6,base+5,base+4,base+7,base+6,base+4);
        }
      }
    }
    const curved=createTeachingCCurvedPlanterGeometry();
    this.render("TeachingCPlanter-CurvedWall",curved.planter,"planter",true);
    this.render("TeachingCPlanter-CurvedSoil",curved.soil,"soil",false);
    for(const p of TEACHING_C_CURVED_PLANTERS){
      const angle=(p.start+p.end)/2,r=TEACHING_C_PLANTER_INNER_RADIUS+s.planterWidthM/2,
        [x,z]=teachingCPlanterArcPoint(p.centerZ,angle,r);
      const node=createRuntimeBoxCollider(`TeachingCPlanter-Curve-${p.id}`,this.node,new Vec3(x,s.plantTopM/2,z),
        new Vec3((r+s.planterWidthM/2)*(p.end-p.start)+.015,s.plantTopM,s.planterWidthM+.012));
      node.setRotationFromEuler(0,-angle*180/Math.PI,0);
    }
    for(const {point:[x,z],seed}of TEACHING_C_CURVED_PLANTER_SHRUBS){
      const top=s.plantTopM-.055*(seed%5)/4;
      this.shrub(foliage[seed%3],x,z,(s.planterHeightM+top)/2,.42,(top-s.planterHeightM)/2,seed);
    }
    for(const [i,key]of (["leaf","leafLight","leafDark"] as ColorKey[]).entries())this.render(`TeachingCPlanterFoliage-${i}`,foliage[i],key,true);
    for(const [i,key]of (["leaf","leafLight","leafDark"] as ColorKey[]).entries()){
      if(!entranceFoliage[i].indices.length)continue;
      const first=this.node.children.length;
      this.render(`TeachingCEntranceLeaves-${i}`,entranceFoliage[i],key,true);
      const hex=["#496337","#5d7746","#38522d"][i];
      const material=createRuntimeMaterial({name:`TeachingCEntranceLeaf-${i}`,roughness:.62,color:new Color(
        parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});
      this.entranceMaterials.push(material);
      for(const child of this.node.children.slice(first))child.getComponent(MeshRenderer)!.material=material;
    }
    const crowns:IndexedGeometry[]=Array.from({length:3},()=>({positions:[],indices:[]}));
    for(const [i,tree]of TEACHING_C_PLAZA_TREES.entries()){
      const {x,z,heightM:h}=tree;
      createRuntimeCylinder({name:`TeachingCSapling-${tree.id}-trunk`,parent:this.node,position:new Vec3(x,.57,z),
        diameter:.12,height:1.14,material:this.material("bark")});
      createRuntimeBoxCollider(`TeachingCSapling-${tree.id}-collision`,this.node,new Vec3(x,.57,z),new Vec3(.14,1.14,.14));
      for(let j=0;j<3;j++){
        const a=(i*.73+j*2.094),degrees=a*180/Math.PI;
        createRuntimeCylinder({name:`TeachingCSapling-${tree.id}-branch-${j}`,parent:this.node,
          position:new Vec3(x+.12*Math.cos(a),1.03,z-.12*Math.sin(a)),diameter:.045,height:.43,
          rotation:new Vec3(0,degrees,-35),material:this.material("bark")});
        this.shrub(crowns[(i+j)%3],x+.25*Math.cos(a),z-.25*Math.sin(a),h-.56,.4,.34,i*7+j);
      }
      this.shrub(crowns[i%3],x,z,h-.46,.43,.46,i*17);
    }
    for(const [i,key]of (["leaf","leafLight","leafDark"] as ColorKey[]).entries())this.render(`TeachingCSaplingCrowns-${i}`,crowns[i],key,true);
  }
  private shrub(g:IndexedGeometry,x:number,z:number,y:number,r:number,ry:number,seed:number):void {
    // Dense overlapping, gently irregular leaf clumps, kept entirely inside the planter edge.
    const rings=5,sides=9,base=g.positions.length/3;
    for(let j=0;j<=rings;j++)for(let i=0;i<=sides;i++){
      const a=Math.PI*j/rings,angle=i*2*Math.PI/sides+seed*.13,bulge=1+.07*Math.sin(i*5+j*3+seed);
      g.positions.push(x+r*Math.sin(a)*Math.cos(angle)*bulge,y+ry*Math.cos(a),z+r*Math.sin(a)*Math.sin(angle)*bulge);
    }
    for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
      const a=base+j*(sides+1)+i,b=a+sides+1;g.indices.push(a,a+1,b,a+1,b+1,b);
    }
  }
  private material(key:ColorKey):Material {
    let material=this.materials.get(key);if(material)return material;
    const hex=s.colors[key];material=createRuntimeMaterial({name:`TeachingCLandscape-${key}`,roughness:1,
      color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});
    this.materials.set(key,material);return material;
  }
  private render(name:string,g:IndexedGeometry,key:ColorKey,shadow:boolean):void {
    for(const [i,chunk]of splitIndexedGeometry(g).entries()){
      if(!chunk.indices.length)continue;
      const mesh=utils.createMesh({...chunk,normals:meshNormals({name,...chunk})},undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`${name}-${i}`);this.node.addChild(n);const renderer=n.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.material=this.material(key);
      renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
      renderer.shadowCastingMode=shadow?MeshRenderer.ShadowCastingMode.ON:MeshRenderer.ShadowCastingMode.OFF;
    }
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());this.entranceMaterials.forEach(m=>m.destroy());}
}
