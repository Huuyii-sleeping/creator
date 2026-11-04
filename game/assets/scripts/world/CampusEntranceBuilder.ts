import {
  _decorator, BoxCollider, Color, Component, EventKeyboard, game, input, Input,
  KeyCode, Material, Node, Quat, sys, Vec3,
} from "cc";
import { PlayerController } from "../player/PlayerController";
import { CAMPUS_ENTRANCE_LAYOUT as layout, ENTRANCE_SPEC as spec } from "./CampusEntranceLayout";
import { updateStudentGate, vehicleGateGeometry, studentBarrierGeometry, type StudentGateState } from "./EntranceGateState";
import { createRuntimeBox, createRuntimeBoxCollider, createRuntimeCylinder, createRuntimeMaterial } from "./RuntimeAssets";

const { ccclass } = _decorator;
interface PanePair {
  left: Node; right: Node; state: StudentGateState; led: Material; lit: boolean;
  slides: Array<{node: Node; side: number; segment: number}>;
}
interface GateBeam {node: Node; section: number; reversed: boolean; z: number; width: number;}

@ccclass("CampusEntranceBuilder")
export class CampusEntranceBuilder extends Component {
  private actor: Node | null = null;
  private motor: PlayerController | null = null;
  private panes: PanePair[] = [];
  private vehicleProgress = 0;
  private vehicleOpen = false;
  private vehicleCollider: Node | null = null;
  private vehicleBeams: GateBeam[] = [];
  private vehicleFrames: Node[] = [];
  private vehicleHinges: Array<{node: Node; section: number; z: number}> = [];
  private vehicleHead: Node | null = null;
  private vehicleIndicator: Material | null = null;
  private vehicleIndicatorOpen = false;
  private hint: HTMLDivElement | null = null;
  private held = false;
  private materials: Material[] = [];
  private readonly onBlur = (): void => {this.held = false;};

  public buildCollisionWorld(): void {
    const root = new Node("EntranceCollisionWorld"); this.node.addChild(root);
    for (const c of layout.collisions) {
      const collider = createRuntimeBoxCollider(c.name, root, new Vec3(...c.position), new Vec3(...c.size));
      collider.setRotationFromEuler(...c.rotation);
    }
    this.buildLiveGates();
  }

  public bindPlayer(player: Node): void {
    this.actor = player; this.motor = player.getComponent(PlayerController);
    if (sys.isBrowser && game.canvas?.parentElement) {
      this.hint = document.createElement("div");
      this.hint.setAttribute("aria-live", "polite");
      Object.assign(this.hint.style, {position: "absolute", left: "50%", bottom: "24px", transform: "translateX(-50%)",
        background: "rgba(250,249,242,.92)", color: "#294f53", padding: "9px 15px", borderRadius: "8px",
        font: "14px/1.5 system-ui,sans-serif", pointerEvents: "none", zIndex: "12", display: "none", whiteSpace: "nowrap"});
      game.canvas.parentElement.appendChild(this.hint);
    }
  }

  public getGateSnapshot() {
    return {vehicleProgress: this.vehicleProgress, vehicleRequestedOpen: this.vehicleOpen,
      students: this.panes.map((p, i) => ({id: layout.lanes[i].id, ...p.state}))};
  }

  public buildFallback(): void {
    const concrete = this.material("EntranceFallbackConcrete", new Color(174, 178, 177), .94);
    const green = this.material("EntranceFallbackGreen", new Color(67, 139, 89), .85);
    const ochre = this.material("EntranceFallbackOchre", new Color(176, 133, 37), .85);
    const black = this.material("EntranceFallbackBlack", new Color(65, 69, 74), .45, .18);
    const tile = this.material("EntranceFallbackBrownTile", new Color(138, 93, 69), .32);
    for (const c of layout.collisions) {
      if (c.name.startsWith("HonorFrame")) continue;
      const material = c.name.startsWith("SchoolName") ? tile : c.name.startsWith("RightBoundary") ? black : c.name.startsWith("Planter") ? green : c.name.startsWith("Gate") || c.name.startsWith("Publicity") ? black : c.name.startsWith("Guard") ? ochre : concrete;
      const obj = createRuntimeBox({name: c.name + "Visual", parent: this.node, position: new Vec3(...c.position), size: new Vec3(...c.size), material});
      obj.setRotationFromEuler(...c.rotation);
    }
  }

