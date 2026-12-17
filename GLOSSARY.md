# Glossary

Shared words for talking about the game and its world. Each entry gives the
plain meaning first, then where it lives in the code. Sizes are in metres
unless noted.

A few code names are overloaded or misleading. They are flagged with
**Watch out**, and the [last section](#words-that-mean-two-things) says which
word to use in conversation.

## Distance, direction and speed

| Term | Meaning |
|---|---|
| **Metre** | One world unit. Every coordinate in the code is in metres. |
| **x, z** | Ground position. **+x is east, −z is north**, so north is up on the minimap and exported maps. |
| **y** | Height above sea level. Sea level is `0` (`WATER_LEVEL`). |
| **Home** / **spawn** | Where a new game starts: x 0, z 375, 135 m above the ground, facing north towards the Capital. "From home" distances are measured from x 0, z 0. |
| **Cruise speed** | Normal hands-off flight: 90 m/s. **One minute of flight = 5.4 km.** `pnpm map` uses this. |
| **Boost speed** | Holding A, the right trigger or Space: 115 m/s. |
| **Travel speed** | 150 m/s. The top speed of the code's fast-travel input. |

## The world as a whole

| Term | Meaning |
|---|---|
| **World** | Endless in every direction, and always the same. Everything is computed from the world seed and a position, so the same place always looks the same. |
| **World seed** | The single number every random choice comes from (`WORLD_SEED` in `src/world/seed.ts`). Changing it reshuffles the whole world. |
| **Generator** | All the code that answers "what is at this x, z?", mainly `src/world/`. There is no stored map. |
| **Continent** / **landmass** | A large connected area of land. Shaped by `shoreDistance` in `continents.ts`. |
| **Ocean** | Open sea between continents. The game keeps about 35–45% of the world under water. |
| **Shore distance** | How far a point is from the coastline: positive inland, negative out to sea. Many placement rules use it. |
| **Continental shelf** | Shallow water near a coast. The only place island chains can form. |
| **Island** | Land that rises from the sea. Not the same as a floating island. |
| **Climate** | A number from −1 to +1 at each position. −1 is the heart of a desert, +1 a high alpine range, 0 temperate meadow. Within about 3.4 km of home it is always 0. (`climateAt` in `climate.ts`.) |
| **Biome** | The kind of ground a place has: **meadow**, **desert** or **alpine**, from its climate. Inside a volcano or glass garden, those win. **Watch out:** the code calls this `regionAt`. |
| **Snow line** | 445 m. Alpine ground above it can be snow-covered. |
| **Relief** | The shape of the land: mountain ranges, plateaus, hills, rivers and canyons (`relief.ts`). |
| **Tree species** | Real-world tree types, chosen by warmth, wetness and height (`flora.ts`). |

## Grids the generator uses

The world is cut into square cells of different sizes. Each kind of thing
gets its own grid so it can be found quickly. You only need these when
talking about why something is spaced the way it is.

| Term | Size | What it is used for |
|---|---:|---|
| **Chunk** | 256 m | The unit of ground the game builds and shows. About 8 chunks in each direction are loaded around the dragon. |
| **Region cell** | 2,048 m | One possible castle, two possible villages, one possible floating-island group, wonders and caves. **Watch out:** `REGION` in the code. Unrelated to `regionAt`. |
| **Landmark cell** | 256 m | At most one landmark each. |
| **Site cell** | 9 km | At most one generated district, volcano or glass garden each. Many are left empty, which makes wilderness. |
| **Airship cell** | 26 km | One airship each. |
| **Map tile** | 512 m | One square of the minimap. |
| **Sea cell** | 1,024 m | At most one marine encounter each. |

## Places

From biggest to smallest.

### Destination

A named place you can fly straight to from the **Jump** menu. There are 39,
from Main Castle to Heart Reef, listed in `src/game/destinations.ts`. Jump is
only in development builds (`pnpm dev`), not the released game.

Most destinations are districts at fixed positions. The others are the
Capital, the first volcano and the first glass garden.

### District

A large, hand-designed themed area about 3.3 km across, such as Pirate Cove,
Frostfjord or Moon Dunes. Terrain inside is reshaped for it and blends back
into the normal landscape at the edge. Code: `District`, `districtAt` and
`nearbySites` in `districts.ts`. Built by the `Sanctuaries` class.

- **Kind**: which design it is, such as `cove`, `fjord` or `dunes`. There are
  about 40.
- **Original district**: one of the fixed copies at the coordinates in
  `districts.ts`. These are the destinations.
- **Generated district**: an extra copy of a kind, placed by the generator in a
  site cell. It gets its own random seed, so its size, stretch and details
  vary. Its kind depends on whether it is on a coast, or in a hot, cold or
  temperate climate.

Districts come in a few families. These matter only in the code:

| Family | Code name | Examples |
|---|---|---|
| Settlements and themed towns | `types` | Marsh, Elven Valley, Lantern River, Dwarven Halls, Frostfjord, Crater Lake, Jade Bay, Firefly Wood |
| Nature reserves | `originalReserves` | Redwood Creek, Sky Pillars, Pearl Springs, Moon Dunes, Heart Reef |
| High country | `highCountry` | Bramble Hollow, Golden Tor, Silverwater |
| National park landscapes | `expeditions` | Crown of Falls, Red Planet, Moonveil Forest, Tiger Gorge |
| Coastal villages | `cove`, `lagoon` | Pirate Cove, Tideweave Village |

### Volcano

An active volcano with a crater you can fly into, about 3.8 km across
(`volcanic.ts`). The first one is west of home. Generated ones are scattered
through site cells.

### Glass garden

A crystal lake garden about 2.7 km across (`glassGarden.ts`). The first one is
south of home. Generated ones are scattered through site cells, inland only.

### Castle

A walled castle that may stand near the middle of each region cell, on level
ground (`castleAt` in `terrain.ts`). At most about 4 in 10 region cells have one.

- **Capital** / **Main Castle**: the big castle just north of home, the first
  thing you see.

### Village

A small hamlet of houses. Each region cell has two possible spots, one each side
of its centre (`villageAt` in `terrain.ts`). Not the same as a district that
happens to be a village, such as Tideweave Village.

### Landmark

A single small monument or feature standing on its own in open country, at
most one per 256 m landmark cell (`landmarkAt` in `landmarks.ts`). These are
the "surprises" you pass between bigger places:

- **Meadow**: mushrooms, hot-air balloons, flowers, standing stones, crystals,
  ruins (abbey, watchtower, aqueduct, gatehouse)
- **Desert**: pyramids, colonnades, aqueducts, camps
- **Alpine**: snow folk (snowmen), crystals
- **Volcanic**: steam vents, basalt columns
- **Coast**: beacons
- **Cliffs and hills**: rock arches, cliff dwellings, waterfalls

**Watch out:** the comment in `destinations.ts` and some earlier chat replies
use "landmark" loosely for any place. In this glossary it means only these
small monuments.

### Wonder

A rare, larger magical feature in a region cell (`wonders.ts`):

- **Great tree**: a giant tree, usually with smaller sister trees.
- **Rainbow**: an arch between two cloud banks you can fly through for a burst
  of stars.
- **Sunwing**: a huge gliding creature over low ground.

### Floating island

A rock floating in the sky with hanging roots, in groups of up to five
(`islands.ts`). Four frame the Capital. Elsewhere they appear in about 3 in 10
region cells over meadow. **Watch out:** the code calls them `Island`. Not sea
islands.

### Smaller features

| Term | Meaning |
|---|---|
| **Cave** | A tunnel through a hillside you can fly through. Code: `discoveries.ts`. The first is just north of home. |
| **Outcrop** | A rock formation on the ground, one per 128 m cell at most (`outcrops.ts`). |
| **Dragon nest** | A rare nest on a high mountain summit, above 440 m, holding dragon eggs (`nestSites.ts`, `dragonNests.ts`). |
| **Marine encounter** | Something at sea: a turtle, a dolphin pod, a whale, a fleet of boats or a shipwreck (`marineSites.ts`). |
| **Flock** | White birds circling fields beyond the villages. |

## Getting around

| Term | Meaning |
|---|---|
| **Railway** | The one train line near home, linking the Capital, villages and a hill keep (`railway.ts`). It does not repeat across the world. |
| **Airship** | A blimp flying an oval loop. The first is about 3.5 km southeast of home. Others appear roughly every 26 km (`airship.ts`). |
| **Road** | Roads between castles and villages (`roads.ts`). |
| **Boats** | Sailing boats, ferries and trawlers on the water (`boats.ts`). |

## Flying and the dragon

| Term | Meaning |
|---|---|
| **Assist** | Steering help that lifts the dragon over terrain, buildings and rocks so it can never crash. |
| **Flight floor** | The lowest the dragon may fly at a point, including clearance over trees and buildings (`flightFloor`). |
| **Hover** | Holding still in the air to look around: hold X, H, or press and hold the dragon. |
| **Roster** | The 22 dragons to choose from (`roster.ts`). |
| **Breed** | One dragon in the roster, with its name, colours and shape. |
| **Family** | A dragon's body type: **puff** (stocky cartoon), **river** (long and serpentine) or **wyvern** (more realistic). |
| **Chooser** | The dragon picker carousel (`chooser.ts`). |
| **Rider** | The girl sitting on the dragon (`rider.ts`). |
| **Flyby** | Another dragon that occasionally flies past for company (`flyby.ts`). |
| **Minimap** | The small map in the corner, about 1.2 km to each edge. |
| **Day-night cycle** | The in-game clock that drives sun, sky and night lights. |

## Tools

| Term | Meaning |
|---|---|
| **Map export** | `pnpm map <minutes>` or `pnpm map --km <km>`. Saves a north-up terrain PNG to `maps/`. See the README. |
| **Debug mode** | Add `?debug` to the URL for frame rate and position. |
| **Start position** | `?x=…&z=…&y=…` in the URL starts somewhere else. |

## Words that mean two things

When we talk, use the word in the left column.

| Say | Not | Because |
|---|---|---|
| **Biome** (meadow, desert, alpine) | region | The code's `regionAt` returns a biome. |
| **Region cell** (2,048 m grid square) | region | The code's `REGION` is a grid size. |
| **District** | landmark, site, sanctuary, reserve | The code uses all of these for large themed areas. |
| **Landmark** | | Only the small standalone monuments from `landmarks.ts`. |
| **Floating island** | island | The code's `Island` is a sky rock. |
| **Island** | | Only land rising from the sea. |
| **Destination** | | Only places in the Jump menu. |
