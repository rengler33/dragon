/**
 * The flight model. Pure maths with no rendering, so it can be unit tested and
 * soak tested with random input.
 *
 * Design rule: the player cannot fail. The dragon cruises unless hovering, levels
 * out when the stick is released, steers itself over terrain it would hit, and
 * as a last resort slides along the ground instead of crashing.
 *
 * Axes: Y is up. Yaw 0 faces -Z. Positive pitch is nose up. Positive roll
 * lifts the right wing (a left bank).
 */

export interface FlightInput {
  /** -1 (left) to 1 (right). */
  steerX: number;
  /** -1 (down) to 1 (up). */
  steerY: number;
  /** 0 to 1. */
  boost: number;
  fastTravel?: boolean;
  hover?: boolean;
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  yawRate: number;
  /** True while the ground is holding the dragon up (it would otherwise be below minimum clearance). */
  scraping: boolean;
}

export const FLIGHT = {
  cruiseSpeed: 90,
  boostSpeed: 115,
  travelSpeed: 150,
  /** Speed gained in a full dive and lost in a full climb. */
  pitchSpeedGain: 8,
  maxYawRate: 0.9,
  maxPitch: 0.6,
  maxRoll: 0.75,
  /** Steepest climb the terrain-avoidance assist may command. */
  assistMaxPitch: 1.0,
  /** Height above ground the assist aims to keep. */
  skimHeight: 11,
  /** Absolute minimum height above ground. */
  minClearance: 4,
  ceiling: 1250,
  ceilingBand: 100,
  /** Seconds ahead that the assist looks for terrain. */
  lookAhead: [0.4, 0.8, 1.5, 2.5, 3.5],
  /** Cap near sample spacing independently of the throttle settings. */
  nearSampleSpeed: 55,
  farLookAhead: [1.6, 2.3, 3.1],
  yawResponse: 4,
  pitchResponse: 3,
  assistPitchResponse: 7,
  rollResponse: 5,
  speedResponse: 1.2,
  maxStep: 1 / 60,
  maxFrame: 0.25,
} as const;

export type MotionFn = (s: FlightState, dx: number, dy: number, dz: number) => void;
export type GroundFn = (x: number, z: number) => number;

