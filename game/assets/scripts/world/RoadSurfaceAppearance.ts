import {_decorator, Color, Component, Material, MeshRenderer, Node} from "cc";
import {CAMPUS_GROUND_COLOR} from "./CampusGroundLayout";
import {createRuntimeMaterial} from "./RuntimeAssets";

const {ccclass} = _decorator;
const roadNodes = new Set([
  "Combined_M_NeutralPaving", "EntranceConcrete", "RoundPlanterGround", "PoolGardenPaving",
  "MainAvenueGround", "MainAvenueCurbs", "DormitoryAccessPaths", "CampusContinuousGround",
  "CanteenEastPaving",
]);
const fallbackMaterials = new Set([
  "M_Paving", "EntranceFallbackConcrete", "RoundFallbackConcrete", "PoolGardenFallback-paving",
  "AvenueFallback-concrete", "AvenueFallback-curb",
]);

@ccclass("RoadSurfaceAppearance")
export class RoadSurfaceAppearance extends Component {
  private material: Material | null = null;

  public apply(root: Node): void {
    if (!this.material) {
      const color = CAMPUS_GROUND_COLOR;
      // One matte base color, without textured normals or specular highlights; retain real light and shadows.
      this.material = createRuntimeMaterial({name:"CampusStableRoadGray", roughness:1, metallic:0, color:new Color(
        parseInt(color.slice(1,3),16), parseInt(color.slice(3,5),16), parseInt(color.slice(5,7),16), 255,
      )});
    }
    const visit = (node: Node): void => {
      const renderer = node.getComponent(MeshRenderer);
      if (renderer && (roadNodes.has(node.name) || renderer.sharedMaterials.some(m => m && fallbackMaterials.has(m.name)))) {
        renderer.material = this.material;
        renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.ON;
      }
      node.children.forEach(visit);
    };
    visit(root);
  }

  protected onDestroy(): void {this.material?.destroy();}
}
