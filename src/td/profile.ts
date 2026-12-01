import { TD } from '../core/Constants.ts';
import { CATALOG, STARTER_IDS, type Mutation, type UnitDef } from './catalog.ts';
import { type MapId, mapById } from './maps.ts';

export interface OwnedUnit {
  uid: string;
  defId: number;
  mutation: Mutation;
}

export interface Pity {
  sinceGold: number;
  sinceGalaxy: number;
}

export interface Profile {
  bank: number;
  owned: OwnedUnit[];
  pity: Pity;
  rolls: number;
  wins: number;
  bestEndless: number;
  nextUid: number;
}

export interface RollPick {
  defId: number;
  mutation: Mutation;
  pity: Pity;
}

export type RollOutcome =
  | { ok: true; profile: Profile; unit: OwnedUnit; def: UnitDef }
  | { ok: false; profile: Profile; reason: 'broke' };

const SAVE_KEY = 'hackandslash.zombie-truck.v1';

export function freshProfile(): Profile {
  return {
    bank: TD.STARTING_BANK,
    owned: STARTER_IDS.map((defId, index) => ({
      uid: `starter-${index}`,
      defId,
      mutation: 'normal' as const,
    })),
    pity: { sinceGold: 0, sinceGalaxy: 0 },
    rolls: 0,
    wins: 0,
    bestEndless: 0,
    nextUid: 1,
  };
}

export function pickRoll(rng: () => number, pity: Pity): RollPick {
  let mutation: Mutation;
  if (pity.sinceGalaxy + 1 >= TD.PITY_GALAXY) mutation = 'galaxy';
  else if (pity.sinceGold + 1 >= TD.PITY_GOLD) mutation = 'gold';
  else {
    const roll = rng();
    if (roll < TD.GALAXY_CHANCE) mutation = 'galaxy';
    else if (roll < TD.GALAXY_CHANCE + TD.GOLD_CHANCE) mutation = 'gold';
    else mutation = 'normal';
  }
  const defId = Math.min(TD.UNIT_COUNT - 1, Math.floor(rng() * TD.UNIT_COUNT));
  return {
    defId,
    mutation,
    pity: {
      sinceGold: mutation === 'normal' ? pity.sinceGold + 1 : 0,
      sinceGalaxy: mutation === 'galaxy' ? 0 : pity.sinceGalaxy + 1,
    },
  };
}

export function tryRoll(profile: Profile, rng: () => number): RollOutcome {
  if (profile.bank < TD.ROLL_COST) return { ok: false, profile, reason: 'broke' };
  const picked = pickRoll(rng, profile.pity);
  const unit: OwnedUnit = { uid: `roll-${profile.nextUid}`, defId: picked.defId, mutation: picked.mutation };
  const next: Profile = {
    ...profile,
    bank: profile.bank - TD.ROLL_COST,
    pity: picked.pity,
    rolls: profile.rolls + 1,
    nextUid: profile.nextUid + 1,
    owned: [...profile.owned, unit],
  };
  return { ok: true, profile: next, unit, def: CATALOG[picked.defId] ?? CATALOG[0] };
}

/** Endless pays for waves you finished. A cleared story map pays its reward. Bailing a story map pays nothing. */
export function runPayout(mode: MapId, wavesCleared: number, won: boolean, bailed: boolean): number {
  if (mode === 'endless') return TD.ENDLESS_PER_WAVE * Math.max(0, wavesCleared);
  if (bailed || !won) return 0;
  return mapById(mode).reward;
}

export function applyPayout(profile: Profile, mode: MapId, amount: number, wavesCleared: number, won: boolean): Profile {
  return {
    ...profile,
    bank: profile.bank + amount,
    wins: profile.wins + (won ? 1 : 0),
    bestEndless: mode === 'endless' ? Math.max(profile.bestEndless, wavesCleared) : profile.bestEndless,
  };
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function isMutation(value: unknown): value is Mutation {
  return value === 'normal' || value === 'gold' || value === 'galaxy';
}

export function sanitizeProfile(raw: unknown): Profile {
  const blank = freshProfile();
  if (!raw || typeof raw !== 'object') return blank;
  const data = raw as Partial<Profile>;
  const owned: OwnedUnit[] = [];
  if (Array.isArray(data.owned)) {
    for (const entry of data.owned) {
      if (!entry || typeof entry !== 'object') continue;
      const row = entry as Partial<OwnedUnit>;
      if (typeof row.uid !== 'string' || typeof row.defId !== 'number') continue;
      if (!Number.isInteger(row.defId) || row.defId < 0 || row.defId >= TD.UNIT_COUNT) continue;
      if (!isMutation(row.mutation)) continue;
      owned.push({ uid: row.uid, defId: row.defId, mutation: row.mutation });
    }
  }
  const bank = typeof data.bank === 'number' && Number.isFinite(data.bank) ? Math.max(0, Math.floor(data.bank)) : blank.bank;
  const pity = data.pity ?? blank.pity;
  const sinceGold = typeof pity.sinceGold === 'number' && Number.isFinite(pity.sinceGold) ? Math.max(0, Math.floor(pity.sinceGold)) : 0;
  const sinceGalaxy = typeof pity.sinceGalaxy === 'number' && Number.isFinite(pity.sinceGalaxy) ? Math.max(0, Math.floor(pity.sinceGalaxy)) : 0;
  let nextUid = typeof data.nextUid === 'number' && Number.isFinite(data.nextUid) ? Math.floor(data.nextUid) : 1;
  for (const unit of owned) {
    const match = /^roll-(\d+)$/.exec(unit.uid);
    if (match) nextUid = Math.max(nextUid, Number(match[1]) + 1);
  }
  return {
    bank,
    owned: owned.length > 0 ? owned : blank.owned,
    pity: { sinceGold, sinceGalaxy },
    rolls: typeof data.rolls === 'number' && Number.isFinite(data.rolls) ? Math.max(0, Math.floor(data.rolls)) : 0,
    wins: typeof data.wins === 'number' && Number.isFinite(data.wins) ? Math.max(0, Math.floor(data.wins)) : 0,
    bestEndless: typeof data.bestEndless === 'number' && Number.isFinite(data.bestEndless) ? Math.max(0, Math.floor(data.bestEndless)) : 0,
    nextUid,
  };
}

export function loadProfile(storage: StorageLike | null = browserStorage()): Profile {
  if (!storage) return freshProfile();
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return freshProfile();
    return sanitizeProfile(JSON.parse(raw));
  } catch {
    return freshProfile();
  }
}

export function saveProfile(profile: Profile, storage: StorageLike | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(profile));
  } catch {
    // Private mode can refuse the write. The run still finishes.
  }
}
