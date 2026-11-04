import { _decorator, Color, Component, Material, Node, Quat, Vec3 } from "cc";

import {
  type CourtLayoutModel,
  type FenceSegmentPlacement,
  type HoopPlacement,
  type HoopSupportPlacement,
  type GateLeafPlacement,
  HOOP_SUPPORT_SPEC,
} from "./CourtLayout";
import {
  createRuntimeBox,
  createRuntimeBoxCollider,
  createRuntimeCylinder,
  createRuntimeMaterial,
  createRuntimeSphere,
  createRuntimeTorus,
} from "./RuntimeAssets";

import { PHYSICAL_DIMENSIONS } from "./PhysicalDimensions";

const { ccclass } = _decorator;

interface CourtMaterials {
  paving: Material;
  courtBlue: Material;
  line: Material;
  key: Material;
  structure: Material;
  structureDark: Material;
  fenceWire: Material;
  board: Material;
  orange: Material;
  charcoal: Material;
  net: Material;
  cabinet: Material;
}

@ccclass("CourtBuilder")
export class CourtBuilder extends Component {
  private materials!: CourtMaterials;

  public build(layout: CourtLayoutModel): Node {
    this.materials = this.createMaterials();
    const world = new Node("World");
    this.node.addChild(world);

    this.buildGround(world, layout);
    this.buildMarkings(world, layout);
    this.buildHoops(world, layout);
    this.buildFences(world, layout);
    this.buildEntrances(world, layout);
    this.buildCabinet(world, layout);

    return world;
  }

  public buildCollisionWorld(layout: CourtLayoutModel): Node {
    const collisions = new Node("CollisionWorld");
    this.node.addChild(collisions);

    const outerWidth = layout.outerBounds.east - layout.outerBounds.west;
    const outerDepth = layout.outerBounds.south - layout.outerBounds.north;
    createRuntimeBoxCollider(
      "GroundCollision",
      collisions,
      new Vec3((layout.outerBounds.west + layout.outerBounds.east) / 2, -0.08, (layout.outerBounds.north + layout.outerBounds.south) / 2),
      new Vec3(outerWidth, 0.16, outerDepth),
    );

    createRuntimeBoxCollider(
      "CourtSurfaceCollision",
      collisions,
      new Vec3((layout.playingBounds.west + layout.playingBounds.east) / 2, PHYSICAL_DIMENSIONS.courtSurfaceYM / 2, (layout.playingBounds.north + layout.playingBounds.south) / 2),
      new Vec3(
        layout.playingBounds.east - layout.playingBounds.west,
        PHYSICAL_DIMENSIONS.courtSurfaceYM,
        layout.playingBounds.south - layout.playingBounds.north,
      ),
    );

    createRuntimeBoxCollider(
      "ExteriorGroundCollision",
      collisions,
      new Vec3((layout.traversableBounds.west + layout.traversableBounds.east) / 2, -0.24, (layout.traversableBounds.north + layout.traversableBounds.south) / 2),
      new Vec3(
        layout.traversableBounds.east - layout.traversableBounds.west,
        0.16,
        layout.traversableBounds.south - layout.traversableBounds.north,
      ),
    );

    for (const segment of layout.fences) {
      createRuntimeBoxCollider(
        `${segment.id}-collision`,
        collisions,
        new Vec3(segment.centerX, segment.height / 2, segment.centerZ),
        segment.axis === "x"
          ? new Vec3(segment.length, segment.height, segment.thickness)
          : new Vec3(segment.thickness, segment.height, segment.length),
      );
    }

    const westEntrance = layout.entrances.find(
      (entrance) => entrance.id === "southwest-open-frame",
    );
    if (westEntrance) {
      for (const [index, z] of [
        westEntrance.min,
        westEntrance.max,
      ].entries()) {
        createRuntimeBoxCollider(
          `SouthwestFrameCollision-${index + 1}`,
          collisions,
          new Vec3(layout.outerBounds.west, 3.35 / 2, z),
          new Vec3(0.24, 3.35, 0.24),
        );
      }
    }

    for (const leaf of layout.gateLeaves) {
      createRuntimeBoxCollider(
        `${leaf.id}-collision`,
        collisions,
        new Vec3(leaf.centerX, 2.9 / 2, leaf.centerZ),
        new Vec3(leaf.length, 2.9, 0.16),
      );
    }

    for (const hoop of layout.hoops) {
      const d = PHYSICAL_DIMENSIONS;
      const s = HOOP_SUPPORT_SPEC;
      const support = layout.hoopSupports.find(item => item.hoopId === hoop.id)!;
      const baseX = support.baseX;
      const postX = support.postX;
      const ground = support.groundPlane === "court-gap" ? d.courtSurfaceYM : 0;
      const boardX = hoop.x;
      const boardCenterY = d.courtSurfaceYM + d.backboardBottomHeightM + d.backboardHeightM / 2;
      const postBottom = ground + s.baseHeightM;
      createRuntimeBoxCollider(`${hoop.id}-base-collision`, collisions,
        new Vec3(baseX, ground + s.baseHeightM / 2, hoop.z), new Vec3(s.baseLengthM, s.baseHeightM, s.baseWidthM));
      createRuntimeBoxCollider(`${hoop.id}-post-collision`, collisions,
        new Vec3(postX, (postBottom + boardCenterY) / 2, hoop.z), new Vec3(s.frameWidthM, boardCenterY - postBottom, s.frameWidthM));
      createRuntimeBoxCollider(`${hoop.id}-arm-collision`, collisions,
        new Vec3((postX + boardX) / 2, boardCenterY, hoop.z), new Vec3(Math.abs(boardX - postX), s.frameWidthM, s.frameWidthM));
      createRuntimeBoxCollider(`${hoop.id}-backboard-collision`, collisions,
        new Vec3(boardX, boardCenterY, hoop.z), new Vec3(d.backboardThicknessM, d.backboardHeightM, d.backboardWidthM));
      for (const side of [-1, 1]) {
        this.createSupportBrace(`${hoop.id}-brace-${side}-collision`, collisions,
          new Vec3(support.rearX + hoop.inwardX * 0.1, postBottom, hoop.z + side * 0.35),
          new Vec3(postX, boardCenterY - s.frameWidthM, hoop.z + side * s.frameWidthM / 2), false);
      }
    }

    createRuntimeBoxCollider(
      "NorthBallCabinetCollision",
      collisions,
      new Vec3(
        layout.cabinet.x,
        layout.cabinet.height / 2,
        layout.cabinet.z,
      ),
      new Vec3(
        layout.cabinet.width,
        layout.cabinet.height,
        layout.cabinet.depth,
      ),
    );

    return collisions;
  }