  protected onEnable(): void {
    input.on(Input.EventType.KEY_DOWN, this.keyDown, this);
    input.on(Input.EventType.KEY_UP, this.keyUp, this);
    if (sys.isBrowser) window.addEventListener("blur", this.onBlur);
  }
  protected onDisable(): void {
    input.off(Input.EventType.KEY_DOWN, this.keyDown, this);
    input.off(Input.EventType.KEY_UP, this.keyUp, this);
    if (sys.isBrowser) window.removeEventListener("blur", this.onBlur);
  }
  protected onDestroy(): void {
    this.hint?.remove(); this.materials.forEach(m => m.destroy());
  }

  private material(name: string, color: Color, roughness: number, metallic = 0, transparent = false): Material {
    const mat = createRuntimeMaterial({name, color, roughness, metallic, transparent}); this.materials.push(mat); return mat;
  }

  private buildLiveGates(): void {
    const root = new Node("EntranceLiveGates"); this.node.addChild(root);
    const glass = this.material("EntranceTransparentBarrier", new Color(188, 214, 219, 64), .17, 0, true);
    const silver = this.material("VehicleGateMetal", new Color(168, 177, 180), .32, .58);
    for (const [i, lane] of layout.lanes.entries()) {
      const leaf = (name: string): Node => createRuntimeBoxCollider(name, root,
        new Vec3(lane.x, spec.barrierBottomM + spec.barrierHeightM / 2, lane.z),
        new Vec3(spec.pedestrianClearWidthM / 2, spec.barrierHeightM, .05));
      const slides: PanePair["slides"] = [];
      const width = studentBarrierGeometry(0).segmentWidth;
      for (const side of [1, -1]) for (let segment = 0; segment < 2; segment++) {
        const panel = new Node(`StudentSlidingPanel-${i}-${side}-${segment}`); root.addChild(panel);
        createRuntimeBox({name: "TransparentPolycarbonate", parent: panel, position: Vec3.ZERO,
          size: new Vec3(width, spec.barrierHeightM, .014), material: glass, castShadow: false, receiveShadow: false});
        // Thin aluminium edging catches daylight without obscuring the clear panel.
        for (const y of [-1, 1]) createRuntimeBox({name: "BarrierHorizontalEdge", parent: panel,
          position: new Vec3(0, y * spec.barrierHeightM / 2, 0), size: new Vec3(width, .009, .018),
          material: silver, castShadow: false});
        createRuntimeBox({name: "BarrierLeadingEdge", parent: panel,
          position: new Vec3(side * width / 2, 0, 0), size: new Vec3(.009, spec.barrierHeightM, .018),
          material: silver, castShadow: false});
        slides.push({node: panel, side, segment});
      }
      const led = this.material(`FaceRecognitionIndicator-${i}`, new Color(91, 124, 141), .6);
      createRuntimeBox({name: `FaceRecognitionIndicator-${i}`, parent: root,
        position: new Vec3(layout.bodyXs[i], spec.terminalHeightM - .085, lane.z + .574),
        size: new Vec3(.1, .014, .009), material: led, castShadow: false, receiveShadow: false});
      createRuntimeBox({name: `FaceRecognitionInsideIndicator-${i}`, parent: root,
        position: new Vec3(layout.bodyXs[i], spec.terminalHeightM - .085, lane.z + .486),
        size: new Vec3(.1, .014, .009), material: led, castShadow: false, receiveShadow: false});
      this.panes.push({left: leaf(`StudentBarrier-${i}-left`), right: leaf(`StudentBarrier-${i}-right`),
        state: {progress: 0, recognition: 0, hold: 0}, led, lit: false, slides});
      this.updatePanes(i);
    }
    const black = this.material("VehicleGateMotor", new Color(65, 69, 74), .45, .18);
    for (let i = 0; i < spec.vehicleSegments; i++) {
      for (const z of [-.12, .12]) for (const reversed of [false, true]) {
        const node = createRuntimeBox({name: `RetractableGateCrossbar-${i}-${z}-${reversed}`, parent: root,
          position: Vec3.ZERO, size: new Vec3(.033, 1, .033), material: silver});
        this.vehicleBeams.push({node, section: i, reversed, z, width: .033});
      }
      for (const z of [-.145, .145]) {
        const pin = createRuntimeCylinder({name: `AccordionHinge-${i}-${z}`, parent: root,
          position: Vec3.ZERO, diameter: .065, height: .022, rotation: new Vec3(90, 0, 0), material: silver});
        this.vehicleHinges.push({node: pin, section: i, z});
      }
    }
    for (let i = 0; i <= spec.vehicleSegments; i++) {
      const frame = new Node(`AccordionUprightFrame-${i}`); root.addChild(frame);
      for (const z of [-.12, .12]) {
        createRuntimeBox({name: "StainlessUpright", parent: frame, position: new Vec3(0, .825, z),
          size: new Vec3(.034, 1.25, .034), material: silver});
        createRuntimeBox({name: "UprightCap", parent: frame, position: new Vec3(0, 1.465, z),
          size: new Vec3(.05, .035, .05), material: silver});
      }
      for (const y of [.17, 1.44]) createRuntimeBox({name: "TransverseFrameRail", parent: frame,
        position: new Vec3(0, y, 0), size: new Vec3(.045, .04, .3), material: silver});
      // Space the wheel assemblies so the added frames can pack without
      // their tyres overlapping in the west parking pocket.
      if (i % 3 === 0 || i === spec.vehicleSegments) {
        for (const z of [-.16, .16]) {
          createRuntimeCylinder({name: `RetractableGateWheel-${i}-${z}`, parent: frame,
            position: new Vec3(0, .08, z), diameter: .16, height: .055,
            rotation: new Vec3(90, 0, 0), material: black});
          createRuntimeCylinder({name: "WheelHub", parent: frame, position: new Vec3(0, .08, z * 1.2),
            diameter: .06, height: .008, rotation: new Vec3(90, 0, 0), material: silver});
        }
      }
      this.vehicleFrames.push(frame);
    }
    createRuntimeBox({name: "VehicleGateWestAnchor", parent: root,
      position: new Vec3(layout.vehicle.packedWest + .1, .72, layout.vehicle.z), size: new Vec3(.16, 1.3, .22), material: silver});
    this.vehicleHead = new Node("VehicleGateMovingMotorHead"); root.addChild(this.vehicleHead);
    createRuntimeBox({name: "MotorHeadStainlessHousing", parent: this.vehicleHead,
      position: new Vec3(0, .77, 0), size: new Vec3(.26, 1.25, .42), material: silver});
    for (const z of [-.215, .215]) {
      createRuntimeBox({name: "MotorHeadServicePanel", parent: this.vehicleHead,
        position: new Vec3(0, .74, z), size: new Vec3(.21, .92, .014), material: black});
      createRuntimeBox({name: "MotorHeadSilverTrim", parent: this.vehicleHead,
        position: new Vec3(0, 1.23, z), size: new Vec3(.23, .024, .018), material: silver});
    }
    this.vehicleIndicator = this.material("VehicleGateStatusLight", new Color(151, 74, 64), .5);
    createRuntimeBox({name: "MotorHeadStatusLight", parent: this.vehicleHead, position: new Vec3(0, 1.29, .226),
      size: new Vec3(.09, .025, .009), material: this.vehicleIndicator, castShadow: false});
    this.vehicleCollider = createRuntimeBoxCollider("VehicleGateMovingCollision", root,
      new Vec3(0, spec.vehicleHeightM / 2, layout.vehicle.z), new Vec3(1, spec.vehicleHeightM, spec.vehicleDepthM));
    this.updateVehicle();
  }

