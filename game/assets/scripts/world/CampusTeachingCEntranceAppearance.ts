import {loadTeachingCLighting} from "./CampusTeachingCLightingAssets";
import {_decorator,Color,Component,EffectAsset,Material,MeshRenderer,Node,resources,Texture2D,Vec4,warn} from "cc";
import {TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";

const {ccclass}=_decorator;
const ART="art/TeachingCEntrance/";
type SurfaceKey="wall"|"frame"|"slab"|"steps"|"inside"|"floor"|"paving"|"glass"|"door"|"metal"|"wood"|"board";
const surfaces:Record<SurfaceKey,[number,number,number,number]>={
  wall:[0,.94,0,.25],frame:[1,.82,.15,.3],slab:[2,.91,0,.28],steps:[3,.88,0,.28],
  door:[8,.85,.08,.3],wood:[9,.75,0,.3],board:[10,.9,0,.2],metal:[1,.68,.32,.3],inside:[4,.85,0,.25],floor:[5,.66,0,.3],paving:[6,.9,0,.25],glass:[7,.09,.15,.5],
};

/** C building finishes across four floors. Geometry stays intact. */
@ccclass("CampusTeachingCEntranceAppearance")
export class CampusTeachingCEntranceAppearance extends Component {
  private owned:Material[]=[];
  public ready=false;
  public async apply(colors:Record<string,string>):Promise<void> {
    // Keep a switch for same-build visual/performance comparisons.
    if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("art")==="baseline")return;
    try {
      const [effect,facade,detail,interiorMap,lighting]=await Promise.all([
        this.load("EntranceSurface",EffectAsset),this.load("FacadeAlbedo/texture",Texture2D),this.load("MineralDetail/texture",Texture2D),this.load("InteriorSurfaceMasks/texture",Texture2D),loadTeachingCLighting(),
      ]);
      if(!this.isValid)return;
      facade.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
      detail.setWrapMode(Texture2D.WrapMode.REPEAT,Texture2D.WrapMode.REPEAT);
      interiorMap.setWrapMode(Texture2D.WrapMode.REPEAT,Texture2D.WrapMode.REPEAT);
      const interiorEnabled=typeof window==="undefined"||new URLSearchParams(window.location.search).get("interior")!=="baseline";
      const cache=new Map<string,Material>();
      const material=(key:SurfaceKey,original:string):Material=>{
        const id=key+original;let m=cache.get(id);if(m)return m;
        const hex=colors[original]??"#c7c8c0";
        const color=new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),key==="glass"?100:255);
        m=new Material();m.name=`TeachingCEntrance-${id}`;
        m.initialize({effectAsset:effect,technique:key==="glass"?1:0});
        m.setProperty("classroom",new Vec4(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("furniture")==="baseline"?0:1,0,0,0));
        m.setProperty("interior",new Vec4(interiorEnabled?1:0,0,0,0));
          m.setProperty("refinement",new Vec4(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("refine")==="baseline"?0:1,0,0,0));
        m.setProperty("daylight",new Vec4(lighting&&!(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("daylight")==="baseline")?1:0,lighting&&!(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("reflection")==="baseline")?1:0,0,0));
        if(lighting){m.setProperty("transferMap",lighting.transfer);m.setProperty("reflectionMap",lighting.reflection);m.setProperty("reflectionNormalMap",lighting.normal);}
        m.setProperty("interiorMap",interiorMap);m.setProperty("mainColor",color);m.setProperty("surface",new Vec4(...surfaces[key]));
        m.setProperty("origin",new Vec4(TEACHING_C_ORIGIN.x,0,TEACHING_C_ORIGIN.z,0));
        m.setProperty("facadeMap",facade);m.setProperty("detailMap",detail);
        cache.set(id,m);this.owned.push(m);return m;
      };
      const visit=(node:Node):void=>{
        const r=node.getComponent(MeshRenderer);
        if(r&&r.enabled){
          const name=node.name.replace(/-physics$/,"");
          const key=name.split("_").pop()??"";
          let target:SurfaceKey|null=null;
          if(name.startsWith("EntranceSteps_"))target="steps";
          else if(/^Floor_\d+_(wall|frame|slab|inside|floor|glass|metal)$/.test(name))target=key as SurfaceKey;
          else if(/^StairEnclosure_\d+_inside$/.test(name))target="inside";
          else if(/^Door_.*_door$/.test(name))target="door";
          else if(name.startsWith("Door_")&&/^(frame|metal|glass)$/.test(key))target=key==="glass"?"glass":"frame";
          else if(/^(Roof|StairRoof|Foundation)_(inside|slab|wall|floor)$/.test(name))target=key as SurfaceKey;
          else if(name.startsWith("Courtyard_yard")||name.startsWith("TeachingBSiteGround"))target="paving";
          else if(/^ClassroomInterior_/.test(name)){
            // Distant fallback furniture remains cheap, with consistent pigment
            // and a blank board. Streaming replaces these batches nearby.
            if(key==="screenText"){r.enabled=false;}
            else if(key==="board"||key==="screen")target="board";
            else if(key==="wood"||key==="chair")target="wood";
            else if(key==="metal"||key==="frame")target="metal";
          }
          if(target)r.setMaterial(material(target,key),0);
        }
        node.children.forEach(visit);
      };
      visit(this.node);this.ready=true;
    } catch(error) {if(this.isValid)warn("C entrance art failed to load; keeping original materials.",error);}
  }
  private load<T extends EffectAsset|Texture2D>(path:string,type:new()=>T):Promise<T> {
    return new Promise((resolve,reject)=>resources.load(ART+path,type,(error,asset)=>error?reject(error):resolve(asset)));
  }
  protected onDestroy():void {this.owned.forEach(m=>m.destroy());}
}