  private createMaterials(): CourtMaterials {
    return {
      paving: createRuntimeMaterial({
        name: "M_Paving",
        color: new Color(170, 173, 173, 255),
        roughness: 0.92,
      }),
      courtBlue: createRuntimeMaterial({
        name: "M_CourtBlue",
        color: new Color(22, 115, 187, 255),
        roughness: 0.78,
      }),
      line: createRuntimeMaterial({
        name: "M_LineWhite",
        color: new Color(244, 244, 234, 255),
        roughness: 0.80,
      }),
      key: createRuntimeMaterial({
        name: "M_KeyCoral",
        color: new Color(215, 47, 52, 255),
        roughness: 0.76,
      }),
      structure: createRuntimeMaterial({
        name: "M_StructureGreen",
        color: new Color(21, 112, 80, 255),
        metallic: 0,
        roughness: 0.36,
      }),
      structureDark: createRuntimeMaterial({
        name: "M_StructureDark",
        color: new Color(9, 67, 52, 255),
        metallic: 0.3,
        roughness: 0.45,
      }),
      fenceWire: createRuntimeMaterial({
        name: "M_FenceWire",
        color: new Color(82, 137, 116, 255),
        metallic: 0,
        roughness: 0.46,
      }),
      board: createRuntimeMaterial({
        name: "M_Backboard",
        color: new Color(207, 232, 238, 148),
        roughness: 0.08,
        transparent: true,
      }),
      orange: createRuntimeMaterial({
        name: "M_BasketballOrange",
        color: new Color(238, 98, 32, 255),
        roughness: 0.68,
      }),
      charcoal: createRuntimeMaterial({
        name: "M_Charcoal",
        color: new Color(32, 42, 47, 255),
        metallic: 0.52,
        roughness: 0.5,
      }),
      net: createRuntimeMaterial({
        name: "M_GreyNet",
        color: new Color(184, 188, 188, 255),
        roughness: 0.8,
      }),
      cabinet: createRuntimeMaterial({
        name: "M_Cabinet",
        color: new Color(40, 61, 69, 255),
        metallic: 0,
        roughness: 0.42,
      }),
    };
  }

