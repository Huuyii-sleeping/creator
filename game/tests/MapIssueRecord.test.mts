import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {isMapIssueRecord, exportMapIssues, formatMapIssueTitle} = await import("../assets/scripts/world/MapIssueRecord.ts");
const {CAMERA_FOLLOW_TUNING} = await import("../assets/scripts/player/CameraFollowState.ts");
const record = {
  id: "test-issue", category: "位置与布局", note: "检查西南入口的位置", status: "open",
  createdAt: "2026-10-27T04:00:00.000Z", updatedAt: "2026-10-27T04:00:00.000Z", referenceVersion: 30,
  position: {x: -32.8, y: 0.98, z: 25, yawDeg: 90}, view: {yawDeg: 70, pitchDeg: -15}, screenshot: "data:image/jpeg;base64,aGVsbG8=",
} as const;

test("saved issues preserve position, view, screenshot, note and status when exported", () => {
  assert.ok(isMapIssueRecord(record));
  const file = JSON.parse(exportMapIssues([record]));
  assert.equal(file.format, "campus-map-issues");
  assert.equal(file.units, "metres");
  assert.deepEqual(file.records, [record]);
  assert.ok(isMapIssueRecord(file.records[0]));
});

test("unreadable records, invalid locations and unsafe image URLs are rejected", () => {
  for (const patch of [
    {note: " "}, {note: "a".repeat(1001)}, {status: "gone"}, {category: "invalid"}, {createdAt: "yesterday"},
    {position: {...record.position, x: NaN}}, {position: {...record.position, z: 9999}}, {position: {...record.position, y: 900}},
    {view: {...record.view, yawDeg: Infinity}}, {view: {...record.view, pitchDeg: -90}},
    {screenshot: "https://example.com/pixel.png"}, {screenshot: "data:image/svg+xml,<svg/>"}, {id: "<script>"},
  ]) assert.equal(isMapIssueRecord({...record, ...patch}), false, JSON.stringify(patch));
  for (const invalid of [null, [], "record", 5, {}]) assert.equal(isMapIssueRecord(invalid), false);
});

test("resolved and screenshot-unavailable records remain exportable without losing content", () => {
  const resolved = {...record, status: "resolved" as const, screenshot: null};
  assert.ok(isMapIssueRecord(resolved));
  assert.deepEqual(JSON.parse(exportMapIssues([resolved])).records[0], resolved);
  assert.equal(formatMapIssueTitle({...resolved, note: "多行\n说明\t便于查看"}), "多行 说明 便于查看");
});

test("annotations accept the full camera pitch range and reject values beyond it", () => {
  for (const pitchDeg of [CAMERA_FOLLOW_TUNING.minPitchDeg, -6, 0, CAMERA_FOLLOW_TUNING.maxPitchDeg]) {
    const issue = {...record, view: {...record.view, pitchDeg}};
    assert.ok(isMapIssueRecord(issue));
    assert.ok(isMapIssueRecord(JSON.parse(exportMapIssues([issue])).records[0]));
  }
  for (const pitchDeg of [CAMERA_FOLLOW_TUNING.minPitchDeg - .01, CAMERA_FOLLOW_TUNING.maxPitchDeg + .01])
    assert.equal(isMapIssueRecord({...record, view: {...record.view, pitchDeg}}), false);
});
