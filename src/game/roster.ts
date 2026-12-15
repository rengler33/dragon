export type Family = 'puff' | 'river' | 'wyvern';
export interface Breed {
  name: string;
  family: Family;
  skin: number;
  belly: number;
  fin: number;
  crest: number;
  span: number;
}

function breed(name: string, family: Family, skin: number, belly: number, fin: number, crest: number, span: number): Breed {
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
];