  private buildGround(parent: Node, layout: CourtLayoutModel): void {
    const outerWidth = layout.outerBounds.east - layout.outerBounds.west;
    const outerDepth = layout.outerBounds.south - layout.outerBounds.north;

    createRuntimeBox({
      name: "NeutralExterior",
      parent,
      position: new Vec3((layout.traversableBounds.west + layout.traversableBounds.east) / 2, -0.24, (layout.traversableBounds.north + layout.traversableBounds.south) / 2),
      size: new Vec3(
        layout.traversableBounds.east - layout.traversableBounds.west,
        0.16,
        layout.traversableBounds.south - layout.traversableBounds.north,
      ),
      material: this.materials.paving,
      collider: true,
    });
    createRuntimeBox({
      name: "OuterGround",
      parent,
      position: new Vec3((layout.outerBounds.west + layout.outerBounds.east) / 2, -0.08, (layout.outerBounds.north + layout.outerBounds.south) / 2),
      size: new Vec3(outerWidth, 0.16, outerDepth),
      material: this.materials.paving,
      collider: true,
    });
    for (const court of layout.fullCourts) {
      createRuntimeBox({
        name: `CourtSurface-${court.id}`,
        parent,
        position: new Vec3(court.centerX, PHYSICAL_DIMENSIONS.courtSurfaceYM / 2, court.centerZ),
        size: new Vec3(court.eastX - court.westX, PHYSICAL_DIMENSIONS.courtSurfaceYM, court.southZ - court.northZ),
        material: this.materials.courtBlue,
        collider: true,
      });
    }
    for (const [index, gap] of layout.courtGaps.entries()) {
      createRuntimeBox({
        name: `CourtGapGround-${index + 1}`,
        parent,
        position: new Vec3((gap.west + gap.east) / 2, PHYSICAL_DIMENSIONS.courtSurfaceYM / 2, (gap.north + gap.south) / 2),
        size: new Vec3(gap.east - gap.west, PHYSICAL_DIMENSIONS.courtSurfaceYM, gap.south - gap.north),
        material: this.materials.paving,
        collider: true,
      });
    }
  }

  private buildMarkings(parent: Node, layout: CourtLayoutModel): void {
    const markings = new Node("GroundAndMarkings");
    parent.addChild(markings);
    const lineWidth = 0.085;
    for (const court of layout.fullCourts) {
      for (const [index, x] of [court.westX, court.centerX, court.eastX].entries()) {
        createRuntimeBox({
          name: `VerticalLine-${court.id}-${index}`,
          parent: markings,
          position: new Vec3(x, 0.07, court.centerZ),
          size: new Vec3(lineWidth, 0.018, court.southZ - court.northZ),
          material: this.materials.line,
        });
      }
      for (const [index, z] of [court.northZ, court.southZ].entries()) {
        createRuntimeBox({
          name: `HorizontalLine-${court.id}-${index}`,
          parent: markings,
          position: new Vec3(court.centerX, 0.07, z),
          size: new Vec3(court.eastX - court.westX, 0.018, lineWidth),
          material: this.materials.line,
        });
      }
    }

    for (const court of layout.fullCourts) {
      this.buildCircle(
        markings,
        `CenterCircle-${court.id}`,
        court.centerX,
        court.centerZ,
        1.8,
        28,
      );
    }

    for (const hoop of layout.hoops) {
      const baseline = hoop.x - hoop.inwardX * 1.2;
      const keyCenterX = baseline + hoop.inwardX * 3.5;
      const freeThrowX = baseline + hoop.inwardX * 5.8;
      createRuntimeBox({
        name: `Key-${hoop.id}`,
        parent: markings,
        position: new Vec3(keyCenterX, 0.063, hoop.z),
        size: new Vec3(4.6, 0.018, 4.9),
        material: this.materials.key,
      });
      createRuntimeBox({
        name: `KeyBaseline-${hoop.id}`,
        parent: markings,
        position: new Vec3(baseline + hoop.inwardX * 1.2, 0.077, hoop.z),
        size: new Vec3(lineWidth, 0.018, 4.9),
        material: this.materials.line,
      });
      for (const side of [-1, 1]) {
        createRuntimeBox({
          name: `KeySide-${hoop.id}-${side}`,
          parent: markings,
          position: new Vec3(keyCenterX, 0.077, hoop.z + side * 2.45),
          size: new Vec3(4.6, 0.018, lineWidth),
          material: this.materials.line,
        });
      }
      createRuntimeBox({
        name: `FreeThrowLine-${hoop.id}`,
        parent: markings,
        position: new Vec3(freeThrowX, 0.077, hoop.z),
        size: new Vec3(lineWidth, 0.018, 4.9),
        material: this.materials.line,
      });
      this.buildCircle(markings, `FreeThrowCircle-${hoop.id}`, freeThrowX, hoop.z, 1.8, 32);
      const rimX = baseline + hoop.inwardX * 1.88;
      const startDeg = hoop.inwardX > 0 ? -78 : 102;
      this.buildCircle(markings, `ThreePointArc-${hoop.id}`, rimX, hoop.z, 6.75, 40, startDeg, startDeg + 156);
      const cornerX = rimX + hoop.inwardX * 6.75 * Math.cos((78 * Math.PI) / 180);
      for (const side of [-1, 1]) {
        createRuntimeBox({
          name: `ThreePointCorner-${hoop.id}-${side}`,
          parent: markings,
          position: new Vec3((baseline + cornerX) / 2, 0.08, hoop.z + side * 6.75 * Math.sin((78 * Math.PI) / 180)),
          size: new Vec3(Math.abs(cornerX - baseline), 0.018, lineWidth),
          material: this.materials.line,
        });
      }
    }
  }

