import { TD } from '../core/Constants.ts';

export type Mutation = 'normal' | 'gold' | 'galaxy';
export type AttackStyle = 'bullet' | 'splash' | 'slow' | 'pierce' | 'burn' | 'chain';
export type Placement = 'grass' | 'anywhere';
export type Rarity = 'common' | 'epic' | 'legendary';

export interface Look {
  body: number;
  head: number;
  weapon: number;
  hat: number;
  pattern: number;
  primary: number;
  accent: number;
  bulk: number;
  tall: number;
}

export interface UnitDef {
  id: number;
  name: string;
  role: string;
  roleLabel: string;
  style: AttackStyle;
  damage: number;
  range: number;
  fireRate: number;
  deployCost: number;
  splash: number;
  slow: number;
  look: Look;
  placement: Placement;
  flight: boolean;
  rarity: Rarity;
}

interface Role {
  id: string;
  label: string;
  style: AttackStyle;
  damage: number;
  range: number;
  fireRate: number;
  cost: number;
  splash: number;
  slow: number;
}

const ROLES: readonly Role[] = [
  { id: 'rifle', label: 'Rifle', style: 'bullet', damage: 9, range: 5.6, fireRate: 2.3, cost: 50, splash: 0, slow: 0 },
  { id: 'shotgun', label: 'Shotgun', style: 'splash', damage: 7, range: 3.8, fireRate: 1.25, cost: 70, splash: 1.7, slow: 0 },
  { id: 'sniper', label: 'Sniper', style: 'pierce', damage: 28, range: 9.2, fireRate: 0.5, cost: 120, splash: 0, slow: 0 },
  { id: 'frost', label: 'Frost', style: 'slow', damage: 4, range: 5.2, fireRate: 1.5, cost: 80, splash: 0, slow: 0.5 },
  { id: 'flame', label: 'Flame', style: 'burn', damage: 6, range: 4.3, fireRate: 1.7, cost: 90, splash: 1.35, slow: 0 },
  { id: 'cannon', label: 'Cannon', style: 'splash', damage: 22, range: 6.6, fireRate: 0.42, cost: 160, splash: 2.25, slow: 0 },
  { id: 'laser', label: 'Laser', style: 'pierce', damage: 12, range: 7.6, fireRate: 1.45, cost: 140, splash: 0, slow: 0 },
  { id: 'tesla', label: 'Tesla', style: 'chain', damage: 8, range: 5.1, fireRate: 1.15, cost: 150, splash: 2.5, slow: 0 },
  { id: 'mortar', label: 'Mortar', style: 'splash', damage: 16, range: 8.1, fireRate: 0.48, cost: 130, splash: 2.05, slow: 0 },
  { id: 'minigun', label: 'Minigun', style: 'bullet', damage: 4, range: 5.2, fireRate: 6, cost: 110, splash: 0, slow: 0 },
  { id: 'crossbow', label: 'Crossbow', style: 'pierce', damage: 15, range: 7.1, fireRate: 0.85, cost: 85, splash: 0, slow: 0 },
  { id: 'poison', label: 'Poison', style: 'burn', damage: 3, range: 5.3, fireRate: 1.05, cost: 95, splash: 1.55, slow: 0.25 },
  { id: 'rocket', label: 'Rocket', style: 'splash', damage: 18, range: 6.9, fireRate: 0.58, cost: 145, splash: 1.9, slow: 0 },
  { id: 'drum', label: 'Drum', style: 'slow', damage: 3, range: 4.6, fireRate: 1.9, cost: 75, splash: 0, slow: 0.6 },
  { id: 'beam', label: 'Beam', style: 'pierce', damage: 9, range: 8.3, fireRate: 1.9, cost: 155, splash: 0, slow: 0 },
  { id: 'guard', label: 'Guard', style: 'bullet', damage: 12, range: 4.2, fireRate: 1.65, cost: 60, splash: 0, slow: 0 },
];

export const RANKS = ['Rookie', 'Captain', 'Doc', 'Sarge', 'Chief', 'Ranger', 'Major', 'Pilot', 'Warden', 'Scout'] as const;

export const FIRST_NAMES = [
  'Ace', 'Blitz', 'Brick', 'Buzz', 'Cinder', 'Colt', 'Dash', 'Echo', 'Flint', 'Gage',
  'Hawk', 'Ivy', 'Jinx', 'Kit', 'Lux', 'Mack', 'Nova', 'Otto', 'Pax', 'Quinn',
  'Rex', 'Scout', 'Tess', 'Vex', 'Wren', 'Zed', 'Ash', 'Bo', 'Chip', 'Dune',
  'Ember', 'Fox', 'Glen', 'Haze', 'Jet', 'Kai', 'Lark', 'Moss', 'Nia', 'Pico',
  'Rio', 'Sage', 'Tag', 'Uma', 'Wick', 'Yarrow', 'Indigo', 'Frost', 'Bolt', 'Nimbus',
] as const;

export const LAST_NAMES = [
  'Bramble', 'Cannon', 'Drift', 'Forge', 'Graves', 'Holt', 'Iron', 'Joule', 'Keene', 'Locke',
  'Marsh', 'North', 'Pike', 'Quarry', 'Ridge', 'Stone', 'Thorn', 'West', 'Ashford', 'Bright',
  'Crowe', 'Drake', 'Hale', 'Knox', 'Lance', 'Orchard', 'Penn', 'Rook', 'Slate', 'Voss',
  'Warden', 'York', 'Birch', 'Cliff', 'Dusk', 'Fable', 'Harbor', 'Mosswood', 'Pebble', 'Redd',
] as const;