export function createFlightState(x: number, y: number, z: number, yaw = 0): FlightState {
  return { x, y, z, yaw, pitch: 0, roll: 0, speed: FLIGHT.cruiseSpeed, yawRate: 0, scraping: false };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Fraction of the way to a target after dt seconds of exponential smoothing. */
function approach(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

/** Advance the flight by dt seconds. Long frames are split into small steps. */
export function stepFlight(s: FlightState, input: FlightInput, dt: number, groundAt: GroundFn, move?: MotionFn,
  contact?: (state: FlightState, elapsed: number, step: number) => void): void {
  let elapsed=0;
  let remaining = clamp(finiteOr(dt, 0), 0, FLIGHT.maxFrame);
  const clean: FlightInput = {
    steerX: clamp(finiteOr(input.steerX, 0), -1, 1),
    steerY: clamp(finiteOr(input.steerY, 0), -1, 1),
    fastTravel: input.fastTravel,
    hover: input.hover,
    boost: clamp(finiteOr(input.boost, 0), 0, 1),
  };
  while (remaining > 1e-9) {
    // Keep obstacle checks about a metre apart even at travel speed.
    const h = Math.min(remaining, FLIGHT.maxStep, 1 / Math.max(1,s.speed));
    substep(s, clean, h, groundAt, move);
    elapsed+=h;
    contact?.(s,elapsed,h*s.speed);
    remaining -= h;
  }
}

function substep(s: FlightState, input: FlightInput, dt: number, groundAt: GroundFn, move?: MotionFn): void {
  if (input.hover) {
    // Stop at the chosen spot, even during a dive. Allow looking around
    // without banking, and keep running moving-obstacle contacts outside.
    s.speed = 0;
    s.pitch *= Math.exp(-5 * dt);
    s.roll *= Math.exp(-5 * dt);
    s.yawRate = 0;
    s.scraping = false;
    s.y = Math.max(s.y, groundAt(s.x,s.z) + FLIGHT.minClearance);
    s.yaw -= input.steerX * FLIGHT.maxYawRate * dt;
    s.yaw = Math.atan2(Math.sin(s.yaw), Math.cos(s.yaw));
    return;
  }
  // Turning. Steering right turns toward +X when facing -Z, which is negative yaw.
  const targetYawRate = -input.steerX * FLIGHT.maxYawRate;
  s.yawRate += (targetYawRate - s.yawRate) * approach(FLIGHT.yawResponse, dt);
  s.yaw += s.yawRate * dt;
  if (s.yaw > Math.PI) s.yaw -= 2 * Math.PI;
  else if (s.yaw < -Math.PI) s.yaw += 2 * Math.PI;

  const dirX = -Math.sin(s.yaw);
  const dirZ = -Math.cos(s.yaw);

  // Pitch the player is asking for.
  let targetPitch = input.steerY * FLIGHT.maxPitch;

  // Soft ceiling: climbing fades out near the top of the world.
  const ceiling = Math.max(FLIGHT.ceiling, groundAt(s.x, s.z) + 150);
  const ceilingLimit = FLIGHT.maxPitch * clamp((ceiling - s.y) / FLIGHT.ceilingBand, -0.5, 1);
  if (targetPitch > ceilingLimit) targetPitch = ceilingLimit;

  // Terrain assist: find the shallowest climb that clears the ground ahead by
  // the skim height. If the player asks for less than that, the assist wins.
  const horizontalSpeed = Math.max(s.speed * Math.cos(s.pitch), 5);
  let neededPitch = -FLIGHT.assistMaxPitch;
  // At higher speeds the dragon covers real ground while it is still pitching
  // up, so aim to be at height that much sooner.
  const lag = Math.max(0, horizontalSpeed - FLIGHT.nearSampleSpeed) * 0.3;
  const look = (d: number) => {
    const g = groundAt(s.x + dirX * d, s.z + dirZ * d);
    const needed = Math.atan2(g + FLIGHT.skimHeight - s.y, Math.max(d - lag, d * 0.5));
    if (needed > neededPitch) neededPitch = needed;
  };
  // Preserve close samples during fast travel so narrow ridges are visible.
  for (const t of FLIGHT.lookAhead) look(Math.min(horizontalSpeed, FLIGHT.nearSampleSpeed) * t);
  // Fast travel covers those samples in about a second: too late to climb a
  // mountainside or a canyon wall. Start that climb from further out.
  if (horizontalSpeed > FLIGHT.nearSampleSpeed) for (const t of FLIGHT.farLookAhead) look(horizontalSpeed * t);
  if (neededPitch > FLIGHT.assistMaxPitch) neededPitch = FLIGHT.assistMaxPitch;
  let pitchRate: number = FLIGHT.pitchResponse;
  if (targetPitch < neededPitch) {
    targetPitch = neededPitch;
    pitchRate = FLIGHT.assistPitchResponse;
  }
  s.pitch += (targetPitch - s.pitch) * approach(pitchRate, dt);

  // Bank into the turn. Cosmetic: it follows the actual turn rate.
  const targetRoll = (s.yawRate / FLIGHT.maxYawRate) * FLIGHT.maxRoll;
  s.roll += (targetRoll - s.roll) * approach(FLIGHT.rollResponse, dt);

  // Speed: boost, plus a little gained diving and lost climbing.
  const topSpeed = input.fastTravel ? FLIGHT.travelSpeed : FLIGHT.boostSpeed;
  const base = FLIGHT.cruiseSpeed + (topSpeed - FLIGHT.cruiseSpeed) * input.boost;
  const targetSpeed = base - Math.sin(s.pitch) * FLIGHT.pitchSpeedGain;
  const braking = !input.fastTravel && s.speed > FLIGHT.boostSpeed + FLIGHT.pitchSpeedGain;
  s.speed += (targetSpeed - s.speed) * approach(braking ? 3.6 : FLIGHT.speedResponse, dt);

  const cosPitch = Math.cos(s.pitch);
  const dx = dirX * cosPitch * s.speed * dt;
  const dz = dirZ * cosPitch * s.speed * dt;
  const dy = Math.sin(s.pitch) * s.speed * dt;
  if (move) move(s, dx, dy, dz);
  else {
    s.x += dx;
    s.y += dy;
    s.z += dz;
  }

  // Last resort: the ground is solid, so slide along it rather than pass through.
  const floor = groundAt(s.x, s.z) + FLIGHT.minClearance;
  s.scraping = s.y < floor;
  if (s.scraping) s.y = floor;
  if (s.y > ceiling) s.y = ceiling;
}
