import { TD } from '../core/Constants.ts';

export type MapId = 'farm' | 'city' | 'hospital' | 'endless';
export type ZombieKind = 'walker' | 'runner' | 'brute';

export interface WaveDef {
  count: number;
  kind: ZombieKind;
  hp: number;
  speed: number;
  interval: number;
  reward: number;
  leak: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  place: string;
  difficulty: string;
  blurb: string;
  cols: number;
  rows: number;
  lives: number;
  startCash: number;
  reward: number;
  sky: number;
  ground: number;
  road: number;
  accent: number;
  fog: number | null;
}

export const MAP_ORDER: readonly MapId[] = ['farm', 'city', 'hospital', 'endless'];

const FARM_WAVES: WaveDef[] = [
  { count: 5, kind: 'walker', hp: 22, speed: 1.65, interval: 1.05, reward: 9, leak: 1 },
  { count: 7, kind: 'walker', hp: 26, speed: 1.7, interval: 0.9, reward: 9, leak: 1 },
  { count: 6, kind: 'runner', hp: 16, speed: 2.7, interval: 0.75, reward: 11, leak: 1 },
  { count: 8, kind: 'walker', hp: 34, speed: 1.75, interval: 0.72, reward: 10, leak: 1 },
  { count: 4, kind: 'brute', hp: 78, speed: 1.2, interval: 1.25, reward: 20, leak: 2 },
  { count: 10, kind: 'walker', hp: 40, speed: 1.8, interval: 0.58, reward: 10, leak: 1 },
  { count: 8, kind: 'runner', hp: 24, speed: 2.9, interval: 0.52, reward: 12, leak: 1 },
  { count: 5, kind: 'brute', hp: 108, speed: 1.28, interval: 1, reward: 24, leak: 2 },
];

function tune(waves: readonly WaveDef[], hpMul: number, countMul: number, speedMul: number, rewardMul: number): WaveDef[] {
  return waves.map((wave) => ({
    count: Math.max(1, Math.round(wave.count * countMul)),
    kind: wave.kind,
    hp: Math.round(wave.hp * hpMul),
    speed: Math.round(wave.speed * speedMul * 100) / 100,
    interval: wave.interval,
    reward: Math.max(1, Math.round(wave.reward * rewardMul)),
    leak: wave.leak,
  }));
}

const CITY_WAVES = [...tune(FARM_WAVES, 1.4, 1.2, 1.05, 1.15), ...tune(FARM_WAVES.slice(0, 4), 1.75, 1.3, 1.08, 1.3)];
const HOSPITAL_WAVES = [...tune(FARM_WAVES, 1.9, 1.35, 1.1, 1.4), ...tune(FARM_WAVES, 2.45, 1.5, 1.12, 1.6)];

const WAVE_LIST: Record<Exclude<MapId, 'endless'>, readonly WaveDef[]> = {
  farm: FARM_WAVES,
  city: CITY_WAVES,
  hospital: HOSPITAL_WAVES,
};

export const MAPS: Record<MapId, MapDef> = {
  farm: {
    id: 'farm',
    name: 'Farm Road',
    place: 'A bright county road',
    difficulty: 'Easy',
    blurb: 'Clear the road. You earn $200.',
    cols: 11,
    rows: 9,
    lives: TD.LIVES_FARM,
    startCash: TD.CASH_FARM,
    reward: TD.REWARD_FARM,
    sky: 0x8ec8f5,
    ground: 0x67a84a,
    road: 0xc4b48a,
    accent: 0xf0d060,
    fog: null,
  },
  city: {
    id: 'city',
    name: 'City Street',
    place: 'Dusk between the blocks',
    difficulty: 'Hard',
    blurb: 'Harder crowds. You earn $500.',
    cols: 13,
    rows: 11,
    lives: TD.LIVES_CITY,
    startCash: TD.CASH_CITY,
    reward: TD.REWARD_CITY,
    sky: 0xe3924a,
    ground: 0x5d6b5a,
    road: 0x3e4654,
    accent: 0xf08a24,
    fog: 0xe3924a,
  },
  hospital: {
    id: 'hospital',
    name: 'Hospital Night',
    place: 'A dark hospital lot',
    difficulty: 'Nightmare',
    blurb: 'The worst night. You earn $1,000.',
    cols: 15,
    rows: 13,
    lives: TD.LIVES_HOSPITAL,
    startCash: TD.CASH_HOSPITAL,
    reward: TD.REWARD_HOSPITAL,
    sky: 0x121826,
    ground: 0x243038,
    road: 0x1a1f28,
    accent: 0x7d8cff,
    fog: 0x121826,
  },
  endless: {
    id: 'endless',
    name: 'Endless Highway',
    place: 'A highway that does not end',
    difficulty: 'Endless',
    blurb: 'They never stop. $40 for every wave you finish.',
    cols: 17,
    rows: 11,
    lives: TD.LIVES_ENDLESS,
    startCash: TD.CASH_ENDLESS,
    reward: 0,
    sky: 0xf2c14e,
    ground: 0xa38a45,
    road: 0x6e624c,
    accent: 0xff5a4a,
    fog: 0xe7c56a,
  },
};

export function mapById(id: MapId): MapDef {
  return MAPS[id];
}

export function endlessWave(index: number): WaveDef {
  const n = index + 1;
  const slot = n % 5;
  const kind: ZombieKind = slot === 0 ? 'brute' : slot === 4 ? 'runner' : 'walker';
  const baseHp = kind === 'brute' ? 70 : kind === 'runner' ? 20 : 26;
  const baseSpeed = kind === 'brute' ? 1.25 : kind === 'runner' ? 2.8 : 1.75;
  return {
    count: 6 + n * 2,
    kind,
    hp: Math.round(baseHp * (1 + (n - 1) * 0.16)),
    speed: Math.round(baseSpeed * (1 + Math.min(0.45, (n - 1) * 0.012)) * 100) / 100,
    interval: Math.max(0.32, Math.round((0.9 - n * 0.012) * 100) / 100),
    reward: 8 + Math.floor(n / 2),
    leak: kind === 'brute' ? 2 : 1,
  };
}

export function waveAt(mode: MapId, index: number): WaveDef | null {
  if (index < 0) return null;
  if (mode === 'endless') return endlessWave(index);
  const list = WAVE_LIST[mode];
  return list[index] ?? null;
}

export function plannedWaves(mode: MapId): number | null {
  if (mode === 'endless') return null;
  return WAVE_LIST[mode].length;
}

/** Lanes with a grass row between them so fighters have somewhere to stand. */
export function buildSnake(cols: number, rows: number): Array<[number, number]> {
  const path: Array<[number, number]> = [];
  const push = (x: number, z: number) => {
    const last = path[path.length - 1];
    if (last && last[0] === x && last[1] === z) return;
    path.push([x, z]);
  };
  const x0 = 1;
  const x1 = cols - 2;
  const z0 = 1;
  const z1 = rows - 2;
  let left = true;
  for (let z = z0; z <= z1; z += 2) {
    if (left) {
      for (let x = x0; x <= x1; x += 1) push(x, z);
    } else {
      for (let x = x1; x >= x0; x -= 1) push(x, z);
    }
    if (z + 2 <= z1) push(left ? x1 : x0, z + 1);
    left = !left;
  }
  return path;
}

export function kindLabel(kind: ZombieKind): string {
  if (kind === 'runner') return 'Runners';
  if (kind === 'brute') return 'Brutes';
  return 'Walkers';
}
