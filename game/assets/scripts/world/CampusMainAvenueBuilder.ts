import {_decorator, Color, Component, Material, Mesh, MeshCollider, MeshRenderer, Node, utils, Vec3} from "cc";
import {MAIN_AVENUE_BOXES, MAIN_AVENUE_LAYOUT as l, MAIN_AVENUE_SPEC as s, createAvenueBumpMeshes, createAvenueTrunkMeshes, type AvenueMaterial} from "./CampusMainAvenueLayout";
import {meshNormals} from "./CampusRoundPlanterLayout";
import {createRuntimeBox, createRuntimeBoxCollider, createRuntimeMaterial} from "./RuntimeAssets";

const {ccclass} = _decorator;
@ccclass("CampusMainAvenueBuilder")
export class CampusMainAvenueBuilder extends Component {
  private readonly meshes: Mesh[] = [];
  private readonly materials: Material[] = [];
  public buildCollisionWorld(): void {
    const root = new Node("MainAvenueCollisionWorld"); this.node.addChild(root);
    for (const b of MAIN_AVENUE_BOXES.filter(b => b.material !== "soil")) {
      // Long, thin scaled Ammo boxes lose ray/contact precision. Adjacent short pieces keep the same footprint.
      const count=/Ground|Platform/.test(b.name)?Math.ceil(b.size[0]/12):1;
      for(let i=0;i<count;i++)createRuntimeBoxCollider(count===1?b.name:`${b.name}-${i}`,root,
        new Vec3(b.position[0]-b.size[0]/2+b.size[0]*(i+.5)/count,b.position[1],b.position[2]),
        new Vec3(b.size[0]/count,b.size[1],b.size[2]));
    }
    for (const source of [...createAvenueBumpMeshes(), ...createAvenueTrunkMeshes()]) {
      const mesh = utils.createMesh({positions: source.positions, indices: source.indices, normals: meshNormals(source)}, undefined, {calculateBounds: true});
      this.meshes.push(mesh);
      const node = new Node(source.name); root.addChild(node);
      const collider = node.addComponent(MeshCollider); collider.convex = false; collider.mesh = mesh;
    }
  }
  public buildFallback(): void {
    const m = new Map<AvenueMaterial, Material>();
    for (const key of Object.keys(s.colors) as AvenueMaterial[]) {
      const color = s.colors[key];
      const material = createRuntimeMaterial({name: `AvenueFallback-${key}`,
        color: new Color(parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)), roughness: key === "marble" ? .3 : .85});
      this.materials.push(material); m.set(key as AvenueMaterial, material);
    }
    for (const b of MAIN_AVENUE_BOXES) createRuntimeBox({name: b.name + "Visual", parent: this.node,
      position: new Vec3(...b.position), size: new Vec3(...b.size), material: m.get(b.material)!});
    [...createAvenueBumpMeshes(), ...createAvenueTrunkMeshes()].forEach((source, i) => {
      const node = new Node(source.name + "Visual"); this.node.addChild(node);
      const r = node.addComponent(MeshRenderer); r.mesh = this.meshes[i]; r.material = m.get(source.material)!;
    });
    for (const p of l.planters) createRuntimeBox({name: p.id + "FallbackPlanting", parent: this.node,
      position: new Vec3((p.west + p.east) / 2, .18, (p.north + p.south) / 2),
      size: new Vec3(p.east - p.west - .35, .28, p.south - p.north - .35), material: m.get("leaf")!});
  }
  protected onDestroy(): void {this.meshes.forEach(m => m.destroy()); this.materials.forEach(m => m.destroy());}
}