  private buildCircle(
    parent: Node,
    name: string,
    centerX: number,
    centerZ: number,
    radius: number,
    segmentCount: number,
    startDeg = 0,
    endDeg = 360,
  ): void {
    const group = new Node(name);
    parent.addChild(group);
    const sweep = ((endDeg - startDeg) * Math.PI) / 180;
    const segmentLength = (sweep * radius / segmentCount) * 1.05;
    for (let index = 0; index < segmentCount; index += 1) {
      const angle = (startDeg * Math.PI) / 180 + sweep * (index + 0.5) / segmentCount;
      createRuntimeBox({
        name: `Arc-${index}`,
        parent: group,
        position: new Vec3(
          centerX + Math.cos(angle) * radius,
          0.08,
          centerZ + Math.sin(angle) * radius,
        ),
        size: new Vec3(0.075, 0.018, segmentLength),
        material: this.materials.line,
        rotationYDeg: (-angle * 180) / Math.PI,
      });
    }
  }

  private buildHoops(parent: Node, layout: CourtLayoutModel): void {
    const hoopsRoot = new Node("Hoops");
    parent.addChild(hoopsRoot);
    for (const hoop of layout.hoops) {
      this.buildHoop(hoopsRoot, hoop, layout.hoopSupports.find(item => item.hoopId === hoop.id)!);
    }
  }

  private createSupportBrace(name: string, parent: Node, start: Vec3, end: Vec3, visual: boolean): void {
    const s = HOOP_SUPPORT_SPEC;
    const direction = Vec3.subtract(new Vec3(), end, start);
    const position = Vec3.add(new Vec3(), start, end).multiplyScalar(0.5);
    const size = new Vec3(s.braceWidthM, direction.length(), s.braceDepthM);
    const node = visual
      ? createRuntimeBox({name, parent, position, size, material: this.materials.structure, collider: true})
      : createRuntimeBoxCollider(name, parent, position, size);
    node.setRotation(Quat.rotationTo(new Quat(), Vec3.UP, direction.normalize()));
  }

