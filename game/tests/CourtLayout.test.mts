import assert from "node:assert/strict";
import test from "node:test";

import {
  createCourtLayout,
  DEFAULT_COURT_LAYOUT,
  HOOP_SUPPORT_SPEC,
  minimumHoopColumnGapM,
  validateCourtLayout,
  type FenceSegmentPlacement,
} from "../assets/scripts/world/CourtLayout.ts";

function segmentInterval(segment: FenceSegmentPlacement): [number, number] {
  const center = segment.axis === "x" ? segment.centerX : segment.centerZ;
  return [center - segment.length / 2, center + segment.length / 2];
}

function overlaps(a: [number, number], b: [number, number]): boolean {
  return Math.max(a[0], b[0]) < Math.min(a[1], b[1]) - 1e-6;
}

function near(a: number, b: number): void {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);
}

test("default prototype configuration is valid", () => {
  assert.deepEqual(validateCourtLayout(DEFAULT_COURT_LAYOUT), []);
});

test("layout generates six full courts retain their dimensions with horizontal spacing", () => {
  const layout = createCourtLayout();

  assert.equal(layout.fullCourts.length, 6);
  assert.equal(layout.hoops.length, 12);
  const leftCourts = layout.fullCourts.filter((court) => court.column === 0);
  const rightCourts = layout.fullCourts.filter((court) => court.column === 1);
  for (let row = 0; row < 3; row += 1) {
    near(rightCourts[row].westX - leftCourts[row].eastX, layout.config.horizontalGapM.value);
    assert.equal(leftCourts[row].eastX - leftCourts[row].westX, 28);
    assert.equal(rightCourts[row].eastX - rightCourts[row].westX, 28);
    near(leftCourts[row].centerX, -17.3); near(rightCourts[row].centerX, 17.3);
    near(leftCourts[row].centerZ, rightCourts[row].centerZ);
    if (row > 0) near(leftCourts[row].northZ - leftCourts[row - 1].southZ, layout.config.rowGapM.value);
  }
});

test("all four confirmed sides have fences and both entrances remain open", () => {
  const layout = createCourtLayout();
  const sides = new Set(layout.fences.map((segment) => segment.side));
  assert.deepEqual([...sides].sort(), ["east", "north", "south", "west"]);

  for (const entrance of layout.entrances) {
    const entranceInterval: [number, number] = [entrance.min, entrance.max];
    const sameSideSegments = layout.fences.filter(
      (segment) => segment.side === entrance.side,
    );
    assert.ok(sameSideSegments.length > 0);
    for (const segment of sameSideSegments) {
      assert.equal(overlaps(segmentInterval(segment), entranceInterval), false);
    }
  }
});

test("northeast gate leaves open toward the east outside the boundary", () => {
  const layout = createCourtLayout();
  assert.equal(layout.gateLeaves.length, 2);
  for (const leaf of layout.gateLeaves) {
    assert.ok(leaf.centerX > layout.outerBounds.east);
    assert.ok(leaf.hingeX === layout.outerBounds.east);
  }
  assert.deepEqual(
    layout.gateLeaves.map((leaf) => leaf.openAngleDeg),
    [90, -90],
  );
});

test("cabinet stays in the northern spare strip near the east side", () => {
  const layout = createCourtLayout();
  const cabinet = layout.cabinet;

  assert.ok(cabinet.z < layout.playingBounds.north);
  assert.ok(cabinet.z > layout.outerBounds.north);
  assert.ok(cabinet.x + cabinet.width / 2 <= layout.outerBounds.east);
  assert.ok(cabinet.x > 0);
});

test("spawn point aligns with the southwest opening and starts inside the boundary", () => {
  const layout = createCourtLayout();
  const entrance = layout.entrances.find(
    (item) => item.id === "southwest-open-frame",
  );
  assert.ok(entrance);
  assert.ok(layout.spawn.z >= entrance.min && layout.spawn.z <= entrance.max);
  assert.ok(layout.spawn.x > layout.outerBounds.west);
  assert.ok(layout.spawn.x < layout.playingBounds.west);
});

test("temporary exterior ground supports the fully opened gate and both passages", () => {
  const layout = createCourtLayout();
  for (const leaf of layout.gateLeaves) {
    assert.ok(leaf.hingeX + leaf.length + 0.5 < layout.traversableBounds.east);
    assert.ok(leaf.hingeZ > layout.traversableBounds.north);
    assert.ok(leaf.hingeZ < layout.traversableBounds.south);
  }
  assert.ok(layout.traversableBounds.west < layout.outerBounds.west - 1);
});

