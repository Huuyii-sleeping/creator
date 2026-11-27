import {_decorator,Color,Component,Material,Mesh,MeshRenderer,Node,utils,Vec3} from "cc";
import {TABLE_TENNIS_SPEC,createTableTennisCollisions} from "./CampusTableTennisLayout";
import {createTableTennisGeometry} from "./CampusTableTennisGeometry";
import {createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusTableTennisBuilder")
export class CampusTableTennisBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    for(const [key,g]of createTableTennisGeometry()){
      const hex=TABLE_TENNIS_SPEC.colors[key],metal=key==='metal'||key==='net';
      const material=createRuntimeMaterial({name:`TableTennis-${key}`,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)),
        metallic:metal?.65:0,roughness:metal?.4:.72});
      this.materials.push(material);
      const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`TableTennis-${key}`);this.node.addChild(n);const renderer=n.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.material=material;
      renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;renderer.shadowCastingMode=MeshRenderer.ShadowCastingMode.ON;
    }
    for(const b of createTableTennisCollisions())createRuntimeBoxCollider(b.name,this.node,new Vec3(...b.position),new Vec3(...b.size));
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