  private buildHoop(parent: Node, hoop: HoopPlacement, support: HoopSupportPlacement): void {
    const root = new Node(hoop.id);
    parent.addChild(root);
    const d = PHYSICAL_DIMENSIONS;
    const s = HOOP_SUPPORT_SPEC;
    const floor = d.courtSurfaceYM;
    const baseX = support.baseX;
    const postX = support.postX;
    const ground = support.groundPlane === "court-gap" ? floor : 0;
    const boardX = hoop.x;
    const boardBottom = floor + d.backboardBottomHeightM;
    const boardCenter = boardBottom + d.backboardHeightM / 2;
    const boardTop = boardBottom + d.backboardHeightM;
    const boardFace = boardX + hoop.inwardX * d.backboardThicknessM / 2;
    const ringTop = floor + d.ringTopHeightM;
    const ringRadius = (d.ringInsideDiameterM + d.ringTubeDiameterM) / 2;
    const rimX = boardFace + hoop.inwardX * (d.ringInsideToBoardM + d.ringInsideDiameterM / 2);
    const ringCenter = ringTop - d.ringTubeDiameterM / 2;
    createRuntimeBox({name: "BaseFoot", parent: root, position: new Vec3(baseX, ground + s.baseHeightM / 2, hoop.z), size: new Vec3(s.baseLengthM, s.baseHeightM, s.baseWidthM), material: this.materials.structure, collider: true});
    createRuntimeBox({name: "BaseCover", parent: root, position: new Vec3(baseX, ground + s.baseHeightM - 0.00125, hoop.z), size: new Vec3(s.baseLengthM - 0.05, 0.0025, s.baseWidthM - 0.05), material: this.materials.structure});
    const postBottom = ground + s.baseHeightM;
    createRuntimeBox({name: "Post", parent: root, position: new Vec3(postX, (postBottom + boardCenter) / 2, hoop.z), size: new Vec3(s.frameWidthM, boardCenter - postBottom, s.frameWidthM), material: this.materials.structure, collider: true});
    createRuntimeBox({name: "Arm", parent: root, position: new Vec3((postX + boardX) / 2, boardCenter, hoop.z), size: new Vec3(Math.abs(boardX - postX), s.frameWidthM, s.frameWidthM), material: this.materials.structure, collider: true});
    for (const side of [-1, 1]) {
      this.createSupportBrace(`RearBrace-${side}`, root,
        new Vec3(support.rearX + hoop.inwardX * 0.1, postBottom, hoop.z + side * 0.35),
        new Vec3(postX, boardCenter - s.frameWidthM, hoop.z + side * s.frameWidthM / 2), true);
    }
    createRuntimeBox({name: "Backboard", parent: root, position: new Vec3(boardX, boardCenter, hoop.z), size: new Vec3(d.backboardThicknessM, d.backboardHeightM, d.backboardWidthM), material: this.materials.board, collider: true});
    const line = d.boardLineWidthM;
    const halfWidth = d.backboardWidthM / 2;
    const frames: Array<[string, number, number, number, number]> = [
      ["TopFrame", boardTop - line / 2, hoop.z, line, d.backboardWidthM],
      ["BottomFrame", boardBottom + line / 2, hoop.z, line, d.backboardWidthM],
      ["LeftFrame", boardCenter, hoop.z - halfWidth + line / 2, d.backboardHeightM, line],
      ["RightFrame", boardCenter, hoop.z + halfWidth - line / 2, d.backboardHeightM, line],
    ];
    const targetBottom = ringTop - line;
    const targetTop = targetBottom + d.boardTargetHeightM;
    frames.push(
      ["TargetTop", targetTop - line / 2, hoop.z, line, d.boardTargetWidthM],
      ["TargetBottom", ringTop - line / 2, hoop.z, line, d.boardTargetWidthM],
      ["TargetLeft", (targetBottom + targetTop) / 2, hoop.z - d.boardTargetWidthM / 2 + line / 2, d.boardTargetHeightM, line],
      ["TargetRight", (targetBottom + targetTop) / 2, hoop.z + d.boardTargetWidthM / 2 - line / 2, d.boardTargetHeightM, line],
    );
    for (const [name, y, z, height, width] of frames) {
      createRuntimeBox({name, parent: root, position: new Vec3(boardFace + hoop.inwardX * 0.002, y, z), size: new Vec3(0.008, height, width), material: this.materials.line});
    }
    createRuntimeBox({name: "RimMount", parent: root, position: new Vec3((boardFace + rimX - hoop.inwardX * ringRadius) / 2, ringCenter, hoop.z), size: new Vec3(d.ringInsideToBoardM - d.ringTubeDiameterM / 2, 0.035, 0.08), material: this.materials.orange});
    createRuntimeTorus("Rim", root, new Vec3(rimX, ringCenter, hoop.z), ringRadius * 2, this.materials.orange, d.ringTubeDiameterM);
    for (let index = 0; index < 12; index += 1) {
      const angle = Math.PI * 2 * index / 12;
      createRuntimeCylinder({
        name: `NetStrand-${index + 1}`, parent: root,
        position: new Vec3(rimX + Math.cos(angle) * d.ringInsideDiameterM / 2, ringTop - d.ringTubeDiameterM - d.netLengthM / 2, hoop.z + Math.sin(angle) * d.ringInsideDiameterM / 2),
        diameter: 0.006, height: d.netLengthM, material: this.materials.net,
      });
    }
  }

