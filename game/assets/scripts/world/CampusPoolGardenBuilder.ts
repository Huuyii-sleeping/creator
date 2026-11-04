import {_decorator, Color, Component, Material, Mesh, MeshCollider, MeshRenderer, Node, utils, Vec3} from "cc";
import {createGardenCollisionBoxes, createGardenCollisionMeshes, POOL_GARDEN_BOXES, POOL_GARDEN_LAYOUT as l, POOL_GARDEN_SPEC as s} from "./CampusPoolGardenLayout";
import {meshNormals} from "./CampusRoundPlanterLayout";
import {createRuntimeBox, createRuntimeBoxCollider, createRuntimeCylinder, createRuntimeMaterial} from "./RuntimeAssets";

const {ccclass} = _decorator;
@ccclass("CampusPoolGardenBuilder")
export class CampusPoolGardenBuilder extends Component {
  private readonly meshes: Mesh[] = [];
  private readonly materials: Material[] = [];
  public buildCollisionWorld(): void {
    const root = new Node("PoolGardenCollisionWorld"); this.node.addChild(root);
    for (const b of createGardenCollisionBoxes()) {
      const node = createRuntimeBoxCollider(b.name, root, new Vec3(...b.position), new Vec3(...b.size));
      if (b.rotation) node.setRotationFromEuler(...b.rotation);
    }
    for (const source of createGardenCollisionMeshes()) {
      const mesh = utils.createMesh({positions: source.positions, indices: source.indices, normals: meshNormals(source)}, undefined, {calculateBounds: true});
      this.meshes.push(mesh);
      const node = new Node(source.name); root.addChild(node);
      const collider = node.addComponent(MeshCollider); collider.convex = false; collider.mesh = mesh;
    }
  }
  public buildFallback(): void {
    const materials = new Map<keyof typeof s.colors, Material>();
    for (const key of Object.keys(s.colors) as Array<keyof typeof s.colors>) {
      const color = s.colors[key];
      const m = createRuntimeMaterial({name: `PoolGardenFallback-${key}`, color: new Color(parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)), roughness: key === "water" ? .18 : .8});
      materials.set(key as keyof typeof s.colors, m); this.materials.push(m);
    }
    for (const b of POOL_GARDEN_BOXES) createRuntimeBox({name: b.name + "Visual", parent: this.node, position: new Vec3(...b.position), size: new Vec3(...b.size), material: materials.get(b.material)!, rotationYDeg: b.rotation?.[1]});
    createGardenCollisionMeshes().forEach((source, i) => {
      const node = new Node(source.name + "Visual"); this.node.addChild(node);
      const renderer = node.addComponent(MeshRenderer); renderer.mesh = this.meshes[i];
      renderer.material = materials.get(source.name.includes("Willow") ? "willowBark" : i === 0 ? "grass" : i < 3 ? "basin" : "stone")!;
    });
    const northPath = l.northCrossPath;
    createRuntimeBox({name: "PoolGardenNorthCrossPathVisual", parent: this.node,
      position: new Vec3((northPath.west + northPath.east) / 2, .012, (northPath.north + northPath.south) / 2),
      size: new Vec3(northPath.east - northPath.west, .024, northPath.south - northPath.north), material: materials.get("paving")!});
    for (const path of l.corridorAccessPaths) {
      const [a, b] = path.points, horizontal = a[0] !== b[0];
      createRuntimeBox({name: `PoolGardenCorridorAccess-${path.id}Visual`, parent: this.node,
        position: new Vec3((a[0] + b[0]) / 2, .012, (a[1] + b[1]) / 2),
        size: new Vec3(horizontal ? Math.abs(b[0] - a[0]) : s.pathWidthM, .024,
          horizontal ? s.pathWidthM : Math.abs(b[1] - a[1])), material: materials.get("paving")!});
    }
    const water = createRuntimeCylinder({name: "PoolGardenWater", parent: this.node, position: new Vec3(l.center.x, -s.waterDropM, l.center.z), diameter: 40, height: .008, material: materials.get("water")!});
    water.getComponent(MeshRenderer)!.shadowCastingMode = MeshRenderer.ShadowCastingMode.OFF;
  }
  protected onDestroy(): void {this.meshes.forEach(m => m.destroy()); this.materials.forEach(m => m.destroy());}
}