test("horizontal spacing moves dependent placements without stretching courts", () => {
  for (const gapM of [minimumHoopColumnGapM(), 8, 10]) {
    const layout = createCourtLayout({
      ...DEFAULT_COURT_LAYOUT,
      horizontalGapM: { value: gapM, source: "prototype" },
    });
    assert.equal(layout.playingBounds.east - layout.playingBounds.west, 56 + gapM);
    near(layout.outerBounds.east - layout.playingBounds.east, 3);
    assert.equal(layout.courtGaps.length, (gapM > 0 ? 1 : 0) + 4);
    for (const court of layout.fullCourts) {
      assert.equal(court.eastX - court.westX, 28);
      assert.equal(court.southZ - court.northZ, 15);
      const hoops = layout.hoops.filter((hoop) => hoop.courtId === court.id);
      assert.deepEqual(hoops.map((hoop) => hoop.x), [court.westX + 1.2, court.eastX - 1.2]);
    }
    near(layout.spawn.x - layout.outerBounds.west, 1.5);
    near(layout.outerBounds.east - layout.cabinet.x - layout.cabinet.width / 2, 1.5);
  }
  for (const invalid of [-0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    for (const key of ["horizontalGapM", "rowGapM"] as const) {
      assert.ok(validateCourtLayout({ ...DEFAULT_COURT_LAYOUT, [key]: { value: invalid, source: "prototype" } }).length > 0);
    }
  }
});

test("north/south padding and row gaps are balanced without stretching courts or moving the boundary", () => {
  const layout = createCourtLayout();
  const width = 56 + layout.config.horizontalGapM.value;
  assert.equal(layout.playingBounds.east - layout.playingBounds.west, width);
  near(layout.outerBounds.north, -27.5); near(layout.outerBounds.south, 34.619451379894045);
  const rows = layout.fullCourts.filter(c => c.column === 0);
  const gaps = [rows[0].northZ - layout.outerBounds.north,
    rows[1].northZ - rows[0].southZ, rows[2].northZ - rows[1].southZ,
    layout.outerBounds.south - rows[2].southZ];
  for (const gap of gaps) near(gap, 4.279862844973511);
  for (const row of rows) near(row.southZ - row.northZ, 15);
  const depth = 45 + gaps[1] + gaps[2];
  near(layout.playingBounds.south - layout.playingBounds.north, depth);
  const courtArea = layout.fullCourts.reduce((area, court) => area + (court.eastX - court.westX) * (court.southZ - court.northZ), 0);
  const gapArea = layout.courtGaps.reduce((area, gap) => area + (gap.east - gap.west) * (gap.south - gap.north), 0);
  assert.ok(Math.abs(courtArea + gapArea - width * depth) < 1e-6);
  for (let i = 0; i < layout.courtGaps.length; i += 1) {
    for (let j = i + 1; j < layout.courtGaps.length; j += 1) {
      const a = layout.courtGaps[i], b = layout.courtGaps[j];
      assert.equal(overlaps([a.west, a.east], [b.west, b.east]) && overlaps([a.north, a.south], [b.north, b.south]), false);
    }
  }
});

test("large counterweight boxes leave a clear central route and stay off each court", () => {
  const layout = createCourtLayout();
  assert.equal(layout.config.horizontalGapM.value, 6.6);
  near(layout.config.rowGapM.value, 4.279862844973511);
  assert.equal(layout.hoopSupports.length, 12);
  for (const support of layout.hoopSupports) {
    assert.ok(support.bounds.west >= layout.outerBounds.west);
    assert.ok(support.bounds.east <= layout.outerBounds.east);
    for (const court of layout.fullCourts) {
      assert.equal(overlaps([support.bounds.west, support.bounds.east], [court.westX, court.eastX])
        && overlaps([support.bounds.north, support.bounds.south], [court.northZ, court.southZ]), false);
    }
  }
  for (const {centerZ: z} of layout.fullCourts.filter(c => c.column === 0)) {
    const pair = layout.hoopSupports.filter(s => s.z === z && s.groundPlane === "court-gap").sort((a,b) => a.baseX - b.baseX);
    assert.equal(pair.length, 2);
    assert.ok(Math.abs(pair[1].bounds.west - pair[0].bounds.east - HOOP_SUPPORT_SPEC.centralClearWidthM) < 1e-6);
  }
  for (const gapM of [0, 2, 6]) {
    assert.throws(() => createCourtLayout({...DEFAULT_COURT_LAYOUT, horizontalGapM: {value: gapM, source: "prototype"}}), /counterweight/);
  }
});