  private buildFences(parent: Node, layout: CourtLayoutModel): void {
    const fencesRoot = new Node("BoundaryFences");
    parent.addChild(fencesRoot);
    for (const segment of layout.fences) {
      this.buildFenceSegment(fencesRoot, segment);
    }
  }

  private buildFenceSegment(
    parent: Node,
    segment: FenceSegmentPlacement,
  ): void {
    this.buildOpenFencePanel(
      parent,
      segment.id,
      segment.axis,
      segment.centerX,
      segment.centerZ,
      segment.length,
      segment.height,
      true,
    );
  }

  private buildOpenFencePanel(
    parent: Node,
    name: string,
    axis: "x" | "z",
    centerX: number,
    centerZ: number,
    length: number,
    height: number,
    collider: boolean,
  ): void {
    const root = new Node(name);
    parent.addChild(root);
    const pointAtOffset = (offset: number): Vec3 =>
      axis === "x"
        ? new Vec3(centerX + offset, height / 2, centerZ)
        : new Vec3(centerX, height / 2, centerZ + offset);
    const railSize = (thickness: number): Vec3 =>
      axis === "x"
        ? new Vec3(length, thickness, 0.055)
        : new Vec3(0.055, thickness, length);

    if (collider) {
      createRuntimeBoxCollider(
        "FenceCollision",
        root,
        new Vec3(centerX, height / 2, centerZ),
        axis === "x"
          ? new Vec3(length, height, 0.16)
          : new Vec3(0.16, height, length),
      );
    }

    const postCount = Math.max(2, Math.ceil(length / 3.1) + 1);
    for (let index = 0; index < postCount; index += 1) {
      const offset =
        -length / 2 + (length * index) / Math.max(postCount - 1, 1);
      createRuntimeCylinder({
        name: `Post-${index + 1}`,
        parent: root,
        position: pointAtOffset(offset),
        diameter: 0.13,
        height,
        material: this.materials.structure,
      });
    }

    for (const [index, y] of [0.22, height / 2, height - 0.12].entries()) {
      createRuntimeBox({
        name: `Rail-${index + 1}`,
        parent: root,
        position: new Vec3(centerX, y, centerZ),
        size: railSize(0.075),
        material: this.materials.structureDark,
      });
    }

    for (let offset = -length / 2 + 0.65; offset < length / 2; offset += 1.3) {
      const position = pointAtOffset(offset);
      createRuntimeBox({
        name: `VerticalWire-${offset.toFixed(2)}`,
        parent: root,
        position,
        size: new Vec3(0.025, height - 0.35, 0.025),
        material: this.materials.fenceWire,
        castShadow: false,
      });
    }

    for (let y = 0.72; y < height - 0.35; y += 0.68) {
      createRuntimeBox({
        name: `HorizontalWire-${y.toFixed(2)}`,
        parent: root,
        position: new Vec3(centerX, y, centerZ),
        size: railSize(0.024),
        material: this.materials.fenceWire,
        castShadow: false,
      });
    }
  }

  private buildEntrances(parent: Node, layout: CourtLayoutModel): void {
    const entranceRoot = new Node("Entrances");
    parent.addChild(entranceRoot);
    const westEntrance = layout.entrances.find(
      (entrance) => entrance.id === "southwest-open-frame",
    )!;
    const westX = layout.outerBounds.west;
    const frameHeight = 3.35;
    for (const [index, z] of [westEntrance.min, westEntrance.max].entries()) {
      createRuntimeCylinder({
        name: `SouthwestFramePost-${index + 1}`,
        parent: entranceRoot,
        position: new Vec3(westX, frameHeight / 2, z),
        diameter: 0.16,
        height: frameHeight,
        material: this.materials.structure,
      });
      createRuntimeBoxCollider(
        `SouthwestFrameCollider-${index + 1}`,
        entranceRoot,
        new Vec3(westX, frameHeight / 2, z),
        new Vec3(0.24, frameHeight, 0.24),
      );
    }


    for (const leaf of layout.gateLeaves) {
      this.buildGateLeaf(entranceRoot, leaf);
    }
  }