  private keyDown(event: EventKeyboard): void {
    if (event.keyCode !== KeyCode.KEY_E || this.held) return;
    this.held = true;
    if (!this.actor || this.motor?.isMovementPaused || !this.nearVehicle(this.actor.worldPosition)) return;
    this.vehicleOpen = !this.vehicleOpen;
  }
  private keyUp(event: EventKeyboard): void {if (event.keyCode === KeyCode.KEY_E) this.held = false;}
  private nearVehicle(p: Readonly<Vec3>): boolean {
    return p.y < 2.5 && Math.abs(p.x - (layout.vehicle.west + layout.vehicle.east) / 2) < 4 && Math.abs(p.z - layout.vehicle.z) < 4;
  }

  protected update(deltaTime: number): void {
    if (!this.actor || !this.motor || this.motor.isMovementPaused) {this.held = false; this.setHint(""); return;}
    const p = this.actor.worldPosition, dt = Math.min(Math.max(deltaTime, 0), .05);
    const nearest = layout.lanes.reduce((best, lane, i) => Math.abs(p.x - lane.x) < Math.abs(p.x - layout.lanes[best].x) ? i : best, 0);
    for (const [i, lane] of layout.lanes.entries()) {
      const near = i === nearest && p.y < 2.5 && Math.abs(p.x - lane.x) < spec.pedestrianClearWidthM / 2 + .25 && Math.abs(p.z - lane.z) < 2.5;
      const occupied = p.y < 2.5 && Math.abs(p.x - lane.x) < spec.pedestrianClearWidthM / 2 + .5 && Math.abs(p.z - lane.z) < 1.25;
      const panes = this.panes[i]; panes.state = updateStudentGate(panes.state, dt, near, occupied); this.updatePanes(i);
      const lit = panes.state.hold > 0;
      if (lit !== panes.lit) {panes.lit = lit; panes.led.setProperty("mainColor", lit ? new Color(76, 161, 98) : new Color(91, 124, 141));}
    }
    // Do not close through the character while the live gate is moving.
    const vehicleOccupied = p.y < 2.5 && p.x > layout.vehicle.west - .5 && p.x < layout.vehicle.east + .5 && Math.abs(p.z - layout.vehicle.z) < .9;
    const open = this.vehicleOpen || (vehicleOccupied && this.vehicleProgress > 0);
    const progress = Math.min(1, Math.max(0, this.vehicleProgress + (open ? dt / 1.2 : -dt / 1.2)));
    if (Math.abs(progress - this.vehicleProgress) > 1e-7) {this.vehicleProgress = progress; this.updateVehicle();}
    const lane = layout.lanes[nearest];
    if (p.y < 2.5 && Math.abs(p.x - lane.x) < .8 && Math.abs(p.z - lane.z) < 2.7) {
      this.setHint(this.panes[nearest].state.progress > .9 ? "识别成功 · 请通过闸机" : "刷脸识别中…");
    } else if (this.nearVehicle(p)) {
      this.setHint(vehicleOccupied && !this.vehicleOpen && this.vehicleProgress > 0 ? "通道有人 · 离开后关闭" : this.vehicleOpen ? "E 关闭车辆门" : "E 打开车辆门");
    } else this.setHint("");
  }

