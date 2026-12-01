export type WeaponId = 'sword' | 'bat' | 'pistol' | 'laser' | 'shotgun' | 'minigun' | 'blackhole';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  blurb: string;
  baseCost: number;
  kind: 'melee' | 'shot' | 'hole';
  damage: number;
  range: number;
  cooldown: number;
  pellets: number;
}

export const WEAPONS: readonly WeaponDef[] = [
  { id: 'sword', name: 'Sword', blurb: 'The blade you start with.', baseCost: 0, kind: 'melee', damage: 36, range: 4.6, cooldown: 0.38, pellets: 1 },
  { id: 'bat', name: 'Spiked Bat', blurb: 'Upgrade the sword. It hits harder and farther.', baseCost: 250, kind: 'melee', damage: 64, range: 5.6, cooldown: 0.46, pellets: 1 },
  { id: 'pistol', name: 'Pistol', blurb: 'A quick gun.', baseCost: 700, kind: 'shot', damage: 30, range: 12, cooldown: 0.28, pellets: 1 },
  { id: 'laser', name: 'Laser Gun', blurb: 'A classic red laser.', baseCost: 1600, kind: 'shot', damage: 48, range: 16, cooldown: 0.42, pellets: 2 },
  { id: 'shotgun', name: 'Shotgun', blurb: 'A wide blast.', baseCost: 3200, kind: 'shot', damage: 18, range: 7.5, cooldown: 0.72, pellets: 5 },
  { id: 'minigun', name: 'Minigun', blurb: 'A stream of shots.', baseCost: 6400, kind: 'shot', damage: 11, range: 13, cooldown: 0.1, pellets: 1 },
  { id: 'blackhole', name: 'Admin Black Hole', blurb: 'Erases zombies around you. Costs a fortune.', baseCost: 18000, kind: 'hole', damage: 9999, range: 7.5, cooldown: 2.4, pellets: 1 },
];

const BY_ID = new Map(WEAPONS.map((weapon) => [weapon.id, weapon]));

export function isWeaponId(value: string | undefined): value is WeaponId {
  return BY_ID.has(value as WeaponId);
}

export function weaponById(id: WeaponId): WeaponDef {
  return BY_ID.get(id) ?? WEAPONS[0]!;
}

/** Each purchase raises every later price. */
export function weaponCost(id: WeaponId, buys: number, ownedLevel = 0): number {
  const base = weaponById(id).baseCost;
  if (base <= 0) return 0;
  const inflated = Math.round(base * (1 + Math.max(0, buys) * 0.45));
  if (ownedLevel <= 0) return inflated;
  return inflated * ownedLevel;
}

export function weaponPower(level: number): number {
  return 1 + (Math.max(1, level) - 1) * 0.5;
}
