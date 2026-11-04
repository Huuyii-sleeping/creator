import {_decorator, CapsuleCharacterController, Component, find, geometry, PhysicsSystem, Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {BAMBOO_STEMS, ROUND_PLANTER_LAYOUT as l, ROUND_PLANTER_SPEC as s} from "./CampusRoundPlanterLayout";
import {CAMPUS_ENTRANCE_LAYOUT} from "./CampusEntranceLayout";

const {ccclass} = _decorator;
interface Scenario {name: string; start: Vec3; direction: Vec3; distance: number; blocked?: boolean;}
interface Result {name: string; passed: boolean; distance?: number; position?: number[]; height?: number;}
@ccclass("CampusRoundPlanterDiagnostics")
export class CampusRoundPlanterDiagnostics extends Component {
  private actor!: CapsuleCharacterController;
  private results: Result[] = [];
  private scenarios: Scenario[] = [];
  private index = -1;
  private elapsed = 0;
  private settle = 0;
  public begin(): void {
    const player = find("PlayerRoot", this.node.scene)!;
    this.actor = player.getComponent(CapsuleCharacterController)!;
    const motor = player.getComponent(PlayerController)!; motor.setPaused(false); motor.enabled = false;
    find("Main Camera", this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled = false;
    const offset = s.radiusM + s.tileOuterProjectionM + s.sidePassageWidthM / 2, c = l.center;
    const westEnd = c.z - s.radiusM - .9;
    const approach = [0, Math.PI / 8, Math.PI / 4].map(a => new Vec3(c.x - Math.sin(a) * offset, .98, c.z + Math.cos(a) * offset));
    const approachScenarios = approach.slice(0, -1).map((start, i): Scenario => {
      const delta = Vec3.subtract(new Vec3(), approach[i + 1], start), distance = delta.length();
      return {name: `south-to-west-bypass-${i + 1}`, start, direction: delta.normalize(), distance};
    });
    this.scenarios = [
      {name: "entrance-passage-to-round-planter", start: new Vec3(c.x, .98, 1), direction: new Vec3(0, 0, -1), distance: 1 - (c.z + s.radiusM + 1.9)},
      ...approachScenarios,
      {name: "west-bypass", start: new Vec3(c.x - offset, .98, c.z + s.radiusM * .6), direction: new Vec3(0, 0, -1), distance: c.z + s.radiusM * .6 - westEnd},
      {name: "east-bypass-ground-seam", start: new Vec3(c.x + offset, .98, c.z + s.radiusM + .9), direction: new Vec3(0, 0, -1), distance: c.z + s.radiusM + .9 - westEnd},
      {name: "north-bypass-ground", start: new Vec3(c.x - offset, .98, c.z - offset), direction: new Vec3(1, 0, 0), distance: offset * 2},
      {name: "white-planter-wall-blocks", start: new Vec3(c.x, .98, c.z + s.radiusM + 1.7), direction: new Vec3(0, 0, -1), distance: 5, blocked: true},
    ];
    this.scheduleOnce(() => {
      const physics = PhysicsSystem.instance;
      const heights: Array<[string, number, number, number, number]> = [
        ["extension-ground-west", c.x - offset, c.z - 7, 0, .4],
        ["extension-ground-east", c.x + offset, c.z - 7, 0, .4],
        ["ground-north-east-seam", c.x + offset, CAMPUS_ENTRANCE_LAYOUT.ground.north, 0, .4],
        ["ground-old-east-extension-seam", CAMPUS_ENTRANCE_LAYOUT.ground.east, c.z + s.radiusM - 2, 0, .4],
        ["grass-deck-height", c.x, c.z - 2, s.heightM, .9],
        ["pond-floor-is-recessed", l.pond.x, l.pond.z, s.pondFloorYM, .7],
        ["pond-stone-rim-height", l.pond.x + s.pondRadiusXM + s.pondRimWidthM / 2, l.pond.z, s.heightM + s.pondRimRiseM, 1],
        ["natural-stone-height", l.stone.x, l.stone.z, s.heightM + s.stoneHeightM, 2],
      ];
      for (const [name, x, z, target, start] of heights) {
        const hit = physics.raycastClosest(new geometry.Ray(x, start, z, 0, -1, 0), 1, start + .2, false);
        const height = hit ? physics.raycastClosestResult.hitPoint.y : -99;
        this.results.push({name, passed: hit && Math.abs(height - target) < (name.includes("stone-height") ? .12 : .04), height});
      }
      for (const side of [-1, 1]) {
        const x = side < 0 ? l.extensionGround.west + .01 : l.extensionGround.east - .01;
        const hit = physics.raycastClosest(new geometry.Ray(x, .25, c.z, -side, 0, 0), 1, s.sidePassageWidthM + .2, false);
        const width = hit ? Math.abs(physics.raycastClosestResult.hitPoint.x - x) + .01 - s.tileOuterProjectionM : -1;
        this.results.push({name: `${side < 0 ? "west" : "east"}-passage-gate-width`, passed: hit && Math.abs(width - s.sidePassageWidthM) < .05, distance: width});
        const edgeX = c.x + side * (s.radiusM + s.tileOuterProjectionM + s.sidePassageWidthM - .05);
        const ground = physics.raycastClosest(new geometry.Ray(edgeX, .4, c.z, 0, -1, 0), 1, .6, false);
        const height = ground ? physics.raycastClosestResult.hitPoint.y : -99;
        this.results.push({name: `${side < 0 ? "west" : "east"}-full-width-paved-edge`, passed: ground && Math.abs(height) < .04, height});
      }
      const stem = BAMBOO_STEMS[0];
      const hit = physics.raycastClosest(new geometry.Ray(stem.x + .15, s.heightM + 1, stem.z, -1, 0, 0), 1, .3, false);
      this.results.push({name: "bamboo-stems-have-collision", passed: hit && physics.raycastClosestResult.collider.node.name === "RoundBambooStemCollision"});
      this.next();
    }, 1);
  }
  private next(): void {
    this.index++; this.elapsed = 0; this.settle = .35;
    if (this.index >= this.scenarios.length) {
      const meta = document.createElement("meta"); meta.name = "campus-round-planter-diagnostics";
      meta.content = JSON.stringify({results: this.results}); document.head.appendChild(meta); return;
    }
    const p = this.scenarios[this.index].start;
    this.actor.centerWorldPosition = p; this.actor.node.setWorldPosition(p);
    const camera = find("Main Camera", this.node.scene)!;
    camera.setWorldPosition(p.x + 5, 4.5, p.z + 7); camera.lookAt(p);
  }
  protected update(dt: number): void {
    if (this.index < 0 || this.index >= this.scenarios.length) return;
    const step = Math.min(dt, .05);
    if (this.settle > 0) {this.settle -= step; this.actor.move(new Vec3(0, -.02, 0)); return;}
    this.elapsed += step;
    const s = this.scenarios[this.index], speed = 6;
    this.actor.move(new Vec3(s.direction.x * step * speed, -.015, s.direction.z * step * speed));
    if (this.elapsed * speed < s.distance) return;
    const p = this.actor.centerWorldPosition;
    const distance = (p.x - s.start.x) * s.direction.x + (p.z - s.start.z) * s.direction.z;
    this.results.push({name: s.name, passed: p.y > .7 && p.y < 1.2 && (s.blocked ? distance < s.distance - 1.5 : distance > s.distance - .5), distance, position: [p.x, p.y, p.z]});
    this.next();
  }
}
