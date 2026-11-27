import {_decorator,Color,Component,Material,Mesh,MeshCollider,MeshRenderer,Node,utils,Vec3} from "cc";
import {ROCKERY_POND_SPEC as s,ROCKERY_POND_ORIGIN as o,ROCKERY_POND_SHRUB_COLLISIONS} from "./CampusRockeryPondLayout";
import {createRockeryPondGeometry} from "./CampusRockeryPondGeometry";
import {createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
import {CAMPUS_GROUND_COLOR} from "./CampusGroundLayout";
const {ccclass}=_decorator;
@ccclass("CampusRockeryPondBuilder")
export class CampusRockeryPondBuilder extends Component {
  private meshes:Mesh[]=[];private materials:Material[]=[];
  public build():void {
    this.node.setPosition(o.x,0,o.z);
    const data=createRockeryPondGeometry();
    const material=(name:string,hex:string,water=false)=>{
      const m=createRuntimeMaterial({name:`RockeryPond-${name}`,color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)),roughness:water?.2:.9,metallic:water?.1:0});
      this.materials.push(m);return m;
    };
    for(const [key,g]of data.visual){
      const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`RockeryPond-${key}`);this.node.addChild(n);const renderer=n.addComponent(MeshRenderer);
      renderer.mesh=mesh;renderer.material=material(key,s.colors[key],key==='water');
      renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;
      renderer.shadowCastingMode=/water|paving|duckweed/.test(key)?MeshRenderer.ShadowCastingMode.OFF:MeshRenderer.ShadowCastingMode.ON;
    }
    for(const [key,g]of data.collision){
      const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.push(mesh);
      const n=new Node(`RockeryPond-${key}Collision`);this.node.addChild(n);const collider=n.addComponent(MeshCollider);collider.convex=false;collider.mesh=mesh;
      if(key==='DryGround'){
        const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.material=material('CampusGround',CAMPUS_GROUND_COLOR);
        r.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;r.shadowCastingMode=MeshRenderer.ShadowCastingMode.OFF;
      }
    }
    for(const b of ROCKERY_POND_SHRUB_COLLISIONS)createRuntimeBoxCollider(b.name,this.node,new Vec3(...b.position),new Vec3(...b.size));
  }
  protected onDestroy():void {this.meshes.forEach(m=>m.destroy());this.materials.forEach(m=>m.destroy());}
}
