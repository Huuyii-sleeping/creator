import {_decorator, Color, Component, Material, Mesh, MeshCollider, MeshRenderer, Node, utils, Vec3} from "cc";
import {annulusMesh, createRoundCollisionMeshes, meshNormals, ROUND_PLANTER_LAYOUT as layout, ROUND_PLANTER_SPEC as spec, type RoundMesh} from "./CampusRoundPlanterLayout";
import {createRuntimeBox, createRuntimeBoxCollider, createRuntimeCylinder, createRuntimeMaterial} from "./RuntimeAssets";
import {OFFICE_D_GARDEN_ROUND_PAVING} from "./CampusOfficeDGardenLayout";

const {ccclass} = _decorator;
@ccclass("CampusRoundPlanterBuilder")
export class CampusRoundPlanterBuilder extends Component {
  private readonly meshes: Array<{source: RoundMesh; mesh: Mesh}> = [];
  private readonly materials: Material[] = [];

  public buildCollisionWorld(): void {
    const root = new Node("RoundPlanterCollisionWorld"); this.node.addChild(root);
    OFFICE_D_GARDEN_ROUND_PAVING.forEach((b, i) => {
      createRuntimeBoxCollider(`RoundPlanterGroundExtension-${i}`, root, new Vec3((b.west + b.east) / 2, -.09, (b.north + b.south) / 2),
        new Vec3(b.east - b.west, .18, b.south - b.north));
    });
    for (const source of createRoundCollisionMeshes()) {
      const mesh = utils.createMesh({positions: source.positions, indices: source.indices, normals: meshNormals(source)}, undefined, {calculateBounds: true});
      this.meshes.push({source, mesh});
      const n = new Node(source.name); root.addChild(n);
      const collider = n.addComponent(MeshCollider); collider.convex = source.convex ?? false; collider.mesh = mesh;
    }
  }

  // Replace the older solid apron so it cannot draw through the new garden at grade.
  public replaceApronVisual(visual:Node):void {
    const visit=(n:Node):void=>{
      if(n.name==="RoundPlanterGround"){const r=n.getComponent(MeshRenderer);if(r)r.enabled=false;}
      n.children.forEach(visit);
    };
    visit(visual);this.buildApronVisual();
  }
  private buildApronVisual():void {
    const hex=spec.colors.concrete,m=createRuntimeMaterial({name:"RoundFallbackConcrete",roughness:1,
      color:new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16))});
    this.materials.push(m);
    OFFICE_D_GARDEN_ROUND_PAVING.forEach((b,i)=>createRuntimeBox({name:`RoundGardenApron-${i}`,parent:this.node,
      position:new Vec3((b.west+b.east)/2,-.09,(b.north+b.south)/2),size:new Vec3(b.east-b.west,.18,b.south-b.north),
      material:m,castShadow:false}));
  }

  public buildFallback(): void {
    const material = (name: string, color: string, roughness = .85): Material => {
      const m = createRuntimeMaterial({name, color: new Color(parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)), roughness});
      this.materials.push(m); return m;
    };
    const white = material("RoundFallbackTile", spec.colors.tile, .4), stone = material("RoundFallbackStone", spec.colors.stone);
    const green = material("RoundFallbackBamboo", spec.colors.bamboo), concrete = material("RoundFallbackConcrete", spec.colors.concrete);
    for (const {source, mesh} of this.meshes) {
      const n = new Node(source.name + "Visual"); this.node.addChild(n);
      const renderer = n.addComponent(MeshRenderer); renderer.mesh = mesh;
      renderer.material = source.name.includes("Bamboo") ? green : source.name.includes("Stone") || source.name.includes("Pond") ? stone : white;
      renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.ON;
    }
    const source = annulusMesh("RoundFallbackGrass", {x: layout.center.x, z: layout.center.z, rx: spec.radiusM - spec.tileRingWidthM, rz: spec.radiusM - spec.tileRingWidthM},
      {x: layout.pond.x, z: layout.pond.z, rx: spec.pondRadiusXM, rz: spec.pondRadiusZM}, .5, .502);
    const mesh = utils.createMesh({positions: source.positions, indices: source.indices, normals: meshNormals(source)}, undefined, {calculateBounds: true});
    this.meshes.push({source, mesh});
    const grass = new Node(source.name); this.node.addChild(grass);
    const renderer = grass.addComponent(MeshRenderer); renderer.mesh = mesh; renderer.material = material("RoundFallbackGrassMaterial", spec.colors.grass);
    const water = createRuntimeCylinder({name: "RoundFallbackWater", parent: this.node, position: new Vec3(layout.pond.x, spec.pondWaterYM, layout.pond.z),
      diameter: 1, height: 1, material: material("RoundFallbackWaterMaterial", spec.colors.water, .2)});
    water.setScale(spec.pondRadiusXM * 2, .01, spec.pondRadiusZM * 2);
    this.buildApronVisual();
  }

  protected onDestroy(): void {
    this.meshes.forEach(m => m.mesh.destroy()); this.materials.forEach(m => m.destroy());
  }
}
