export type Family = 'puff' | 'river' | 'wyvern';
export interface Breed {
  name: DragonName;
  family: Family;
  skin: number;
  belly: number;
  fin: number;
  crest: number;
  span: number;
}

function breed<N extends string>(name: N, family: Family, skin: number, belly: number, fin: number, crest: number, span: number) {
  return { name, family, skin, belly, fin, crest, span };
}

export const roster = [
  breed('Clover', 'puff', 0x098782, 0xffdc72, 0xff8056, 0, 1),
  breed('Petal', 'river', 0xe972a7, 0xffe2b9, 0xffb5db, 1, 1.05),
  breed('Ember', 'wyvern', 0x76324b, 0xffb458, 0xe44229, 2, 1.12),
  breed('Bluebell', 'puff', 0x485bc6, 0xb4f6ff, 0x8acfff, 3, 0.92),
  breed('Willow', 'river', 0x45bfa3, 0xffeb8f, 0x1e7569, 2, 1.14),
  breed('Storm', 'wyvern', 0x293450, 0x91e4fa, 0x527eca, 0, 1.23),
  breed('Peach', 'puff', 0xff9365, 0xfff1b1, 0xe44367, 1, 0.96),
  breed('Snowdrop', 'river', 0xbde6ff, 0xfff9ef, 0x7392fb, 0, 1.23),
  breed('Thistle', 'wyvern', 0x563281, 0xc1f7c2, 0xad71e3, 3, 1.02),
  breed('Honey', 'puff', 0xe69522, 0xfff1bd, 0xffc637, 2, 0.86),
  breed('Coral', 'river', 0xe55451, 0xffd493, 0xff865d, 3, 0.96),
  breed('Fern', 'wyvern', 0x226650, 0xd8ee8b, 0x74bd4c, 1, 1.18),
  breed('Plum', 'puff', 0x884ab5, 0xffcdd9, 0xf284d8, 0, 1.08),
  breed('Moon', 'river', 0x454080, 0xffdf86, 0x9880ea, 1, 1.12),
  breed('Copper', 'wyvern', 0xa54b28, 0xffcc75, 0x64303d, 2, 1.25),
  breed('Pip', 'puff', 0x76b843, 0xffef8b, 0x238d76, 3, 0.89),
  breed('Lagoon', 'river', 0x1579a8, 0xa3fff5, 0x2cc5c3, 2, 1.19),
  breed('Frost', 'wyvern', 0x7b9db9, 0xf2faff, 0x35649b, 3, 1.09),
  breed('Berry', 'puff', 0xca3160, 0xffdbac, 0x803f99, 1, 1.05),
  breed('Sunbeam', 'river', 0xe9b431, 0xfff2ce, 0xfa7e41, 0, 1),
  breed('Midnight', 'puff', 0x23252d, 0x3a3d49, 0x2b2e3a, 0, 1.18),
  breed('Dewdrop', 'river', 0x86cdf7, 0xe4fbff, 0x9d8cf2, 1, 1.1),
];

export type DragonName = typeof roster[number]['name'];

// Identity stays keyed to the saved name, independent of carousel order.
function style(icon:string, accent:number, tempo:number, sway:number, tilt:number) {
  return {icon,accent,tempo,sway,tilt};
}
export const styles = {
  Clover:   style('🍀',0x92e661,4.5,.086,.13),
  Petal:    style('🌸',0xfff2ef,3.2,.168,.16),
  Ember:    style('🔥',0xffd339,3.8,.082,.045),
  Bluebell: style('🦋',0x42edff,5.8,.106,.18),
  Willow:   style('🌿',0xbbed68,2.45,.215,.07),
  Storm:    style('⚡',0xffec68,3.45,.055,.035),
  Peach:    style('🍑',0xffdb85,4.15,.113,.19),
  Snowdrop: style('❄️',0xffffff,2.85,.175,.09),
  Thistle:  style('🪻',0xef92ff,3.9,.09,.1),
  Honey:    style('🐝',0x4d2534,8.2,.115,.21),
  Coral:    style('🪸',0xffb39a,3.55,.19,.16),
  Fern:     style('🪶',0xdafa70,2.85,.098,.105),
  Plum:     style('🦚',0x45efdb,3.85,.13,.15),
  Moon:     style('🌙',0xfff2a7,2.15,.154,.08),
  Copper:   style('🛡️',0x59d6ba,2.65,.048,.04),
  Pip:      style('🌱',0xe3fc5b,6.1,.15,.23),
  Lagoon:   style('🐠',0xf687b7,3.75,.235,.13),
  Frost:    style('💎',0x8afaff,3.05,.069,.06),
  Berry:    style('🐞',0x311546,5.4,.103,.175),
  Sunbeam:  style('☀️',0xfff68d,3.3,.21,.14),
  Midnight: style('🌑',0x8fdc2a,3.6,.07,.17),
  Dewdrop:  style('💧',0xb86ae8,2.9,.23,.12),
} satisfies Record<DragonName, ReturnType<typeof style>>;
