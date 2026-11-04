import { ENTRANCE_SPEC } from "./CampusEntranceLayout";

export interface StudentGateState {
  progress: number;
  recognition: number;
  hold: number;
}

export function updateStudentGate(state: StudentGateState, deltaTime: number, approaching: boolean, corridorOccupied: boolean): StudentGateState {
  const dt = Math.min(Math.max(deltaTime, 0), 0.05);
  const recognition = approaching ? Math.min(ENTRANCE_SPEC.recognitionSeconds, state.recognition + dt) : 0;
  const recognized = recognition >= ENTRANCE_SPEC.recognitionSeconds - 1e-8;
  const occupiedWhenActive = corridorOccupied && (state.progress > 0 || state.hold > 0);
  const hold = recognized || occupiedWhenActive ? ENTRANCE_SPEC.gateHoldSeconds : Math.max(0, state.hold - dt);
  const opening = recognized || occupiedWhenActive || hold > 0;
  return {recognition, hold, progress: Math.min(1, Math.max(0,
    state.progress + (opening ? dt / ENTRANCE_SPEC.gateOpeningSeconds : -dt / ENTRANCE_SPEC.gateClosingSeconds)))};
}

export function vehicleGateSpan(progress: number): number {
  return ENTRANCE_SPEC.vehiclePackedWidthM + ENTRANCE_SPEC.vehicleClearWidthM * (1 - Math.min(1, Math.max(0, progress)));
}

// Fixed-length scissor rods rotate at their pins. The sliding upper pins
// rise as the accordion folds, rather than stretching each diagonal bar.
export function vehicleGateGeometry(progress: number) {
  const span = vehicleGateSpan(progress);
  const pitch = span / ENTRANCE_SPEC.vehicleSegments;
  const closedPitch = vehicleGateSpan(0) / ENTRANCE_SPEC.vehicleSegments;
  const bottom = 0.2, closedRise = 1.05;
  const rodLength = Math.hypot(closedPitch, closedRise);
  return {span, pitch, bottom, top: bottom + Math.sqrt(rodLength ** 2 - pitch ** 2), rodLength};
}

// Two overlapping leaves fit inside each 0.4m body. Each panel retains its
// shape while sliding, with its exposed edge matching the passage collider.
export function studentBarrierGeometry(progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const segmentWidth = ENTRANCE_SPEC.pedestrianClearWidthM / 4;
  return {segmentWidth, exposedWidth: 2 * segmentWidth * (1 - p),
    centers: [0, 1].map(i => segmentWidth * ((i + 0.5) * (1 - p) - p / 2))};
}
