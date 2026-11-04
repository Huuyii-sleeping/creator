export type ParameterSource = "confirmed" | "prototype" | "unknown";

// Align with the approved playground's SouthernRedExtension ground edge.
// This is a scene-layout coordinate, not a surveyed school measurement.
export const CAMPUS_SOUTH_GROUND_M = 34.619451379894045;
export const COURT_NORTH_BOUNDARY_M = -27.5;

// Public mobile box-counterweight specification, not a measurement of the
// user's school. Insets and passage width remain replaceable layout choices.
export const HOOP_SUPPORT_SPEC = {
  sourceUrl: "https://m.bidcenter.com.cn/newsrili-1-83639718.html",
  sourceName: "2019-KJYJ-4193, basketball stand technical parameters 1, 2 and 5",
  baseLengthM: 2.0,
  baseWidthM: 1.0,
  baseHeightM: 0.43,
  armReachM: 1.8,
  frameWidthM: 0.15,
  braceWidthM: 0.04,
  braceDepthM: 0.08,
  boardInsetM: 1.2,
  postFrontInsetM: 0.3,
  centralClearWidthM: 2.0,
  placementSource: "prototype mounting inset; retain a two-metre clear central passage",
} as const;

export function minimumHoopColumnGapM(): number {
  const s = HOOP_SUPPORT_SPEC;
  const rearExtent = s.armReachM - s.boardInsetM + s.baseLengthM - s.postFrontInsetM;
  return Math.round((rearExtent * 2 + s.centralClearWidthM) * 100) / 100;
}

export interface PrototypeParameter<T> {
  value: T;
  source: ParameterSource;
  note?: string;
}

export interface CourtLayoutConfig {
  fullCourtColumns: 2;
  fullCourtRows: 3;
  fullCourtLengthM: PrototypeParameter<number>;
  fullCourtWidthM: PrototypeParameter<number>;
  horizontalGapM: PrototypeParameter<number>;
  rowGapM: PrototypeParameter<number>;
  spareSpaceM: PrototypeParameter<number>;
  northBoundaryM?: PrototypeParameter<number>;
  fenceHeightM: PrototypeParameter<number>;
  fenceThicknessM: PrototypeParameter<number>;
  westEntranceWidthM: PrototypeParameter<number>;
  eastGateWidthM: PrototypeParameter<number>;
  cabinetWidthM: PrototypeParameter<number>;
  cabinetDepthM: PrototypeParameter<number>;
  cabinetHeightM: PrototypeParameter<number>;
}

export type SegmentAxis = "x" | "z";
export type BoundarySide = "north" | "south" | "east" | "west";

export interface Bounds2D {
  west: number;
  east: number;
  north: number;
  south: number;
}

export interface FullCourtPlacement {
  id: string;
  column: number;
  row: number;
  centerX: number;
  centerZ: number;
  westX: number;
  eastX: number;
  northZ: number;
  southZ: number;
}

export interface HoopPlacement {
  id: string;
  courtId: string;
  x: number;
  z: number;
  inwardX: -1 | 1;
}

export interface HoopSupportPlacement {
  hoopId: string;
  postX: number;
  baseX: number;
  z: number;
  frontX: number;
  rearX: number;
  bounds: Bounds2D;
  groundPlane: "outer-paving" | "court-gap";
}

export interface FenceSegmentPlacement {
  id: string;
  side: BoundarySide;
  axis: SegmentAxis;
  centerX: number;
  centerZ: number;
  length: number;
  height: number;
  thickness: number;
}

export interface EntrancePlacement {
  id: "southwest-open-frame" | "northeast-wheeled-gate";
  side: "west" | "east";
  boundaryCoordinate: number;
  center: number;
  width: number;
  min: number;
  max: number;
}

export interface GateLeafPlacement {
  id: "northeast-gate-north-leaf" | "northeast-gate-south-leaf";
  hingeX: number;
  hingeZ: number;
  centerX: number;
  centerZ: number;
  length: number;
  openAngleDeg: 90 | -90;
}

