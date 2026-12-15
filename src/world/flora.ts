import { climateAt } from './climate';
import { fbm, smoothstep } from './noise';
import { frontier } from './relief';
import { WORLD_SEED } from './seed';

/**
 * Which trees grow where. Each kind is placed the way its real counterpart is
 * distributed on Earth: by warmth and rainfall, with altitude cooling the air,
 * so a mountainside climbs from oak through birch and pine to spruce.
 */
export type Species =
  | 'spruce' | 'larch' | 'pine' | 'birch' // boreal forest and mountain slopes
  | 'oak' | 'beech' | 'maple' | 'willow' // temperate broadleaf forest
  | 'cypress' | 'umbrella' | 'olive' // dry-summer Mediterranean country
  | 'acacia' | 'baobab' // savanna
  | 'palm' | 'jungle' | 'kapok' // tropical coast and rainforest
  | 'sequoia'; // granite mountain valleys

const SEED = WORLD_SEED + 6400;

/** Warmth and rainfall, each roughly 0 to 1. Home is mild: 0.5 and 0.55. */
export function biomeAt(x: number, z: number, h: number): { warmth: number; wet: number } {
  const climate = climateAt(x, z);
  const far = frontier(x, z);
  const latitude = far && far * fbm(x / 15000, z / 15000, 2, SEED);
  const rain = far && far * fbm(x / 6200, z / 6200, 2, SEED + 1);
  return {
    // Deserts are hot, the alpine zones are cold, and air cools with height.
    warmth: 0.5 + 0.66 * latitude + (climate < 0 ? -0.42 * climate : -0.5 * climate) - Math.max(0, h - 20) / 900,
    wet: 0.55 + 0.5 * rain + 0.45 * Math.min(0, climate) + 0.1 * smoothstep(14, 4, h),
  };
}

type Mix = readonly (readonly [Species, number])[];
const pick = (mix: Mix, roll: number): Species => {
  let total = 0;
  for (const [, share] of mix) total += share;
  let at = roll * total;
  for (const [species, share] of mix) if ((at -= share) < 0) return species;
  return mix[0][0];
};

const TAIGA: Mix = [['spruce', 70], ['larch', 18], ['birch', 12]];
const COOL_WET: Mix = [['spruce', 34], ['birch', 34], ['pine', 14], ['maple', 10], ['oak', 8]];
const COOL_DRY: Mix = [['pine', 48], ['spruce', 28], ['birch', 14], ['larch', 10]];
const TEMPERATE_WET: Mix = [['oak', 36], ['beech', 28], ['maple', 22], ['birch', 6], ['pine', 8]];
const TEMPERATE_DRY: Mix = [['oak', 38], ['pine', 34], ['beech', 10], ['maple', 18]];
const SUBTROPICAL: Mix = [['oak', 30], ['jungle', 26], ['palm', 24], ['cypress', 10], ['beech', 10]];
const MEDITERRANEAN: Mix = [['umbrella', 34], ['cypress', 30], ['olive', 36]];
const RAINFOREST: Mix = [['jungle', 58], ['kapok', 14], ['palm', 28]];
const SAVANNA: Mix = [['acacia', 78], ['baobab', 22]];
const GRANITE: Mix = [['pine', 52], ['sequoia', 30], ['spruce', 18]];

/**
 * The species of one tree.
 * @param roll 0 to 1, fixed per tree: picks from the local mix.
 * @param jitter 0 to 1, fixed per tree: blurs the borders between forests.
 * @param granite 0 to 1, granite country.
 */
export function speciesAt(x: number, z: number, h: number, roll: number, jitter: number, granite = 0): Species {
  if (granite > 0.5 && jitter < granite) return pick(GRANITE, roll);
  const biome = biomeAt(x, z, h);
  const warmth = biome.warmth + (jitter - 0.5) * 0.09, wet = biome.wet + (roll * 7 % 1 - 0.5) * 0.09;
  if (warmth < 0.2) return pick(TAIGA, roll);
  if (warmth < 0.34) return pick(wet > 0.5 ? COOL_WET : COOL_DRY, roll);
  if (warmth < 0.6) {
    // Willows crowd the banks of lakes and rivers.
    if (h < 6.5 && roll < 0.55) return 'willow';
    return pick(wet > 0.5 ? TEMPERATE_WET : TEMPERATE_DRY, roll);
  }
  if (h < 7 && roll < 0.7) return 'palm';
  if (warmth < 0.73) return pick(wet > 0.56 ? SUBTROPICAL : MEDITERRANEAN, roll);
  return pick(wet > 0.54 ? RAINFOREST : SAVANNA, roll);
}

/** Open woodland and savanna keep only some of the trees a closed forest would have. */
export const DENSITY: Record<Species, number> = {
  spruce: 1, larch: 1, pine: 0.9, birch: 1, oak: 1, beech: 1, maple: 1, willow: 1,
  cypress: 0.55, umbrella: 0.6, olive: 0.6, acacia: 0.3, baobab: 0.3, palm: 0.8, jungle: 1, kapok: 1, sequoia: 0.75,
};

/** A typical canopy colour (sRGB hex), for the map. */
export const CANOPY: Record<Species, number> = {
  spruce: 0x1f5a48, larch: 0xd0a43a, pine: 0x2c6b3f, birch: 0x9bc24c, oak: 0x3f8a3a, beech: 0x67a94c,
  maple: 0xd8793b, willow: 0x93c267, cypress: 0x24553c, umbrella: 0x3d7a3d, olive: 0x8fa58a,
  acacia: 0x8aa03c, baobab: 0x7c9a48, palm: 0x4f9f4c, jungle: 0x1f6b35, kapok: 0x2f8a3f, sequoia: 0x2b6a45,
};
