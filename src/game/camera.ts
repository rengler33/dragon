import * as THREE from 'three';
import type { FlightState, GroundFn } from './flight';
import { FLIGHT } from './flight';

/** Shortest signed difference between two angles. */
function angleDelta(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Automatic chase camera. It trails the dragon's heading with a little lag so
 * turns are visible, never rolls much, and never goes underground. The player
 * has no camera control.
 */
export class ChaseCamera {
  private yaw: number;
  private pitch = 0;
  private fov = 60;
  private readonly target = new THREE.Vector3();

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    s: FlightState,
  ) {
    this.yaw = s.yaw;
  }

  update(dt: number, s: FlightState, groundAt: GroundFn, extraDistance = 0, overlook = 0): void {
    this.yaw += angleDelta(this.yaw, s.yaw) * (1 - Math.exp(-2.6 * dt));
    this.pitch += (s.pitch * 0.55 - this.pitch) * (1 - Math.exp(-2.2 * dt));

    const boost = THREE.MathUtils.clamp(
      (s.speed - FLIGHT.cruiseSpeed) / (FLIGHT.boostSpeed - FLIGHT.cruiseSpeed),
      0,
      1,
    );
    // Ease the chase distance with the field of view when boost stops for a hover.
    const distance = (17 + extraDistance + (this.fov - 60) * 4 / 9) / Math.min(1, this.camera.aspect);
    // Lift the chase camera over aerial landmarks while keeping the rider framed.
    const pitch = this.pitch - overlook;
    const cosPitch = Math.cos(pitch);
    const cam = this.camera;
    cam.position.set(
      s.x + Math.sin(this.yaw) * cosPitch * distance,
      s.y - Math.sin(pitch) * distance + 5.5,
      s.z + Math.cos(this.yaw) * cosPitch * distance,
    );
    const floor = groundAt(cam.position.x, cam.position.z) + 2.5;
    if (cam.position.y < floor) cam.position.y = floor;

    // Look a little ahead of the dragon, so there is more view in front of it.
    const ahead = 12;
    this.target.set(
      s.x - Math.sin(s.yaw) * ahead * Math.cos(overlook),
      s.y + Math.sin(s.pitch * 0.5 - overlook) * ahead + 1.5,
      s.z - Math.cos(s.yaw) * ahead * Math.cos(overlook),
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(this.target);
    cam.rotateZ(s.roll * 0.22);

    const targetFov = 60 + boost * 9;
    if (Math.abs(targetFov - this.fov) > 0.01) {
      this.fov += (targetFov - this.fov) * (1 - Math.exp(-3 * dt));
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }
}