  private updatePanes(index: number): void {
    const lane = layout.lanes[index], pair = this.panes[index];
    const geometry = studentBarrierGeometry(pair.state.progress);
    for (const slide of pair.slides) {
      const edge = slide.side > 0 ? lane.west : lane.east;
      slide.node.setPosition(edge + slide.side * geometry.centers[slide.segment],
        spec.barrierBottomM + spec.barrierHeightM / 2, lane.z + (slide.segment - .5) * .026);
    }
    const width = Math.max(.001, geometry.exposedWidth);
    pair.left.setPosition(lane.west + width / 2, spec.barrierBottomM + spec.barrierHeightM / 2, lane.z);
    pair.right.setPosition(lane.east - width / 2, spec.barrierBottomM + spec.barrierHeightM / 2, lane.z);
    for (const node of [pair.left, pair.right]) {
      node.setScale(width, spec.barrierHeightM, .035);
      const collider = node.getComponent(BoxCollider)!;
      if (collider.enabled !== (pair.state.progress < .99)) collider.enabled = pair.state.progress < .99;
    }
  }

  private updateVehicle(): void {
    const geometry = vehicleGateGeometry(this.vehicleProgress), {span, pitch, bottom, top} = geometry;
    const origin = layout.vehicle.packedWest;
    for (const beam of this.vehicleBeams) {
      const ax = origin + span * beam.section / spec.vehicleSegments, bx = origin + span * (beam.section + 1) / spec.vehicleSegments;
      const ay = beam.reversed ? top : bottom, by = beam.reversed ? bottom : top;
      const direction = new Vec3(bx - ax, by - ay, 0), length = direction.length(); direction.normalize();
      const rotation = new Quat(); Quat.rotationTo(rotation, Vec3.UNIT_Y, direction);
      beam.node.setPosition((ax + bx) / 2, (ay + by) / 2, layout.vehicle.z + beam.z);
      beam.node.setScale(beam.width, length, beam.width); beam.node.setRotation(rotation);
    }
    this.vehicleFrames.forEach((frame, i) => frame.setPosition(origin + pitch * i, 0, layout.vehicle.z));
    this.vehicleHinges.forEach(hinge => hinge.node.setPosition(origin + pitch * (hinge.section + .5), (bottom + top) / 2, layout.vehicle.z + hinge.z));
    this.vehicleHead?.setPosition(origin + span - .13, 0, layout.vehicle.z);
    const indicatorOpen = this.vehicleProgress > .99;
    if (indicatorOpen !== this.vehicleIndicatorOpen) {
      this.vehicleIndicatorOpen = indicatorOpen;
      this.vehicleIndicator?.setProperty("mainColor", indicatorOpen ? new Color(76, 161, 98) : new Color(151, 74, 64));
    }
    this.vehicleCollider?.setPosition(origin + span / 2, spec.vehicleHeightM / 2, layout.vehicle.z);
    this.vehicleCollider?.setScale(span, spec.vehicleHeightM, spec.vehicleDepthM);
  }

  private setHint(text: string): void {
    if (!this.hint) return;
    if (this.hint.textContent !== text) this.hint.textContent = text;
    this.hint.style.display = text ? "block" : "none";
  }
}
