import { _decorator, Camera, CapsuleCharacterController, Component, find, Vec3 } from "cc";
import { PlayerController } from "../player/PlayerController";
import { ThirdPersonCamera } from "../player/ThirdPersonCamera";

const { ccclass } = _decorator;

interface Scenario {
  name: string;
  start: Vec3;
  direction: Vec3;
  distance: number;
  minRise: number;
}

// Opt-in local validation only. Normal play never attaches this component.
@ccclass("PlaygroundDiagnostics")
export class PlaygroundDiagnostics extends Component {
  private actor!: CapsuleCharacterController;
  private motor!: PlayerController;
  private index = -1;
  private elapsed = 0;
  private settle = 0;
  private results: Array<{ name: string; passed: boolean; distance: number; rise: number }> = [];
  private scenarios: Scenario[] = [];

  public begin(): void {
    const player = find("PlayerRoot", this.node.scene)!;
    this.actor = player.getComponent(CapsuleCharacterController)!;
    this.motor = player.getComponent(PlayerController)!;
    this.motor.setPaused(true);
    const camera = find("Main Camera", this.node.scene)!;
    camera.getComponent(ThirdPersonCamera)!.enabled = false;
    this.scenarios = [
      { name: "SW-court-connection", start: new Vec3(-32.8, 1.0, 25), direction: new Vec3(-1, 0, 0), distance: 8, minRise: -0.5 },
      { name: "outer-west-gate", start: new Vec3(-211.66, 1.0, -89.5), direction: new Vec3(0, 0, 1), distance: 5, minRise: -0.5 },
      { name: "inner-west-portal", start: new Vec3(-151.42167, 1.0, -95), direction: new Vec3(0, 0, 1), distance: 8, minRise: -0.5 },
      { name: "inner-east-portal", start: new Vec3(-104.08833, 1.0, -95), direction: new Vec3(0, 0, 1), distance: 8, minRise: -0.5 },
      { name: "outer-east-gate", start: new Vec3(-43.82, 1.0, -89.5), direction: new Vec3(0, 0, 1), distance: 5, minRise: -0.5 },
      { name: "stand-access-A", start: new Vec3(-197.005, 1.0, -94), direction: new Vec3(0, 0, 1), distance: 11.5, minRise: 4.2 },
      { name: "stand-aisle-B", start: new Vec3(-195.505, 5.5, -83), direction: new Vec3(0, 0, -1), distance: 9.7, minRise: 4.0 },
      { name: "training-west-ramp", start: new Vec3(-167.4, 1.0, 28.45), direction: new Vec3(1, 0, 0), distance: 9, minRise: 0.7 },
      { name: "training-east-ramp", start: new Vec3(-87.4, 1.0, 28.45), direction: new Vec3(-1, 0, 0), distance: 9, minRise: 0.7 },
    ];
    this.scheduleOnce(() => this.next(), 1);
  }

  private next(): void {
    this.index += 1;
    this.elapsed = 0;
    this.settle = 0.5;
    if (this.index >= this.scenarios.length) {
      const meta = document.createElement("meta");
      meta.name = "playground-diagnostics";
      meta.content = JSON.stringify(this.results);
      document.head.appendChild(meta);
      const camera = find("Main Camera", this.node.scene)!;
      camera.getComponent(Camera)!.far = 450;
      camera.setWorldPosition(-127, 19, 42);
      camera.lookAt(new Vec3(-127, 4, -67));
      return;
    }
    const s = this.scenarios[this.index];
    this.actor.centerWorldPosition = s.start;
    this.actor.node.setWorldPosition(s.start);
    const camera = find("Main Camera", this.node.scene)!;
    camera.setWorldPosition(s.start.x - 6, s.start.y + 5, s.start.z + 7);
    camera.lookAt(s.start);
  }

  protected update(dt: number): void {
    if (this.index < 0 || this.index >= this.scenarios.length) return;
    if (this.settle > 0) { this.settle -= dt; return; }
    const s = this.scenarios[this.index];
    const step = Math.min(dt, 0.05);
    this.elapsed += step;
    this.actor.move(new Vec3(s.direction.x * step * 2, 0, s.direction.z * step * 2));
    if (this.elapsed * 2 >= s.distance) {
      const p = this.actor.centerWorldPosition;
      const traveled = (p.x - s.start.x) * s.direction.x + (p.z - s.start.z) * s.direction.z;
      const rise = p.y - s.start.y;
      this.results.push({ name: s.name, passed: traveled > s.distance - 1 && rise > s.minRise, distance: traveled, rise });
      this.next();
    }
  }
}
