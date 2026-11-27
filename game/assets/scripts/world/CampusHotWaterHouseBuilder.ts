import {_decorator,Color,Component,Material,Mesh,MeshRenderer,Node,utils,Vec3} from "cc";
import {HOT_WATER_HOUSE_SPEC as s,HOT_WATER_HOUSE_ORIGIN,HOT_WATER_HOUSE_BOXES} from "./CampusHotWaterHouseLayout";
import {createHotWaterHouseGeometry} from "./CampusHotWaterHouseGeometry";
import {createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusHotWaterHouseBuilder")
export class CampusHotWaterHouseBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    this.node.setPosition(HOT_WATER_HOUSE_ORIGIN.x,0,HOT_WATER_HOUSE_ORIGIN.z);
    for(const [key,g]of createHotWaterHouseGeometry()){
      const hex=s.colors[key],glass=key==='glass';
      const material=createRuntimeMaterial({name:`HotWaterHouse-${key}`,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),glass?100:255),
        transparent:glass,metallic:key==='metal'?.6:0,roughness:glass?.2:key==='metal'?.35:.85});
      this.materials.push(material);
      const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`HotWaterHouse-${key}`);this.node.addChild(n);const renderer=n.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.material=material;
      renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;renderer.shadowCastingMode=glass?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
    }
    for(const b of HOT_WATER_HOUSE_BOXES.filter(b=>b.collision))createRuntimeBoxCollider(b.name,this.node,new Vec3(...b.position),new Vec3(...b.size));
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