export interface CabinetPlacement {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface SpawnPlacement {
  x: number;
  y: number;
  z: number;
  yawDeg: number;
}

export interface CourtLayoutModel {
  config: CourtLayoutConfig;
  playingBounds: Bounds2D;
  outerBounds: Bounds2D;
  traversableBounds: Bounds2D;
  courtGaps: Bounds2D[];
  fullCourts: FullCourtPlacement[];
  hoops: HoopPlacement[];
  hoopSupportSpec: typeof HOOP_SUPPORT_SPEC;
  hoopSupports: HoopSupportPlacement[];
  fences: FenceSegmentPlacement[];
  entrances: EntrancePlacement[];
  gateLeaves: GateLeafPlacement[];
  cabinet: CabinetPlacement;
  spawn: SpawnPlacement;
}

export const DEFAULT_COURT_LAYOUT: CourtLayoutConfig = {
  fullCourtColumns: 2,
  fullCourtRows: 3,
  fullCourtLengthM: {
    value: 28,
    source: "prototype",
    note: "用于首次试走的标准全场长度，后续按记忆校准。",
  },
  fullCourtWidthM: {
    value: 15,
    source: "prototype",
    note: "用于首次试走的标准全场宽度，后续按记忆校准。",
  },
  horizontalGapM: {
    value: minimumHoopColumnGapM(),
    source: "confirmed",
    note: "用户于2026-10-23授权按大型配重底座适配左右全场间距：两侧底座占地各2.3m，加中央2m净通道，总间距6.6m；非学校实测。",
  },
  rowGapM: {
    value: (CAMPUS_SOUTH_GROUND_M - COURT_NORTH_BOUNDARY_M - 3 * 15) / 4,
    source: "confirmed",
    note: "用户于2026-10-29要求重新分配南北留白及排间距；固定现有边界，将空余长度均分给北留白、两条排间通道和南留白，各约4.28m，非现场实测。",
  },
  spareSpaceM: {
    value: 3,
    source: "prototype",
  },
  northBoundaryM: {
    value: COURT_NORTH_BOUNDARY_M,
    source: "confirmed",
    note: "保留现有北围栏及与水池走廊相接的边界坐标，只在围栏内部重新分配场地。",
  },
  fenceHeightM: {
    value: 4,
    source: "prototype",
  },
  fenceThicknessM: {
    value: 0.16,
    source: "prototype",
  },
  westEntranceWidthM: {
    value: 7,
    source: "prototype",
    note: "用户要求将西南入口右侧相邻一段围网改为开口；暂向北加宽3m，南侧门框保持原位。",
  },
  eastGateWidthM: {
    value: 6,
    source: "prototype",
  },
  cabinetWidthM: {
    value: 6,
    source: "prototype",
  },
  cabinetDepthM: {
    value: 0.9,
    source: "prototype",
  },
  cabinetHeightM: {
    value: 1.7,
    source: "prototype",
  },
};

function splitInterval(
  min: number,
  max: number,
  gapMin: number,
  gapMax: number,
): Array<{ min: number; max: number }> {
  const segments: Array<{ min: number; max: number }> = [];
  if (gapMin > min) {
    segments.push({ min, max: gapMin });
  }
  if (gapMax < max) {
    segments.push({ min: gapMax, max });
  }
  return segments.filter((segment) => segment.max - segment.min > 0.05);
}

export function validateCourtLayout(config: CourtLayoutConfig): string[] {
  const errors: string[] = [];
  const positiveParameters: Array<[string, PrototypeParameter<number>]> = [
    ["fullCourtLengthM", config.fullCourtLengthM],
    ["fullCourtWidthM", config.fullCourtWidthM],
    ["spareSpaceM", config.spareSpaceM],
    ["fenceHeightM", config.fenceHeightM],
    ["fenceThicknessM", config.fenceThicknessM],
    ["westEntranceWidthM", config.westEntranceWidthM],
    ["eastGateWidthM", config.eastGateWidthM],
    ["cabinetWidthM", config.cabinetWidthM],
    ["cabinetDepthM", config.cabinetDepthM],
    ["cabinetHeightM", config.cabinetHeightM],
  ];

  for (const [name, parameter] of positiveParameters) {
    if (!Number.isFinite(parameter.value) || parameter.value <= 0) {
      errors.push(`${name} must be a finite positive number`);
    }
  }

  for (const [name, parameter] of [
    ["horizontalGapM", config.horizontalGapM],
    ["rowGapM", config.rowGapM],
  ] as const) {
    if (!Number.isFinite(parameter.value) || parameter.value < 0) {
      errors.push(`${name} must be a finite non-negative number`);
    }
  }

  if (config.horizontalGapM.value < minimumHoopColumnGapM() - 1e-6) {
    errors.push("horizontalGapM must fit both counterweight bases and the clear central passage");
  }

  const playingDepth = config.fullCourtRows * config.fullCourtWidthM.value;
  if (config.westEntranceWidthM.value >= playingDepth) {
    errors.push(
      "westEntranceWidthM must be smaller than the north-south field span",
    );
  }
  if (config.eastGateWidthM.value >= playingDepth) {
    errors.push(
      "eastGateWidthM must be smaller than the north-south field span",
    );
  }
  if (config.northBoundaryM) {
    if (!Number.isFinite(config.northBoundaryM.value)) {
      errors.push("northBoundaryM must be a finite number");
    } else {
      const depthWithGaps = playingDepth + (config.fullCourtRows - 1) * config.rowGapM.value;
      const south = Math.max(depthWithGaps / 2 + config.spareSpaceM.value, CAMPUS_SOUTH_GROUND_M);
      if (depthWithGaps >= south - config.northBoundaryM.value) {
        errors.push("courts and row gaps must fit inside the anchored north-south boundary");
      }
    }
  }

  return errors;
}

export function createCourtLayout(
  config: CourtLayoutConfig = DEFAULT_COURT_LAYOUT,
): CourtLayoutModel {
  const errors = validateCourtLayout(config);
  if (errors.length > 0) {
    throw new Error(`Invalid court layout: ${errors.join("; ")}`);
  }

  const fullLength = config.fullCourtLengthM.value;
  const fullWidth = config.fullCourtWidthM.value;
  const gap = config.horizontalGapM.value;
  const playingWidth = config.fullCourtColumns * fullLength + (config.fullCourtColumns - 1) * gap;
  const rowGap = config.rowGapM.value;
  const playingDepth = config.fullCourtRows * fullWidth + (config.fullCourtRows - 1) * rowGap;
  const spare = config.spareSpaceM.value;
  const outerNorth = config.northBoundaryM?.value ?? -playingDepth / 2 - spare;
  const outerSouth = Math.max(playingDepth / 2 + spare, CAMPUS_SOUTH_GROUND_M);
  const centerZ = (outerNorth + outerSouth) / 2;

  const playingBounds: Bounds2D = {
    west: -playingWidth / 2,
    east: playingWidth / 2,
    north: centerZ - playingDepth / 2,
    south: centerZ + playingDepth / 2,
  };
  const outerBounds: Bounds2D = {
    west: playingBounds.west - spare,
    east: playingBounds.east + spare,
    north: outerNorth,
    south: outerSouth,
  };

  // Neutral temporary ground supports walking through the two openings.
  // It is not a claim about the unconfirmed surrounding campus.
  const traversableBounds: Bounds2D = {
    west: outerBounds.west - 12,
    east: outerBounds.east + 12,
    north: outerBounds.north - 12,
    south: outerBounds.south,
  };

  const courtGaps: Bounds2D[] = [];
  for (let column = 1; column < config.fullCourtColumns; column += 1) {
    const west = playingBounds.west + column * fullLength + (column - 1) * gap;
    if (gap > 0) {
      courtGaps.push({ west, east: west + gap, north: playingBounds.north, south: playingBounds.south });
    }
  }

  // Split row strips at the column gap to avoid overlapping ground meshes.
  for (let row = 1; row < config.fullCourtRows; row += 1) {
    const north = playingBounds.north + row * fullWidth + (row - 1) * rowGap;
    if (rowGap > 0) {
      for (let column = 0; column < config.fullCourtColumns; column += 1) {
        const west = playingBounds.west + column * (fullLength + gap);
        courtGaps.push({ west, east: west + fullLength, north, south: north + rowGap });
      }
    }
  }

  const fullCourts: FullCourtPlacement[] = [];
  const hoops: HoopPlacement[] = [];
  for (let row = 0; row < config.fullCourtRows; row += 1) {
    const northZ = playingBounds.north + row * (fullWidth + rowGap);
    const southZ = northZ + fullWidth;
    const centerZ = (northZ + southZ) / 2;
    for (let column = 0; column < config.fullCourtColumns; column += 1) {
      const westX = playingBounds.west + column * (fullLength + gap);
      const eastX = westX + fullLength;
      const centerX = (westX + eastX) / 2;
      const id = `court-${row + 1}-${column + 1}`;
      fullCourts.push({
        id,
        column,
        row,
        centerX,
        centerZ,
        westX,
        eastX,
        northZ,
        southZ,
      });
      hoops.push(
        {
          id: `${id}-west-hoop`,
          courtId: id,
          x: westX + HOOP_SUPPORT_SPEC.boardInsetM,
          z: centerZ,
          inwardX: 1,
        },
        {
          id: `${id}-east-hoop`,
          courtId: id,
          x: eastX - HOOP_SUPPORT_SPEC.boardInsetM,
          z: centerZ,
          inwardX: -1,
        },
      );
    }
  }

  const s = HOOP_SUPPORT_SPEC;
  const hoopSupports: HoopSupportPlacement[] = hoops.map(hoop => {
    const postX = hoop.x - hoop.inwardX * s.armReachM;
    const baseX = postX - hoop.inwardX * (s.baseLengthM / 2 - s.postFrontInsetM);
    const bounds = {
      west: baseX - s.baseLengthM / 2,
      east: baseX + s.baseLengthM / 2,
      north: hoop.z - s.baseWidthM / 2,
      south: hoop.z + s.baseWidthM / 2,
    };
    return {
      hoopId: hoop.id, postX, baseX, z: hoop.z, bounds,
      frontX: baseX + hoop.inwardX * s.baseLengthM / 2,
      rearX: baseX - hoop.inwardX * s.baseLengthM / 2,
      groundPlane: bounds.west < playingBounds.west || bounds.east > playingBounds.east
        ? "outer-paving" : "court-gap",
    };
  });

  // Keep the southern jamb fixed; extend the opening north (right when facing west).
  const westEntranceCenter = outerBounds.south - .5 - config.westEntranceWidthM.value / 2;
  const westEntrance: EntrancePlacement = {
    id: "southwest-open-frame",
    side: "west",
    boundaryCoordinate: outerBounds.west,
    center: westEntranceCenter,
    width: config.westEntranceWidthM.value,
    min: westEntranceCenter - config.westEntranceWidthM.value / 2,
    max: westEntranceCenter + config.westEntranceWidthM.value / 2,
  };
  const eastGateCenter = outerBounds.north + config.eastGateWidthM.value / 2;
  const eastEntrance: EntrancePlacement = {
    id: "northeast-wheeled-gate",
    side: "east",
    boundaryCoordinate: outerBounds.east,
    center: eastGateCenter,
    width: config.eastGateWidthM.value,
    min: eastGateCenter - config.eastGateWidthM.value / 2,
    max: eastGateCenter + config.eastGateWidthM.value / 2,
  };

  const fenceHeight = config.fenceHeightM.value;
  const fenceThickness = config.fenceThicknessM.value;
  // The user confirmed fencing on all four sides on 2026-10-22.
  const outerWidth = outerBounds.east - outerBounds.west;
  const fences: FenceSegmentPlacement[] = [
    {
      id: "north-fence",
      side: "north",
      axis: "x",
      centerX: 0,
      centerZ: outerBounds.north,
      length: outerWidth,
      height: fenceHeight,
      thickness: fenceThickness,
    },
    {
      id: "south-fence",
      side: "south",
      axis: "x",
      centerX: 0,
      centerZ: outerBounds.south,
      length: outerWidth,
      height: fenceHeight,
      thickness: fenceThickness,
    },
  ];

  for (const [index, segment] of splitInterval(
    outerBounds.north,
    outerBounds.south,
    westEntrance.min,
    westEntrance.max,
  ).entries()) {
    fences.push({
      id: `west-fence-${index + 1}`,
      side: "west",
      axis: "z",
      centerX: outerBounds.west,
      centerZ: (segment.min + segment.max) / 2,
      length: segment.max - segment.min,
      height: fenceHeight,
      thickness: fenceThickness,
    });
  }

  for (const [index, segment] of splitInterval(
    outerBounds.north,
    outerBounds.south,
    eastEntrance.min,
    eastEntrance.max,
  ).entries()) {
    fences.push({
      id: `east-fence-${index + 1}`,
      side: "east",
      axis: "z",
      centerX: outerBounds.east,
      centerZ: (segment.min + segment.max) / 2,
      length: segment.max - segment.min,
      height: fenceHeight,
      thickness: fenceThickness,
    });
  }

  const leafLength = eastEntrance.width / 2;
  const gateLeaves: GateLeafPlacement[] = [
    {
      id: "northeast-gate-north-leaf",
      hingeX: outerBounds.east,
      hingeZ: eastEntrance.min,
      centerX: outerBounds.east + leafLength / 2,
      centerZ: eastEntrance.min,
      length: leafLength,
      openAngleDeg: 90,
    },
    {
      id: "northeast-gate-south-leaf",
      hingeX: outerBounds.east,
      hingeZ: eastEntrance.max,
      centerX: outerBounds.east + leafLength / 2,
      centerZ: eastEntrance.max,
      length: leafLength,
      openAngleDeg: -90,
    },
  ];

  const cabinet: CabinetPlacement = {
    x: outerBounds.east - config.cabinetWidthM.value / 2 - 1.5,
    z: (playingBounds.north + outerBounds.north) / 2,
    width: config.cabinetWidthM.value,
    depth: config.cabinetDepthM.value,
    height: config.cabinetHeightM.value,
  };

  const spawn: SpawnPlacement = {
    x: outerBounds.west + 1.5,
    y: 1.05,
    z: westEntrance.center,
    yawDeg: 90,
  };

  return {
    config,
    playingBounds,
    outerBounds,
    traversableBounds,
    courtGaps,
    fullCourts,
    hoops,
    hoopSupportSpec: HOOP_SUPPORT_SPEC,
    hoopSupports,
    fences,
    entrances: [westEntrance, eastEntrance],
    gateLeaves,
    cabinet,
    spawn,
  };
}
