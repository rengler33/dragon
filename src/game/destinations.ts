import { flightFloor } from '../world/terrain';
import { createFlightState } from './flight';

// Approach each landmark from the south so it is visible straight ahead.
export const destinations = [
  { name: 'Main Castle', icon: '🏰', x: -82, z: 375, altitude: 150 },
  { name: 'Glass Garden', icon: '💎', x: 0, z: 5850, altitude: 155 },
  { name: 'Volcano', icon: '🌋', x: -5300, z: 980, altitude: 345 },
  { name: 'Marsh', icon: '🪷', x: -4000, z: -3380, altitude: 110 },
  { name: 'Elven Valley', icon: '🌿', x: 4000, z: -3200, altitude: 180 },
  { name: 'Lantern River', icon: '🏮', x: 0, z: -3220, altitude: 96 },
] as const;

export type Destination = typeof destinations[number];

export function arrive({x,z,altitude}: Destination) {
  return createFlightState(x, Math.max(altitude, flightFloor(x,z)+45), z, 0);
}
