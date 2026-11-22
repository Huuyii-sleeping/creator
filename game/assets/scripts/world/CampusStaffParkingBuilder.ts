import {createStaffParkingPlantingGeometry} from "./CampusStaffParkingPlantingGeometry";
import {STAFF_PARKING_PLANTING_SPEC,createStaffParkingPlantingCollisions} from "./CampusStaffParkingPlantingLayout";
import {_decorator,Color,Component,Material,Mesh,MeshRenderer,Node,utils,Vec3} from "cc";
import {STAFF_PARKING_BOUNDS as b,STAFF_PARKING_SPEC as s,createStaffParkingCollisions} from "./CampusStaffParkingLayout";
import {createStaffParkingGeometry} from "./CampusStaffParkingGeometry";
import {splitIndexedGeometry} from "./MeshGeometryChunks";
import {meshNormals} from "./CampusRoundPlanterLayout";
import {createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusStaffParkingBuilder")
export class CampusStaffParkingBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    this.node.setPosition(b.west,0,b.north);
    // Reuse the continuous campus paving and its ground collider: no raised slab.
    const colors={...s.colors,...STAFF_PARKING_PLANTING_SPEC.colors};
    const batches=[...Array.from(createStaffParkingGeometry().entries()),...Array.from(createStaffParkingPlantingGeometry().entries())];
    for(const [key,geometry]of batches){
      const hex=colors[key],material=createRuntimeMaterial({name:`StaffParking-${key}`,roughness:key==="metal"||key==="rim"?.55:.85,
        metallic:key==="metal"||key==="rim"?.35:0,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});
      this.materials.push(material);
      for(const [i,chunk]of splitIndexedGeometry(geometry).entries()){
        const mesh=utils.createMesh({...chunk,normals:meshNormals({name:key,...chunk})},undefined,{calculateBounds:true});this.meshes.push(mesh);
        const n=new Node(`StaffParking-${key}-${i}`);this.node.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=material;
        r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;r.shadowCastingMode=key.startsWith("grass")?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
      }
    }
    for(const c of [...createStaffParkingCollisions(),...createStaffParkingPlantingCollisions()])createRuntimeBoxCollider(c.name,this.node,new Vec3(...c.position),new Vec3(...c.size));
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