/** Forty paints. Structural look is the unique part; color pushes neighbors apart. */
export const PAINT = [
  0xe23d3d, 0xf08a24, 0xf2c14e, 0x7bc67e, 0x2f9e8f, 0x3a7bd5, 0x6c4ccf, 0xd4539a,
  0x8d6e63, 0xf4f1ea, 0x2c333a, 0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x16a085,
  0x2980b9, 0x8e44ad, 0xe8eef2, 0x95a5a6, 0xd35400, 0x1abc9c, 0x3498db, 0x9b59b6,
  0xe74c3c, 0x2ecc71, 0xf39c12, 0xbdc3c7, 0x34495e, 0xff6b6b, 0x4ecdc4, 0xffe66d,
  0x6c5ce7, 0xfd79a8, 0x00b894, 0x0984e3, 0xe17055, 0xfdcb6e, 0x636e72, 0xdfe6e9,
] as const;

export const STARTER_IDS = [0] as const;

export const MUTATION_LABEL: Record<Mutation, string> = {
  normal: 'Normal',
  gold: 'Gold',
  galaxy: 'Galaxy',
};

function unitFraction(id: number, salt: number): number {
  const n = Math.imul(id + 1, salt) >>> 0;
  return (n % 1000) / 1000;
}

export function lookFromId(id: number): Look {
  const primary = id % PAINT.length;
  let accent = (id * 7 + 3) % PAINT.length;
  if (accent === primary) accent = (accent + 1) % PAINT.length;
  return {
    body: id % 10,
    head: Math.floor(id / 10) % 8,
    weapon: Math.floor(id / 80) % 5,
    hat: Math.floor(id / 400) % 5,
    pattern: id % 6,
    primary,
    accent,
    bulk: id % 4,
    tall: 0.86 + (id % 7) * 0.045,
  };
}

export function lookKey(look: Look): string {
  return `${look.body}|${look.head}|${look.weapon}|${look.hat}`;
}

export function unitName(id: number): string {
  const rank = RANKS[id % RANKS.length] ?? RANKS[0];
  const first = FIRST_NAMES[id % FIRST_NAMES.length] ?? FIRST_NAMES[0];
  const last = LAST_NAMES[Math.floor(id / FIRST_NAMES.length)] ?? LAST_NAMES[0];
  return `${rank} ${first} ${last}`;
}

export function paintHex(index: number): string {
  const color = PAINT[index] ?? PAINT[0];
  return `#${color.toString(16).padStart(6, '0')}`;
}

function makeUnit(id: number): UnitDef {
  const role = ROLES[id % ROLES.length] ?? ROLES[0];
  const damageMul = 0.88 + unitFraction(id, 17) * 0.28;
  const rangeMul = 0.94 + unitFraction(id, 29) * 0.12;
  const rateMul = 0.9 + unitFraction(id, 41) * 0.22;
  const costMul = 0.92 + unitFraction(id, 13) * 0.2;
  return {
    id,
    name: unitName(id),
    role: role.id,
    roleLabel: role.label,
    style: role.style,
    damage: Math.max(1, Math.round(role.damage * damageMul)),
    range: Math.round(role.range * rangeMul * 100) / 100,
    fireRate: Math.round(role.fireRate * rateMul * 100) / 100,
    deployCost: Math.max(40, Math.round(role.cost * costMul)),
    splash: role.splash,
    slow: role.slow,
    look: lookFromId(id),
    placement: 'grass',
    flight: false,
    rarity: 'common',
  };
}

export const HELICOPTER_ID = 2000;
export const PLANE_ID = 2001;

export const SPECIALS: readonly UnitDef[] = [
  {
    id: HELICOPTER_ID,
    name: 'Sky Hook',
    role: 'helicopter',
    roleLabel: 'Epic Helicopter',
    style: 'bullet',
    damage: 16,
    range: 8.8,
    fireRate: 3.4,
    deployCost: 180,
    splash: 0,
    slow: 0,
    look: lookFromId(3),
    placement: 'anywhere',
    flight: true,
    rarity: 'epic',
  },
  {
    id: PLANE_ID,
    name: 'Sunliner',
    role: 'plane',
    roleLabel: 'Legendary Plane',
    style: 'splash',
    damage: 30,
    range: 11.5,
    fireRate: 1.05,
    deployCost: 280,
    splash: 2.5,
    slow: 0,
    look: lookFromId(8),
    placement: 'anywhere',
    flight: true,
    rarity: 'legendary',
  },
];

export const CATALOG: readonly UnitDef[] = Array.from({ length: TD.UNIT_COUNT }, (_, id) => makeUnit(id));

export function unitById(id: number): UnitDef {
  if (id === HELICOPTER_ID) return SPECIALS[0]!;
  if (id === PLANE_ID) return SPECIALS[1]!;
  const unit = CATALOG[id];
  if (!unit) throw new Error(`Unknown fighter ${id}`);
  return unit;
}

export function mutationPower(mutation: Mutation): { damage: number; range: number } {
  if (mutation === 'galaxy') return { damage: TD.GALAXY_POWER, range: TD.GALAXY_RANGE };
  if (mutation === 'gold') return { damage: TD.GOLD_POWER, range: TD.GOLD_RANGE };
  return { damage: 1, range: 1 };
}