  private buildGateLeaf(parent: Node, leaf: GateLeafPlacement): void {
    const bottom = 0.32;
    const top = 2.9;
    createRuntimeCylinder({
      name: `${leaf.id}-fixed-post`,
      parent,
      position: new Vec3(leaf.hingeX, 1.6, leaf.hingeZ),
      diameter: 0.2,
      height: 3.2,
      material: this.materials.structure,
    });
    for (const x of [leaf.hingeX, leaf.hingeX + leaf.length]) {
      createRuntimeBox({
        name: `${leaf.id}-edge-${x}`,
        parent,
        position: new Vec3(x, (top + bottom) / 2, leaf.hingeZ),
        size: new Vec3(0.08, top - bottom, 0.08),
        material: this.materials.structure,
      });
    }
    for (const y of [bottom, top]) {
      createRuntimeBox({
        name: `${leaf.id}-rail-${y}`,
        parent,
        position: new Vec3(leaf.centerX, y, leaf.hingeZ),
        size: new Vec3(leaf.length, 0.08, 0.08),
        material: this.materials.structure,
      });
    }
    for (let index = 1; index < 25; index += 1) {
      createRuntimeBox({
        name: `${leaf.id}-vertical-wire-${index}`,
        parent,
        position: new Vec3(leaf.hingeX + leaf.length * index / 25, (bottom + top) / 2, leaf.hingeZ),
        size: new Vec3(0.012, top - bottom, 0.012),
        material: this.materials.fenceWire,
        castShadow: false,
      });
    }
    for (let index = 1; index < 22; index += 1) {
      createRuntimeBox({
        name: `${leaf.id}-horizontal-wire-${index}`,
        parent,
        position: new Vec3(leaf.centerX, bottom + (top - bottom) * index / 22, leaf.hingeZ),
        size: new Vec3(leaf.length, 0.012, 0.012),
        material: this.materials.fenceWire,
        castShadow: false,
      });
    }
    for (const y of [0.65, 2.5]) {
      createRuntimeCylinder({
        name: `${leaf.id}-hinge-${y}`,
        parent,
        position: new Vec3(leaf.hingeX, y, leaf.hingeZ),
        diameter: 0.2,
        height: 0.18,
        material: this.materials.structureDark,
      });
    }
    createRuntimeBoxCollider(
      `${leaf.id}-collision`,
      parent,
      new Vec3(leaf.centerX, top / 2, leaf.centerZ),
      new Vec3(leaf.length, top, 0.16),
    );
    const wheelX = leaf.hingeX + leaf.length - 0.1;
    createRuntimeBox({
      name: `${leaf.id}-caster-fork`,
      parent,
      position: new Vec3(wheelX, 0.29, leaf.hingeZ),
      size: new Vec3(0.12, 0.15, 0.08),
      material: this.materials.charcoal,
    });
    createRuntimeCylinder({
      name: `${leaf.id}-wheel`,
      parent,
      position: new Vec3(wheelX, 0.16, leaf.hingeZ),
      diameter: 0.32,
      height: 0.1,
      material: this.materials.charcoal,
      rotation: new Vec3(90, 0, 0),
    });
  }

  private buildCabinet(parent: Node, layout: CourtLayoutModel): void {
    const cabinet = layout.cabinet;
    const root = new Node("NorthBallCabinet");
    parent.addChild(root);
    createRuntimeBox({
      name: "CabinetBack",
      parent: root,
      position: new Vec3(cabinet.x, cabinet.height / 2, cabinet.z),
      size: new Vec3(cabinet.width, cabinet.height, cabinet.depth),
      material: this.materials.cabinet,
      collider: true,
    });
    for (const y of [0.35, 0.9, 1.45]) {
      createRuntimeBox({
        name: `Shelf-${y}`,
        parent: root,
        position: new Vec3(cabinet.x, y, cabinet.z + cabinet.depth / 2 + 0.06),
        size: new Vec3(cabinet.width, 0.09, 0.12),
        material: this.materials.charcoal,
      });
    }
    const ballCount = 8;
    for (let index = 0; index < ballCount; index += 1) {
      const x =
        cabinet.x -
        cabinet.width / 2 +
        0.55 +
        (index * (cabinet.width - 1.1)) / (ballCount - 1);
      createRuntimeSphere(
        `DisplayBall-${index + 1}`,
        root,
        new Vec3(x, 0.95 + PHYSICAL_DIMENSIONS.ballCircumferenceM / Math.PI / 2, cabinet.z + cabinet.depth / 2 + 0.18),
        PHYSICAL_DIMENSIONS.ballCircumferenceM / Math.PI / 2,
        this.materials.orange,
      );
    }
  }

}
