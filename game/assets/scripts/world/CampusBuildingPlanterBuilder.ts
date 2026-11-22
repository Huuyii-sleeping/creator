import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,Node,utils} from 'cc';
import {BUILDING_PLANTER_SPEC as s,type PlanterBuilding} from './CampusBuildingPlanterLayout';
import {createBuildingPlanterGeometry} from './CampusBuildingPlanterGeometry';
import {createRuntimeMaterial} from './RuntimeAssets';
import {meshNormals} from './CampusRoundPlanterLayout';
import {splitIndexedGeometry} from './MeshGeometryChunks';
const {ccclass}=_decorator;
@ccclass('CampusBuildingPlanterBuilder')
export class CampusBuildingPlanterBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    for(const building of ['A','B','D'] as PlanterBuilding[]){
      const geometry=createBuildingPlanterGeometry(building);
      for(const key of Object.keys(geometry) as Array<keyof typeof geometry>){
        const collision=key==='collision';let material:Material|undefined;
        if(!collision){const hex=s.colors[key];material=createRuntimeMaterial({name:`BuildingPlanter-${building}-${key}`,roughness:1,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});this.materials.push(material);}
        for(const [i,chunk]of splitIndexedGeometry(geometry[key]).entries()){
          const mesh=utils.createMesh({...chunk,normals:meshNormals({name:key,...chunk})},undefined,{calculateBounds:true});this.meshes.push(mesh);
          const n=new Node(`BuildingPlanter-${building}-${key}-${i}`);this.node.addChild(n);
          if(collision){const c=n.addComponent(MeshCollider);c.convex=false;c.mesh=mesh;}
          else{const renderer=n.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.material=material!;renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;renderer.shadowCastingMode=MeshRenderer.ShadowCastingMode.ON;}
        }
      }
    }
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
