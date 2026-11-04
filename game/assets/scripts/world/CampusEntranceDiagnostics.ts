import {_decorator, Camera, CapsuleCharacterController, Component, find, game, geometry, PhysicsSystem, Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {CampusEntranceBuilder} from "./CampusEntranceBuilder";
import {CAMPUS_ENTRANCE_LAYOUT as e} from "./CampusEntranceLayout";

const {ccclass} = _decorator;
interface Scenario {name: string; start: Vec3; direction: Vec3; distance: number; blocked?: boolean; openVehicle?: boolean;}
interface Result {name: string; passed: boolean; distance?: number; position?: number[];}

// Opt-in QA follows the same pattern as PlaygroundDiagnostics. Normal play
// never attaches this component or exposes its metadata.
@ccclass("CampusEntranceDiagnostics")
export class CampusEntranceDiagnostics extends Component {
  private actor!: CapsuleCharacterController;
  private motor!: PlayerController;
  private entrance!: CampusEntranceBuilder;
  private scenarios: Scenario[] = [];
  private results: Result[] = [];
  private index = -1;
  private elapsed = 0;
  private settle = 0;

  public begin(): void {
    const player = find("PlayerRoot", this.node.scene)!;
    this.actor = player.getComponent(CapsuleCharacterController)!;
    this.motor = player.getComponent(PlayerController)!;
    this.motor.setPaused(false); this.motor.enabled = false;
    this.entrance = find("CampusEntranceRoot", this.node.scene)!.getComponent(CampusEntranceBuilder)!;
    find("Main Camera", this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled = false;
    const vx = (e.vehicle.west + e.vehicle.east) / 2, gz = e.vehicle.z;
    const post = e.collisions.find(c => c.name === "PublicityScreenPost-1")!;
    this.scenarios = [
      {name: "northeast-court-exit", start: new Vec3(32.8, 1, -24.5), direction: new Vec3(1, 0, 0), distance: 8},
      {name: "northeast-exit-to-entrance-arc", start: new Vec3(39, 1, -24.5), direction: new Vec3(1, 0, 0), distance: 12},
      {name: "vehicle-gate-closed-blocks", start: new Vec3(vx, 1, gz + 3.1), direction: new Vec3(0, 0, -1), distance: 5.6, blocked: true},
      {name: "vehicle-east-extension-closed-blocks", start: new Vec3(e.vehicle.east - .8, 1, gz + 3.1), direction: new Vec3(0, 0, -1), distance: 5.6, blocked: true},
      {name: "vehicle-gate-open-passage", start: new Vec3(vx, 1, gz + 3.1), direction: new Vec3(0, 0, -1), distance: 5.6, openVehicle: true},
      {name: "vehicle-east-extension-open-passage", start: new Vec3(e.vehicle.east - .8, 1, gz + 3.1), direction: new Vec3(0, 0, -1), distance: 5.6},
      ...e.lanes.map((lane, i) => ({name: `student-gate-${i + 1}-recognized-passage`, start: new Vec3(lane.x, 1, lane.z + 2.7), direction: new Vec3(0, 0, -1), distance: 8})),
      ...e.lanes.map((lane, i) => ({name: `student-gate-${i + 1}-inside-recognized-passage`, start: new Vec3(lane.x, 1, lane.z - 2.7), direction: new Vec3(0, 0, 1), distance: 8})),
      {name: "guard-gate-junction-blocks-bypass", start: new Vec3(e.guard.west - .1, 1, gz + 3.1), direction: new Vec3(0, 0, -1), distance: 5.6, blocked: true},
      {name: "guard-north-door", start: new Vec3((e.guard.west + e.guard.east) / 2, 1, e.guard.north - 1.5), direction: new Vec3(0, 0, 1), distance: 3.6},
      {name: "publicity-screen-headroom", start: new Vec3(e.screen.x + e.screen.surfaceNormal.x * 3, 1, e.screen.z + e.screen.surfaceNormal.z * 3),
        direction: new Vec3(-e.screen.surfaceNormal.x, 0, -e.screen.surfaceNormal.z), distance: 5.6},
      {name: "publicity-screen-post-blocks", start: new Vec3(post.position[0] + e.screen.surfaceNormal.x * 2.5, 1, post.position[2] + e.screen.surfaceNormal.z * 2.5),
        direction: new Vec3(-e.screen.surfaceNormal.x, 0, -e.screen.surfaceNormal.z), distance: 4.8, blocked: true},
      {name: "school-name-wall-blocks", start: new Vec3((e.boundary.nameWall.main.west + e.boundary.nameWall.main.east) / 2, 1, e.boundary.nameWall.main.south + 2.7),
        direction: new Vec3(0, 0, -1), distance: 5.6, blocked: true},
      {name: "right-boundary-fence-blocks", start: new Vec3((e.boundary.rightFence.west + e.boundary.rightFence.east) / 2, 1, e.boundary.rightFence.z + 2.7),
        direction: new Vec3(0, 0, -1), distance: 5.6, blocked: true},
    ];
    this.scheduleOnce(() => {
      const physics = PhysicsSystem.instance;
      for (const [name, x, z] of [
        ["concrete-ne", 39, -24.5], ["concrete-display", e.screen.x + 3, e.screen.z + 3],
        ["concrete-arc-approach", e.planter.west + 5, -24.5],
        ["concrete-school-gate", vx, gz + 3], ["concrete-guard-interior", (e.guard.west + e.guard.east) / 2, (e.guard.north + e.guard.south) / 2],
        ["concrete-name-wall-outside", (e.boundary.nameWall.main.west + e.boundary.nameWall.main.east) / 2, e.boundary.nameWall.main.south + 3],
        ["concrete-right-fence-outside", (e.boundary.rightFence.west + e.boundary.rightFence.east) / 2, e.boundary.rightFence.z + 3],
      ] as const) {
        const hit = physics.raycastClosest(new geometry.Ray(x, .4, z, 0, -1, 0), 1, .6, false);
        this.results.push({name, passed: hit && Math.abs(physics.raycastClosestResult.hitPoint.y) < .05});
      }
      const panelY = e.spec.screenBottomM + e.spec.screenHeightM / 2;
      const n = e.screen.surfaceNormal;
      const panelHit = physics.raycastClosest(new geometry.Ray(e.screen.x + n.x * 3, panelY, e.screen.z + n.z * 3, -n.x, 0, -n.z), 1, 4, false);
      this.results.push({name: "elevated-screen-panel", passed: panelHit && physics.raycastClosestResult.collider.node.name === "PublicityScreen"});
      this.next();
    }, 1);
  }

  private next(): void {
    this.index++; this.elapsed = 0;
    if (this.index >= this.scenarios.length) {this.finish(); return;}
    const s = this.scenarios[this.index];
    this.actor.centerWorldPosition = s.start; this.actor.node.setWorldPosition(s.start);
    this.settle = s.openVehicle ? 1.5 : .45;
    if (s.openVehicle) {
      game.canvas?.dispatchEvent(new KeyboardEvent("keydown", {key: "e", code: "KeyE", keyCode: 69, bubbles: true}));
      game.canvas?.dispatchEvent(new KeyboardEvent("keyup", {key: "e", code: "KeyE", keyCode: 69, bubbles: true}));
    }
    const camera = find("Main Camera", this.node.scene)!;
    camera.setWorldPosition(s.start.x + 4, s.start.y + 4, s.start.z + 7); camera.lookAt(s.start);
  }

  protected update(dt: number): void {
    if (this.index < 0 || this.index >= this.scenarios.length) return;
    const step = Math.min(dt, .05);
    if (this.settle > 0) {this.settle -= step; this.actor.move(new Vec3(0, -.03, 0)); return;}
    const s = this.scenarios[this.index]; this.elapsed += step;
    this.actor.move(new Vec3(s.direction.x * step * 2, -.015, s.direction.z * step * 2));
    if (this.elapsed * 2 >= s.distance) {
      const p = this.actor.centerWorldPosition;
      const distance = (p.x - s.start.x) * s.direction.x + (p.z - s.start.z) * s.direction.z;
      const passed = s.blocked ? distance < s.distance - 1.5 : distance > s.distance - 1.7;
      this.results.push({name: s.name, passed: passed && p.y > .7 && p.y < 1.3, distance, position: [p.x, p.y, p.z]});
      this.next();
    }
  }

  private finish(): void {
    const metadata = document.createElement("meta"); metadata.name = "campus-entrance-diagnostics";
    metadata.content = JSON.stringify({results: this.results, gates: this.entrance.getGateSnapshot()});
    document.head.appendChild(metadata);
    const view = new URLSearchParams(window.location.search).get("view");
    const playerPosition = view === "screen"
      ? new Vec3(e.screen.x + e.screen.surfaceNormal.x * 3, 1, e.screen.z + e.screen.surfaceNormal.z * 3)
      : new Vec3((e.vehicle.west + e.vehicle.east) / 2, 1, e.vehicle.z + 3.8);
    this.actor.centerWorldPosition = playerPosition; this.actor.node.setWorldPosition(playerPosition);
    const camera = find("Main Camera", this.node.scene)!;
    camera.getComponent(Camera)!.far = 400;
    if (view === "screen") {
      const mid = e.spec.screenBottomM + e.spec.screenHeightM / 2;
      camera.setWorldPosition(e.screen.x + 7, mid + 1, e.screen.z + 12);
      camera.lookAt(new Vec3(e.screen.x, mid / 2, e.screen.z));
    }
    else if (view === "boundary") {
      const mid = (e.boundary.nameWall.main.west + e.ground.east) / 2;
      camera.setWorldPosition(mid, 2.0, 43); camera.lookAt(new Vec3(mid, 1.1, e.vehicle.z));
    }
    else if (view === "front") {camera.setWorldPosition(e.vehicle.east + 1.4, 5, 17); camera.lookAt(new Vec3(e.vehicle.east + .9, 1.5, -1));}
    else {camera.setWorldPosition(e.guard.east + 10.1, 35, 32); camera.lookAt(new Vec3((e.planter.west + e.planter.east) / 2, 0, -5));}
  }
}
