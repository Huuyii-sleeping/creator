import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,Node,utils} from "cc";
import {TEACHING_BRIDGE_SPEC} from "./CampusTeachingBridgeLayout";
import {createTeachingBridgeBatches} from "./CampusTeachingBridgeGeometry";
import {createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusTeachingBridgeBuilder")
export class CampusTeachingBridgeBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    for(const batch of createTeachingBridgeBatches()){
      const hex=TEACHING_BRIDGE_SPEC.colors[batch.material as keyof typeof TEACHING_BRIDGE_SPEC.colors],glass=batch.material==="glass";
      const material=createRuntimeMaterial({name:"TeachingBridge-"+batch.material,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),glass?100:255),transparent:glass,roughness:glass?.18:.78});
      this.materials.push(material);const mesh=utils.createMesh(batch,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node("TeachingBridge-"+batch.material);this.node.addChild(n);
      const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=material;r.shadowCastingMode=glass?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
      const c=n.addComponent(MeshCollider);c.mesh=mesh;c.convex=false;
    }
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
