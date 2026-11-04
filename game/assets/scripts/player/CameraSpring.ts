/*!
 * smoothDamp adapted from yomotsu/camera-controls, src/utils/math-utils.ts.
 * Copyright (c) 2017 @yomotsu. SPDX-License-Identifier: MIT
 * Full license: tools/licenses/CameraControls-MIT.txt
 * Pinned source and adaptation details: tools/camera-reference-manifest.json
 */

export interface SpringVelocity {value: number;}

export function smoothDamp(
  current: number, target: number, velocity: SpringVelocity,
  smoothTime: number, maxSpeed: number, deltaTime: number,
): number {
  if (deltaTime <= 0) return current;
  // Based on Game Programming Gems 4 Chapter 1.10, as used by camera-controls.
  smoothTime = Math.max(.0001, smoothTime);
  const omega = 2 / smoothTime, x = omega * deltaTime;
  const exp = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
  const originalTo = target, maxChange = maxSpeed * smoothTime;
  const change = Math.max(-maxChange, Math.min(maxChange, current - target));
  target = current - change;
  const temp = (velocity.value + omega * change) * deltaTime;
  velocity.value = (velocity.value - omega * temp) * exp;
  let output = target + (change + temp) * exp;
  if ((originalTo - current > 0) === (output > originalTo)) {
    output = originalTo;
    velocity.value = 0;
  }
  return output;
}
