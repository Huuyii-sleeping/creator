import { type SpawnPlacement } from "./CourtLayout";
import { isWithinMapWorld } from "./CampusMapModel";
import { CAMERA_FOLLOW_TUNING } from "../player/CameraFollowState";

export const MAP_ISSUE_CATEGORIES = ["位置与布局", "颜色与材质", "碰撞与通行", "镜头与显示", "其他"] as const;
export type MapIssueCategory = typeof MAP_ISSUE_CATEGORIES[number];

export interface MapIssueCapture {
  position: SpawnPlacement;
  view: {yawDeg: number; pitchDeg: number};
  screenshot: string | null;
}

export interface MapIssueRecord extends MapIssueCapture {
  id: string;
  category: MapIssueCategory;
  note: string;
  status: "open" | "resolved";
  createdAt: string;
  updatedAt: string;
  referenceVersion: number;
}

export function isMapIssueRecord(value: unknown): value is MapIssueRecord {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<MapIssueRecord>;
  const p = item.position, view = item.view;
  return typeof item.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(item.id) &&
    typeof item.note === "string" && item.note.trim().length > 0 && item.note.length <= 1000 &&
    MAP_ISSUE_CATEGORIES.some(c => c === item.category) &&
    (item.status === "open" || item.status === "resolved") &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt)) &&
    typeof item.referenceVersion === "number" && Number.isInteger(item.referenceVersion) && item.referenceVersion > 0 &&
    !!p && isWithinMapWorld(p) && p.y >= -2 && p.y < 30 &&
    !!view && Number.isFinite(view.yawDeg) && Number.isFinite(view.pitchDeg) &&
    view.pitchDeg >= CAMERA_FOLLOW_TUNING.minPitchDeg && view.pitchDeg <= CAMERA_FOLLOW_TUNING.maxPitchDeg &&
    (item.screenshot === null || (typeof item.screenshot === "string" && item.screenshot.length < 1_000_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.screenshot)));
}

export function formatMapIssueTitle(issue: MapIssueRecord): string {
  const note = issue.note.replace(/\s+/g, " ").trim();
  return note.length > 28 ? `${note.slice(0, 28)}…` : note;
}

export function exportMapIssues(issues: readonly MapIssueRecord[]): string {
  return JSON.stringify({format: "campus-map-issues", version: 1, exportedAt: new Date().toISOString(), units: "metres", orientation: "north-up, east +X, south +Z", records: issues}, null, 2);
}
