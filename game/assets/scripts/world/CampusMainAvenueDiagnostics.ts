import {_decorator, CapsuleCharacterController, Component, find, geometry, PhysicsSystem, Vec3} from "cc";
import {PlayerController} from "../player/PlayerController";
import {ThirdPersonCamera} from "../player/ThirdPersonCamera";
import {MAIN_AVENUE_LAYOUT as l, MAIN_AVENUE_SPEC as s} from "./CampusMainAvenueLayout";
import {createCourtLayout} from "./CourtLayout";
import {createMapDestinations} from "./CampusMapModel";

const {ccclass} = _decorator;
interface Scenario {name: string; x: number; z: number; dx: number; dz: number; distance: number; blocked?: boolean; floor?: number; startFloor?: number;}
interface Result {name: string; passed: boolean; height?: number; position?: number[]; distance?: number;}
@ccclass("CampusMainAvenueDiagnostics")
export class CampusMainAvenueDiagnostics extends Component {
  private actor!: CapsuleCharacterController;
  private results: Result[] = [];
  private scenarios: Scenario[] = [];
  private index = -1;
  private elapsed = 0;
  private settle = 0;
  private landingSettle = 0;
  public begin(): void {
    const p = find("PlayerRoot", this.node.scene)!;
    this.actor = p.getComponent(CapsuleCharacterController)!;
    const motor = p.getComponent(PlayerController)!; motor.setPaused(false); motor.enabled = false;
    find("Main Camera", this.node.scene)!.getComponent(ThirdPersonCamera)!.enabled = false;
    const length = l.road.east - l.road.west, cx = (l.road.west + l.road.east) / 2;
    this.scenarios = [
      ...[l.road.west+4,l.dormAccessX,l.road.east-4].map((x,i)=>({name:`widened-road-north-south-${i}`,x,z:l.road.north+.5,dx:0,dz:1,distance:s.roadWidthM-1})),
      {name: "road-west-east-over-three-bumps", x: l.road.west + 1, z: l.roadZ, dx: 1, dz: 0, distance: length - 2},
      {name: "road-east-west-over-three-bumps", x: l.road.east - 1, z: l.roadZ - 1.4, dx: -1, dz: 0, distance: length - 2},
      {name: "west-two-steps-up", x: l.corridor.west - .85, z: l.corridorZ, dx: 1, dz: 0, distance: 3, floor: s.platformHeightM},
      // Clear the bottom tread with the entire capsule before measuring the ground-level landing.
      {name: "west-two-steps-down", x: l.corridor.west + 2, z: l.corridorZ, dx: -1, dz: 0, distance: 3.4, startFloor: s.platformHeightM},
      {name: "east-two-steps-up", x: l.corridor.east + .85, z: l.corridorZ, dx: -1, dz: 0, distance: 3, floor: s.platformHeightM},
      {name: "east-two-steps-down", x: l.corridor.east - 2, z: l.corridorZ, dx: 1, dz: 0, distance: 3.4, startFloor: s.platformHeightM},
      {name: "wood-corridor-full-length", x: l.corridor.west + 1, z: l.corridorZ, dx: 1, dz: 0, distance: l.corridor.east-l.corridor.west-2, floor: s.platformHeightM},
      ...l.pines.map(p => ({name: `pine-trunk-${p.id}-blocks`, x: p.x + 2, z: p.z, dx: -1, dz: 0, distance: 4, blocked: true})),
      {name: "rear-stand-ground-connection", x: cx, z: l.ground.south - 1, dx: 0, dz: 1, distance: 1.5},
    ];
    if(new URLSearchParams(window.location.search).get("subset")==="east")this.scenarios=this.scenarios.filter(s=>s.name.startsWith("east-two-steps"));
    this.scheduleOnce(() => {
      const physics = PhysicsSystem.instance;
      const samples: Array<[string, number, number, number]> = [
        ["road-level", cx + 2, l.roadZ, 0], ["ab-crossing-level", l.dormAccessX, l.corridorZ, 0],
        ["platform-level", l.dormAccessX + s.crossingFlatWidthM/2 + 2*s.stepTreadM + .8, l.corridorZ, .3],
        ["west-first-step", l.corridor.west - .48, l.corridorZ, .15],
        ["east-first-step", l.corridor.east - s.stepTreadM/2, l.corridorZ, .15],
        ["marble-seat-level", l.corridor.west + 1, l.corridor.south - .25, .75],
        ...l.bumps.map((b): [string, number, number, number] => [`speed-bump-${b.id}-height`, b.x, b.z, s.speedBumpHeightM]),
        ...l.planters.map((p): [string, number, number, number] => [`planter-${p.id}-height`, (p.west + p.east) / 2, p.north + .07, .15]),
      ];
      for (const [name, x, z, expected] of samples) {
        const hit = physics.raycastClosest(new geometry.Ray(x, 1.5, z, 0, -1, 0), 1, 3, false);
        const height = hit ? physics.raycastClosestResult.hitPoint.y : -99;
        this.results.push({name, passed: hit && Math.abs(height - expected) < .025, height});
      }
      for (const d of createMapDestinations(createCourtLayout()).filter(d => d.group === "主干道与木廊")) {
        this.results.push({name: `jump-${d.id}`, passed: motor.teleportTo(d.position)});
      }
      this.next();
    }, 1);
  }
  private next(): void {
    this.index++; this.elapsed = 0; this.settle = .4; this.landingSettle = .6;
    if (this.index >= this.scenarios.length) {
      const meta = document.createElement("meta"); meta.name = "campus-main-avenue-diagnostics";
      meta.content = JSON.stringify({results: this.results}); document.head.appendChild(meta); return;
    }
    const s = this.scenarios[this.index], p = new Vec3(s.x, .98 + (s.startFloor ?? s.floor ?? 0), s.z);
    this.actor.centerWorldPosition = p; this.actor.node.setWorldPosition(p);
    const camera = find("Main Camera", this.node.scene)!; camera.setWorldPosition(p.x + 4, 4, p.z + 6); camera.lookAt(p);
  }
  protected update(dt: number): void {
    if (this.index < 0 || this.index >= this.scenarios.length) return;
    const step = Math.min(dt, .05), s = this.scenarios[this.index];
    if (this.settle > 0) {this.settle -= step; this.actor.move(new Vec3(0, -.015, 0)); return;}
    if (this.elapsed * 6 < s.distance) {
      this.elapsed += step; this.actor.move(new Vec3(s.dx * step * 6, -.01, s.dz * step * 6)); return;
    }
    // This diagnostic drives the capsule directly; let it land before checking its final floor height.
    if (this.landingSettle > 0) {this.landingSettle -= step; this.actor.move(new Vec3(0, -.025, 0)); return;}
    const p = this.actor.centerWorldPosition, distance = (p.x - s.x) * s.dx + (p.z - s.z) * s.dz;
    this.results.push({name: s.name, passed: Math.abs(p.y - (.92 + (s.floor ?? 0))) < .12 &&
      (s.blocked ? distance < s.distance - 1 : distance > s.distance - .5), distance, position: [p.x, p.y, p.z]});
    this.next();
  }
}
