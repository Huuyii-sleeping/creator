import {loadTeachingCLighting} from "./CampusTeachingCLightingAssets";
import {_decorator,BoxCollider,Component,EffectAsset,JsonAsset,Material,MeshRenderer,Node,Prefab,resources,instantiate,Texture2D,Vec3,Vec4,warn} from "cc";
const {ccclass}=_decorator;
import {TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";
import {validateFurnitureManifest,furnitureGameplayBoxes,type FurnitureBox} from "./TeachingCClassroomFurnitureData";

/** Loads the approved C/1S08 furniture as one streamed visual and a small set
 * of conservative gameplay boxes. The source building GLB remains untouched. */
@ccclass("CampusTeachingCClassroomFurniture")
export class CampusTeachingCClassroomFurniture extends Component {
  public ready=false;
  public collisionBoxes=0;
  private loaded:Node|null=null;
  private replacement:Node|null=null;
  private materials:Material[]=[];
  public begin():void {
    if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("furniture")==="baseline")return;
    resources.load("art/TeachingCClassroom/ClassroomFurniture/ClassroomFurniture",Prefab,(modelError,prefab)=>{
      if(!this.isValid)return;
      if(modelError||!prefab?.validate()){warn("C 1S08 furniture failed to load; keeping original classroom.",modelError);return;}
      resources.load("art/TeachingCClassroom/manifest",JsonAsset,(manifestError,asset)=>{
        if(!this.isValid)return;
        if(manifestError){warn("C 1S08 furniture manifest failed; keeping original classroom.",manifestError);return;}
        let manifest;
        try {manifest=validateFurnitureManifest(asset.json);}
        catch(error){warn("C 1S08 furniture manifest is invalid; keeping original classroom.",error);return;}
        const geometry=this.findNode("BuildingGeometry");
        if(!geometry){warn("C 1S08 furniture parent is missing; keeping original classroom.");return;}
        this.loaded=instantiate(prefab);this.loaded.name="ClassroomFurniture_1S08_v4";const replacement=new Node("ClassroomFurnitureReplacement");this.replacement=replacement;replacement.active=false;geometry.addChild(replacement);replacement.addChild(this.loaded);
        this.configureVisual(this.loaded);
        this.refineMaterials(this.loaded);
        const boxes=furnitureGameplayBoxes(manifest);
        for(let i=0;i<boxes.length;i++)this.addCollision(replacement,boxes[i],i);
        this.hideOriginalBatches(manifest.removedBatches);replacement.active=true;
        this.collisionBoxes=boxes.length;this.ready=true;
      });
    });
  }
  private findNode(name:string):Node|null {
    if(this.node.name===name)return this.node;
    for(const child of this.node.children){const found=this.findIn(child,name);if(found)return found;}
    return null;
  }
  private findIn(node:Node,name:string):Node|null {
    if(node.name===name)return node;
    for(const child of node.children){const found=this.findIn(child,name);if(found)return found;}
    return null;
  }
  private hideOriginalBatches(names:string[]):void {
    const targets=new Set(names);
    const visit=(node:Node):void=>{if(targets.has(node.name.replace(/-physics$/,"")))node.active=false;else node.children.forEach(visit);};
    visit(this.node);
  }
  private configureVisual(root:Node):void {
    const visit=(node:Node):void=>{
      const renderer=node.getComponent(MeshRenderer);
      if(renderer){renderer.shadowCastingMode=MeshRenderer.ShadowCastingMode.ON;renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.ON;}
      node.children.forEach(visit);
    };
    visit(root);
  }
  private refineMaterials(root:Node):void {
    resources.load("art/TeachingCClassroom/FurnitureSurface",EffectAsset,(error,effect)=>{
      if(!this.isValid||!root.isValid)return;
      if(error){warn("C 1S08 furniture surface unavailable; keeping standard PBR.",error);return;}
      const interiorEnabled=typeof window==="undefined"||new URLSearchParams(window.location.search).get("interior")!=="baseline";
      const cache=new Map<Material,Material>();
      for(const renderer of root.getComponentsInChildren(MeshRenderer)){
        const source=renderer.sharedMaterials[0];if(!source)continue;
        let material=cache.get(source);
        if(!material){
          material=new Material();material.name="ClassroomV4-"+source.name;material.initialize({effectAsset:effect,defines:{USE_CONTACT:true}});
          material.setProperty("origin",new Vec4(TEACHING_C_ORIGIN.x,0,TEACHING_C_ORIGIN.z,0));
          material.setProperty("interior",new Vec4(interiorEnabled?1:0,0,0,0));
          material.setProperty("refinement",new Vec4(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("refine")==="baseline"?0:1,0,0,0));
          const scale=source.getProperty("albedoScale");
          if(scale instanceof Vec3)material.setProperty("mainColor",new Vec4(scale.x,scale.y,scale.z,1));
          const texture=source.getProperty("mainTexture");if(texture instanceof Texture2D)material.setProperty("mainTexture",texture);
          material.setProperty("surface",new Vec4(source.name.indexOf("veneer")>=0?1:0,(source.getProperty("roughness") as number)??.75,(source.getProperty("metallic") as number)??0,.3));
          cache.set(source,material);this.materials.push(material);
        }
        renderer.setMaterial(material,0);
      }
      void loadTeachingCLighting().then(lighting=>{
        if(!lighting||!this.isValid)return;
        const enabled=typeof window==="undefined"||new URLSearchParams(window.location.search).get("daylight")!=="baseline";
        for(const material of this.materials){material.setProperty("transferMap",lighting.transfer);material.setProperty("daylight",new Vec4(enabled?1:0,0,0,0));}
      });
      // Building/door finishes belong to CampusTeachingCEntranceAppearance.
      // Keeping ownership there avoids asynchronous resource loads racing to
      // replace the sample room's door materials.
    });
  }
  private addCollision(parent:Node,box:FurnitureBox,index:number):void {
    const node=new Node(`ClassroomFurnitureCollision_${index}`);parent.addChild(node);
    node.setPosition(new Vec3(box.center[0],box.center[1],box.center[2]));
    const collider=node.addComponent(BoxCollider);collider.size=new Vec3(box.size[0],box.size[1],box.size[2]);
  }
  protected onDestroy():void {this.replacement?.destroy();this.materials.forEach(material=>material.destroy());}
}
