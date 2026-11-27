import {_decorator,Color,Component,Material,Mesh,MeshRenderer,Node,utils,Vec3} from "cc";
import {NORTH_EAST_PLANTING_SPEC as s,createNorthEastPlantingCollisions,type NorthEastPlantingMaterial} from "./CampusNorthEastPlantingLayout";
import {createNorthEastPlantingGeometry} from "./CampusNorthEastPlantingGeometry";
import {createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusNorthEastPlantingBuilder")
export class CampusNorthEastPlantingBuilder extends Component {
  private meshes:Mesh[]=[];private materials=new Map<NorthEastPlantingMaterial,Material>();
  public build():void {
    for(const [i,batch]of createNorthEastPlantingGeometry().entries()){
      let material=this.materials.get(batch.material);
      if(!material){const hex=s.colors[batch.material];material=createRuntimeMaterial({name:`NorthEastPlanting-${batch.material}`,roughness:.9,
        color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});this.materials.set(batch.material,material);}
      const mesh=utils.createMesh(batch.mesh,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const node=new Node(`NorthEastPlanting-${batch.material}-${i}`);this.node.addChild(node);
      const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.material=material;renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
      renderer.shadowCastingMode=batch.material==='soil'?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
    }
    for(const c of createNorthEastPlantingCollisions())createRuntimeBoxCollider(c.name,this.node,new Vec3(...c.position),new Vec3(...c.size));
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
