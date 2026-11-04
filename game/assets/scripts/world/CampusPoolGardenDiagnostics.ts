import {_decorator, CapsuleCharacterController, Component, find, geometry, PhysicsSystem, Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {createMapDestinations} from "./CampusMapModel";
import {createCourtLayout} from "./CourtLayout";
import {POOL_GARDEN_LAYOUT as l, POOL_GARDEN_SPEC as s} from "./CampusPoolGardenLayout";

const {ccclass} = _decorator;
interface Scenario {name: string; start: Vec3; direction: Vec3; distance: number; blocked?: boolean; seatHeight?: number;}
interface Result {name: string; passed: boolean; distance?: number; height?: number; peakHeight?: number; position?: number[];}
@ccclass("CampusPoolGardenDiagnostics")
export class CampusPoolGardenDiagnostics extends Component {
  private actor!: CapsuleCharacterController;
  private results: Result[] = [];
  private scenarios: Scenario[] = [];
  private index = -1;
  private elapsed = 0;
  private settle = 0;
  private peakHeight = 0;
  public begin(): void {
    const player = find("PlayerRoot", this.node.scene)!;
    this.actor = player.getComponent(CapsuleCharacterController)!;
    const motor = player.getComponent(PlayerController)!; motor.setPaused(false); motor.enabled = false;
    find("Main Camera", this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled = false;
    const c = l.center, co = l.corridor;
    this.scenarios = [
      {name: "east-entry-north-of-stone", start: new Vec3(l.site.east + 2, .98, l.eastEntry.z - 2), direction: new Vec3(-1, 0, 0), distance: 12},
      {name: "east-entry-south-of-stone", start: new Vec3(l.site.east + 2, .98, l.eastEntry.z + 2), direction: new Vec3(-1, 0, 0), distance: 12},
      {name: "entry-stone-blocks", start: new Vec3(l.entryStone.x + 2, .98, l.entryStone.z), direction: new Vec3(-1, 0, 0), distance: 4, blocked: true},
      {name: "pond-railing-blocks", start: new Vec3(c.x, .98, c.z + 23), direction: new Vec3(0, 0, -1), distance: 5, blocked: true},
      {name: "north-middle-access", start: new Vec3(c.x, .98, l.pergola.south - 2), direction: new Vec3(0, 0, 1), distance: 7},
      {name: "north-left-access", start: new Vec3(-24.5, .98, l.pergola.south), direction: new Vec3(0, 0, 1), distance: 19},
      {name: "north-right-access", start: new Vec3(20.5, .98, l.pergola.south), direction: new Vec3(0, 0, 1), distance: 10},
      {name: "south-corridor-full-length", start: new Vec3(co.east - 1, .98, co.z), direction: new Vec3(-1, 0, 0), distance: co.east - co.x - 1},
      {name: "west-corridor-full-length", start: new Vec3(co.x, .98, co.z - .5), direction: new Vec3(0, 0, -1), distance: co.z - co.north + .25},
      ...l.corridorAccessPaths.map((path): Scenario => {
        const [a, b] = path.points, distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return {name: `door-to-pond-${path.id}`, start: new Vec3(a[0], .98, a[1]),
          direction: new Vec3((b[0] - a[0]) / distance, 0, (b[1] - a[1]) / distance), distance};
      }),
      {name: "south-inner-sheet-blocks", start: new Vec3(c.x - 8, .98, co.z), direction: new Vec3(0, 0, -1), distance: 3, blocked: true},
      {name: "south-outer-sheet-blocks", start: new Vec3(c.x - 8, .98, co.z), direction: new Vec3(0, 0, 1), distance: 3, blocked: true},
      {name: "west-inner-sheet-blocks", start: new Vec3(co.x, .98, l.corridorDoors[1].z - 10), direction: new Vec3(1, 0, 0), distance: 3, blocked: true},
      {name: "west-outer-sheet-blocks", start: new Vec3(co.x, .98, l.corridorDoors[1].z - 10), direction: new Vec3(-1, 0, 0), distance: 3, blocked: true},
      {name: "corridor-to-map17", start: new Vec3(co.x, .98, co.north - .75), direction: new Vec3(-1, 0, 0), distance: co.x + 43.823445},
      {name: "map17-return-to-entrance", start: new Vec3(-43.823445, .98, co.north - .75), direction: new Vec3(0, 0, 1), distance: -89.27 - (co.north - .75)},
      {name: "trellis-through-corridor", start: new Vec3(-20, .98, (l.pergola.north + l.pergola.south) / 2), direction: new Vec3(1, 0, 0), distance: 40},
      ...l.willows.map((tree): Scenario => ({name: `willow-trunk-blocks-${tree.id}`, start: new Vec3(tree.x + 2, .98, tree.z), direction: new Vec3(-1, 0, 0), distance: 4, blocked: true})),
      ...l.benches.map((bench): Scenario => {
        const a = bench.yawDeg * Math.PI / 180, across = new Vec3(Math.sin(a), 0, Math.cos(a));
        return {name: `bench-solid-contact-${bench.id}`, start: new Vec3(bench.x + across.x * 1.5, .98, bench.z + across.z * 1.5),
          direction: new Vec3(-across.x, 0, -across.z), distance: 3, seatHeight: s.benchSeatHeightM};
      }),
    ];
    this.scheduleOnce(() => {
      const physics = PhysicsSystem.instance;
      for (const bench of l.benches) {
        const a = bench.yawDeg * Math.PI / 180;
        const hit = physics.raycastClosest(new geometry.Ray(bench.x + Math.sin(a) * .064, 1.5, bench.z + Math.cos(a) * .064, 0, -1, 0), 1, 2, false);
        const height = hit ? physics.raycastClosestResult.hitPoint.y : -99;
        this.results.push({name: `bench-seat-height-${bench.id}`, passed: hit && Math.abs(height - s.benchSeatHeightM) < .02, height});
      }
      for (const tree of l.willows) {
        const hit = physics.raycastClosest(new geometry.Ray(tree.x + 2, 1, tree.z, -1, 0, 0), 1, 3, false);
        this.results.push({name: `willow-trunk-collider-${tree.id}`, passed: hit && physics.raycastClosestResult.collider.node.name === "PoolGardenWillowTrunksCollision"});
      }
      for (const d of createMapDestinations(createCourtLayout()).filter(d => d.group === "水池与走廊")) {
        this.results.push({name: `map-jump-${d.id}`, passed: motor.teleportTo(d.position)});
      }
      for (const [name, x, z, target] of [
        ["pond-real-recess", c.x, c.z, -s.basinDepthM],
        ["ring-level-ground", c.x, c.z + 22, 0],
        ["grass-level-ground", 28, -80, 0],
        ["connector-level-ground", -43.823445, -89.27, 0],
        ["stone-person-height", l.entryStone.x, l.entryStone.z, 1.8],
        ["canopy-height", 0, co.z, 2.9],
      ] as const) {
        const hit = physics.raycastClosest(new geometry.Ray(x, 3.5, z, 0, -1, 0), 1, 6, false);
        const height = hit ? physics.raycastClosestResult.hitPoint.y : -99;
        this.results.push({name, passed: hit && Math.abs(height - target) < .05, height});
      }
      this.next();
    }, 1);
  }
  private next(): void {
    this.index++; this.elapsed = 0; this.settle = .35;
    if (this.index >= this.scenarios.length) {
      const meta = document.createElement("meta"); meta.name = "campus-pool-garden-diagnostics";
      meta.content = JSON.stringify({results: this.results}); document.head.appendChild(meta); return;
    }
    const p = this.scenarios[this.index].start;
    this.peakHeight = p.y;
    this.actor.centerWorldPosition = p; this.actor.node.setWorldPosition(p);
    const camera = find("Main Camera", this.node.scene)!;
    camera.setWorldPosition(p.x + 5, 5, p.z + 7); camera.lookAt(p);
  }
  protected update(dt: number): void {
    if (this.index < 0 || this.index >= this.scenarios.length) return;
    const step = Math.min(dt, .05);
    if (this.settle > 0) {this.settle -= step; this.actor.move(new Vec3(0, -.02, 0)); return;}
    this.elapsed += step;
    const s = this.scenarios[this.index], speed = 7;
    this.actor.move(new Vec3(s.direction.x * step * speed, -.015, s.direction.z * step * speed));
    this.peakHeight = Math.max(this.peakHeight, this.actor.centerWorldPosition.y);
    if (this.elapsed * speed < s.distance) return;
    const p = this.actor.centerWorldPosition;
    const distance = (p.x - s.start.x) * s.direction.x + (p.z - s.start.z) * s.direction.z;
    // Low furniture may be stepped over by the existing capsule motor. It must
    // either stop the capsule or support it near the seat height, never pass through.
    const motionPassed = s.seatHeight !== undefined
      ? distance < 1.5 || this.peakHeight > s.start.y + s.seatHeight - .1
      : s.blocked ? distance < s.distance - 1 : distance > s.distance - .5;
    this.results.push({name: s.name, passed: p.y > .7 && p.y < (s.seatHeight !== undefined ? 1.6 : 1.2) && motionPassed,
      distance, ...(s.seatHeight !== undefined ? {peakHeight: this.peakHeight} : {}), position: [p.x, p.y, p.z]});
    this.next();
  }
}
