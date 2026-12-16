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
  { name: 'Dwarven Halls', icon: '⛰️', x: 8000, z: 5130, altitude: 105 },
  { name: 'Frostfjord', icon: '❄️', x: 4000, z: 8820, altitude: 94 },
  { name: 'Crater Lake', icon: '🏞️', x: -8000, z: 9190, altitude: 104 },
  { name: 'Bramble Hollow', icon: '🚪', x: 36000, z: 16720, altitude: 63 },
  { name: 'Golden Tor', icon: '🏔️', x: -12000, z: -31160, altitude: 184 },
  { name: 'Silverwater', icon: '🛶', x: 20000, z: -31160, altitude: 119 },
  { name: 'Crown of Falls', icon: '🌊', x: -28000, z: -31104, altitude: 249 },
  { name: 'Jade Staircase', icon: '💧', x: 36000, z: -15216, altitude: 100 },
  { name: 'Petal Peak', icon: '🗻', x: 36000, z: -31180, altitude: 212 },
  { name: 'Ghost Pan', icon: '🌵', x: 36000, z: 32767, altitude: 122 },
  { name: 'Tiger Gorge', icon: '🐝', x: -44000, z: 822, altitude: 118 },
  { name: 'Cactus Sunset', icon: '🌵', x: -44000, z: 16805, altitude: 96 },
  { name: 'Red Planet', icon: '🪐', x: -44000, z: -15157, altitude: 401 },
  { name: 'Moonveil Forest', icon: '🌙', x: 4000, z: 48802, altitude: 74 },
  { name: 'Tideweave Village', icon: '🛖', x: -28000, z: 33075, altitude: 68 },
  { name: 'Pirate Cove', icon: '🏴‍☠️', x: -12000, z: 33190, altitude: 102 },
  { name: 'Jade Bay', icon: '🏝️', x: 12000, z: 8910, altitude: 78 },
  { name: 'Firefly Wood', icon: '🌳', x: 0, z: 8760, altitude: 73 },
  { name: 'Redwood Creek', icon: '🌲', x: -12000, z: 790, altitude: 76 },
  { name: 'Sky Pillars', icon: '⛰️', x: 20000, z: 870, altitude: 172 },
  { name: 'Pearl Springs', icon: '♨️', x: 4000, z: 16740, altitude: 260 },
  { name: 'Basalt Sound', icon: '🪨', x: 4000, z: -15170, altitude: 99 },
  { name: 'Dragon Isle', icon: '🌴', x: -12000, z: 16760, altitude: 141 },
  { name: 'Moon Dunes', icon: '🏖️', x: -28000, z: 760, altitude: 173 },
  { name: 'Sunset Arches', icon: '🌄', x: 20000, z: -15180, altitude: 107 },
  { name: 'Blue Glacier', icon: '🧊', x: -12000, z: -15190, altitude: 106 },
  { name: 'Baobab Lane', icon: '🌳', x: 20000, z: 16770, altitude: 82 },
  { name: 'Flamingo Lake', icon: '🦩', x: 4000, z: 32660, altitude: 68 },
  { name: 'Aurora River', icon: '🌌', x: 36000, z: 770, altitude: 91 },
  { name: 'Thunder Falls', icon: '🌈', x: -28000, z: -15240, altitude: 222 },
  { name: 'Golden Steps', icon: '🌾', x: -28000, z: 16680, altitude: 202 },
  { name: 'Prism Basin', icon: '♨️', x: 4000, z: -31280, altitude: 232 },
  { name: 'Heart Reef', icon: '🪸', x: 20000, z: 32800, altitude: 415 },
] as const;

export type Destination = typeof destinations[number];

export function arrive({x,z,altitude}: Destination) {
  return createFlightState(x, Math.max(altitude, flightFloor(x,z)+45), z, 0);
}
