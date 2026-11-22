import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,utils} from "cc";
import {CAMPUS_GROUND_REGIONS,CAMPUS_GROUND_COLOR} from "./CampusGroundLayout";
import {groundSurfaceMeshData,tileGroundRegions} from "./GroundSurfaceGeometry";
import {createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusGroundBuilder")
export class CampusGroundBuilder extends Component {
  private mesh:Mesh|null=null;private material:Material|null=null;
  public build():void{
    this.mesh=utils.createMesh(groundSurfaceMeshData(tileGroundRegions(CAMPUS_GROUND_REGIONS)),undefined,{calculateBounds:true});
    const hex=CAMPUS_GROUND_COLOR;this.material=createRuntimeMaterial({name:"CampusContinuousConcrete",color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)),roughness:.93});
    const r=this.node.addComponent(MeshRenderer);r.mesh=this.mesh;r.material=this.material;r.shadowCastingMode=MeshRenderer.ShadowCastingMode.OFF;
    const c=this.node.addComponent(MeshCollider);c.convex=false;c.mesh=this.mesh;
  }
  protected onDestroy():void{this.mesh?.destroy();this.material?.destroy();}
}
